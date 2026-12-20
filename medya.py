"""
Haber medyası ve sosyal medya.
  meta(url)      Haber sayfasından kapak görseli (og:image), açıklama, video, galeri ve makale metni
  social(q)      Bluesky'da olayla ilgili son paylaşımlar (açık API, anahtarsız)
"""
import html
import ipaddress
import socket
import json
import re
import threading
import time
import urllib.parse
import urllib.request
from collections import OrderedDict

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
      "Accept-Language": "en,tr;q=0.8"}
_cache = OrderedDict()
_lock = threading.Lock()


def _cached(key, ttl, fn):
    with _lock:
        c = _cache.get(key)
        if c and time.time() - c[0] < ttl:
            return c[1]
    v = fn()
    with _lock:
        _cache[key] = (time.time(), v)
        while len(_cache) > 800:
            _cache.popitem(last=False)
    return v


def safe_url(url):
    """Sadece genel internetteki http(s) adreslerine izin ver (yerel ağ/localhost'a köprü olmasın)."""
    u = urllib.parse.urlparse(url)
    if u.scheme not in ("http", "https") or not u.hostname:
        raise ValueError("geçersiz adres")
    for info in socket.getaddrinfo(u.hostname, u.port or (443 if u.scheme == "https" else 80)):
        ip = ipaddress.ip_address(info[4][0])
        if not ip.is_global:
            raise ValueError("yerel ağ adreslerine izin yok")
    return url


class _SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        safe_url(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


_opener = urllib.request.build_opener(_SafeRedirect)


def open_url(url, headers=None, timeout=12):
    return _opener.open(urllib.request.Request(safe_url(url), headers=headers or UA), timeout=timeout)


def _fetch(url, limit=1_800_000):
    with open_url(url) as r:
        final = r.geturl()
        raw = r.read(limit)
        cs = r.headers.get_content_charset() or "utf-8"
    return final, raw.decode(cs, errors="replace")


def _meta(doc, *names):
    for n in names:
        m = re.search(r'<meta[^>]+(?:property|name)=["\']%s["\'][^>]*>' % re.escape(n), doc, re.I)
        if m:
            c = re.search(r'content=["\']([^"\']+)["\']', m.group(0), re.I)
            if c:
                return html.unescape(c.group(1)).strip()
    return ""


def _abs(u, base):
    return urllib.parse.urljoin(base, u) if u else ""


def _paragraphs(doc):
    body = doc
    m = re.search(r"<article[\s>].*?</article>", doc, re.S | re.I)
    if m and len(m.group(0)) > 1500:
        body = m.group(0)
    body = re.sub(r"<(script|style|noscript|figure|aside|nav|footer|header)[\s>].*?</\1>", " ", body, flags=re.S | re.I)
    out, total = [], 0
    for p in re.findall(r"<p[\s>](.*?)</p>", body, re.S | re.I):
        t = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", p))).strip()
        if len(t) < 60 or re.search(r"cookie|subscribe|newsletter|sign up|©|all rights reserved|abone ol|çerez", t, re.I):
            continue
        out.append(t)
        total += len(t)
        if len(out) >= 14 or total > 4500:
            break
    return out


def _video(doc, base):
    v = _meta(doc, "og:video:secure_url", "og:video:url", "og:video", "twitter:player")
    yt = re.search(r"(?:youtube(?:-nocookie)?\.com/(?:embed/|watch\?v=)|youtu\.be/)([\w-]{11})", v or doc)
    if yt:
        return {"yt": yt.group(1)}
    if v and v.endswith((".mp4", ".m3u8", ".webm")):
        return {"src": _abs(v, base)}
    return None


_BAD_IMG = re.compile(r"logo|icon|avatar|sprite|pixel|1x1|placeholder|blank|spacer|default[-_]?(?:image|og)|\.svg|\.gif|gstatic\.com|googleusercontent\.com/.*=s\d{2,3}$|/ads?/|badge|banner-ad", re.I)


def _gnews_decode(url):
    """news.google.com/rss/articles/... → gerçek haber adresi (eski base64 biçimi + yeni batchexecute yöntemi)."""
    m = re.search(r"news\.google\.com/(?:rss/)?(?:articles|read)/([^?/#]+)", url)
    if not m:
        return url
    gid = m.group(1)
    try:
        import base64
        raw = base64.urlsafe_b64decode(gid + "=" * (-len(gid) % 4))
        if raw.startswith(b"\x08\x13\x22"):
            raw = raw[3:]
            ln = raw[0]
            if ln >= 0x80:
                ln = (ln & 0x7F) | (raw[1] << 7)
                raw = raw[2:]
            else:
                raw = raw[1:]
            cand = raw[:ln].decode("utf-8", "ignore")
            if cand.startswith("http"):
                return cand
    except Exception:
        pass
    # yeni biçim: imza + zaman damgası sayfadan, gerçek adres batchexecute'tan
    sg = ts = None
    for page in (f"https://news.google.com/articles/{gid}", f"https://news.google.com/rss/articles/{gid}"):
        try:
            _, doc = _fetch(page, 600_000)
            sg = re.search(r'data-n-a-sg="([^"]+)"', doc)
            ts = re.search(r'data-n-a-ts="([^"]+)"', doc)
            if sg and ts:
                sg, ts = sg.group(1), ts.group(1)
                break
        except Exception:
            continue
    if not (sg and ts) or not isinstance(sg, str):
        raise ValueError("Google News bağlantısı çözülemedi")
    inner = ('["garturlreq",[["X","X",["X","X"],null,null,1,1,"US:en",null,1,null,null,null,null,null,0,1],"X","X",1,[1,1,1],1,1,null,0,0,null,0],'
             + json.dumps(gid) + "," + ts + "," + json.dumps(sg) + "]")
    body = urllib.parse.urlencode({"f.req": json.dumps([[["Fbv4je", inner]]])}).encode()
    req = urllib.request.Request("https://news.google.com/_/DotsSplashUi/data/batchexecute", data=body,
                                 headers={**UA, "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"})
    with urllib.request.urlopen(req, timeout=15) as r:
        txt = r.read().decode("utf-8", "replace")
    for chunk in txt.split("\n"):
        if 'garturlres' in chunk and chunk.lstrip().startswith('['):
            arr = json.loads(chunk)
            for row in arr:
                if isinstance(row, list) and len(row) > 2 and isinstance(row[2], str) and "garturlres" in row[2]:
                    return json.loads(row[2])[1]
    mm = re.search(r'garturlres\\",\\"(https?:[^\\"]+)', txt)
    if mm:
        return mm.group(1)
    raise ValueError("Google News yanıtı çözülemedi")


def _images(doc, base, main):
    """Makaledeki fotoğraflar: JSON-LD, srcset, lazy-load (data-src/data-original), <figure>."""
    found = []
    for blk in re.findall(r'<script[^>]+application/ld\+json[^>]*>(.*?)</script>', doc, re.S | re.I)[:6]:
        for u in re.findall(r'"(?:image|url|contentUrl|thumbnailUrl)"\s*:\s*(?:\{[^}]*?"url"\s*:\s*)?"(https?:[^"]+?\.(?:jpe?g|png|webp)[^"]*)"', blk, re.I):
            found.append(u.replace("\\/", "/"))
    body = doc
    m = re.search(r"<article[\s>].*?</article>", doc, re.S | re.I)
    if m and len(m.group(0)) > 1500:
        body = m.group(0)
    for tag in re.findall(r"<(?:img|source)\b[^>]*>", body, re.I)[:120]:
        cands = re.findall(r'(?:data-src|data-original|data-lazy-src|data-full|src)=["\']([^"\']+)["\']', tag, re.I)
        ss = re.search(r'(?:data-srcset|srcset)=["\']([^"\']+)["\']', tag, re.I)
        if ss:          # srcset'te en büyük boyut
            parts = [p.strip().split(" ") for p in ss.group(1).split(",") if p.strip()]
            best = max(parts, key=lambda p: int(re.sub(r"\D", "", p[1]) or 0) if len(p) > 1 else 0)
            cands.insert(0, best[0])
        w = re.search(r'\bwidth=["\']?(\d+)', tag)
        if w and int(w.group(1)) < 200:
            continue
        for u in cands:
            if u.startswith("data:"):
                continue
            found.append(u)
            break
    out = []
    for u in found:
        u = _abs(html.unescape(u.strip()), base)
        if u.startswith("http") and u != main and not _BAD_IMG.search(u) and u not in out:
            out.append(u)
    return out[:10]


def meta(url):
    def work():
        target = url
        if "news.google.com" in url:
            try:
                target = _gnews_decode(url)
            except Exception as e:
                return {"ok": False, "err": str(e)[:120]}
        try:
            final, doc = _fetch(target)
        except Exception as e:
            code = getattr(e, "code", None)
            return {"ok": False, "url": target, "err": f"HTTP {code}" if code else e.__class__.__name__}
        img = _abs(_meta(doc, "og:image:secure_url", "og:image", "twitter:image", "twitter:image:src"), final)
        if not img:
            li = re.search(r'<link[^>]+rel=["\']image_src["\'][^>]*href=["\']([^"\']+)', doc, re.I)
            img = _abs(html.unescape(li.group(1)), final) if li else ""
        if img and _BAD_IMG.search(img):
            img = ""
        imgs = _images(doc, final, img)
        if not img and imgs:
            img = imgs.pop(0)
        return {"ok": True, "url": final, "img": img, "imgs": imgs[:8],
                "title": _meta(doc, "og:title", "twitter:title"), "desc": _meta(doc, "og:description", "description", "twitter:description"),
                "site": _meta(doc, "og:site_name") or urllib.parse.urlparse(final).hostname, "time": _meta(doc, "article:published_time", "og:updated_time"),
                "video": _video(doc, final), "paras": _paragraphs(doc)}
    r = _cached(("m", url), 6 * 3600, work)
    if not r.get("ok"):                         # başarısızı kısa süre tut, sonra tekrar denensin
        with _lock:
            _cache[("m", url)] = (time.time() - 6 * 3600 + 300, r)
    return r


def social(q):
    def work():
        u = "https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts?" + urllib.parse.urlencode({"q": q, "sort": "latest", "limit": 25})
        req = urllib.request.Request(u, headers=UA)
        with urllib.request.urlopen(req, timeout=15) as r:
            d = __import__('kaynaklar').parse_json(r.read())
        out = []
        for p in d.get("posts", []):
            a, rec = p.get("author") or {}, p.get("record") or {}
            rkey = (p.get("uri") or "").rsplit("/", 1)[-1]
            imgs = [i.get("thumb") for i in ((p.get("embed") or {}).get("images") or []) if i.get("thumb")]
            out.append({"h": a.get("handle"), "n": a.get("displayName") or a.get("handle"), "av": a.get("avatar"),
                        "t": rec.get("createdAt"), "x": rec.get("text", "")[:500], "img": imgs[:4],
                        "u": f"https://bsky.app/profile/{a.get('handle')}/post/{rkey}",
                        "likes": p.get("likeCount", 0), "rp": p.get("repostCount", 0)})
        return out
    return _cached(("s", q), 120, work)
