"""
Haber merkezi: dünyadaki her ülke için haber toplar, şehir düzeyinde konumlandırır,
aynı olayı veren farklı kaynakları tek "hikâye"de birleştirir ve doğrulama/güvenilirlik puanı verir.

Kaynaklar
  • Google News ülke akışları – 177 ülkenin her biri için son 24 saat (sırayla, ~9 dk'da tam tur;
                                 sıcak bölgeler daha sık). Her haberin yayıncısı ayrı ayrı bilinir.
  • Uluslararası RSS           – BBC, Reuters (Google News üzerinden), Al Jazeera, Guardian, DW, France 24, NYT…
  • Türkçe RSS                 – BBC Türkçe, AA, Google News Türkiye
"""
import html
import math
import re
import threading
import time
import urllib.parse
import xml.etree.ElementTree as ET

import ceviri
import ek_kaynaklar
import konum
from kaynaklar import CASUALTY, CONFLICT, ev, get, to_ms

MAX_AGE_H = 30
PER_COUNTRY = 25
GNEWS_GAP = 2.5           # Google News istekleri arası saniye
HOT_EVERY = 3             # sıcak ülkeler her 3 istekte bir araya girer

# Yayıncı güvenilirlik puanları (0-100). Bilinmeyen yayıncı: 55.
CRED = {
    "reuters": 92, "associated press": 92, "ap news": 92, "afp": 90, "bbc": 88, "bbc news": 88, "bbc türkçe": 86,
    "the guardian": 82, "guardian": 82, "the new york times": 85, "nyt": 85, "washington post": 84,
    "the washington post": 84, "financial times": 86, "the economist": 86, "bloomberg": 86, "wall street journal": 85,
    "the wall street journal": 85, "dw": 84, "deutsche welle": 84, "france 24": 80, "al jazeera": 76,
    "al jazeera english": 76, "npr": 84, "cnn": 76, "abc news": 78, "cbs news": 78, "nbc news": 78, "sky news": 78,
    "the times of israel": 72, "haaretz": 76, "kyiv independent": 74, "the kyiv independent": 74, "meduza": 74,
    "anadolu agency": 70, "aa": 70, "anadolu ajansı": 70, "trt world": 66, "the hindu": 76, "dawn": 74,
    "south china morning post": 74, "japan times": 78, "the japan times": 78, "nikkei asia": 82, "politico": 80,
    "axios": 80, "euronews": 76, "the independent": 74, "the telegraph": 74, "le monde": 84, "der spiegel": 82,
    "el país": 82, "rfe/rl": 78, "radio free europe/radio liberty": 78, "voice of america": 72, "voa": 72,
    "xinhua": 45, "global times": 35, "rt": 25, "tass": 35, "sputnik": 25, "press tv": 25, "cgtn": 40,
}
FEEDS = [
    ("BBC", "https://feeds.bbci.co.uk/news/world/rss.xml", None),
    ("Al Jazeera", "https://www.aljazeera.com/xml/rss/all.xml", None),
    ("The Guardian", "https://www.theguardian.com/world/rss", None),
    ("France 24", "https://www.france24.com/en/rss", None),
    ("DW", "https://rss.dw.com/rdf/rss-en-world", None),
    ("NYT", "https://rss.nytimes.com/services/xml/rss/nyt/World.xml", None),
    ("BBC Türkçe", "https://feeds.bbci.co.uk/turkce/rss.xml", "TR"),
    ("AA", "https://www.aa.com.tr/tr/rss/default?cat=dunya", None),
    ("AA", "https://www.aa.com.tr/tr/rss/default?cat=guncel", "TR"),
    ("Google News", "https://news.google.com/rss/search?q=reuters+world+when:1d&hl=en-US&gl=US&ceid=US:en", None),
    ("Google News", "https://news.google.com/rss?hl=tr&gl=TR&ceid=TR:tr", "TR"),
    ("Google News", "https://news.google.com/rss/headlines/section/topic/WORLD?hl=en-US&gl=US&ceid=US:en", None),
]
# Yerel dil baskıları: bölge haberleri İngilizce basından genelde 1-2 saat önce çıkar. Başlıklar Türkçeye çevrilip konumlanır.
LOCAL = [("ar", "EG"), ("ar", "SA"), ("ar", "LB"), ("ar", "AE"), ("ru", "RU"), ("uk", "UA"), ("he", "IL"), ("fa", "IR"),
         ("fr", "FR"), ("fr", "SN"), ("es", "MX"), ("es", "CO"), ("pt-BR", "BR"), ("hi", "IN"), ("ur", "PK"), ("zh-TW", "TW"),
         ("ja", "JP"), ("ko", "KR"), ("de", "DE"), ("pl", "PL"), ("el", "GR"), ("sr", "RS"), ("id", "ID"), ("vi", "VN"), ("th", "TH")]
FEEDS += [("Google News", f"https://news.google.com/rss?hl={hl}&gl={gl}&ceid={gl}:{hl.split('-')[0]}", gl) for hl, gl in LOCAL]
DEFAULT_TG = ["ClashReport", "Middle_East_Spectator", "DeepStateUA", "rybar", "intelslava", "QudsNen", "AJENews_Official", "warmonitors"]
TR_OUTLETS = {"bbc türkçe", "aa", "anadolu ajansı"}
STOP = set("""the a an and or of to in on at by for from with as is are was were be been has have had will would
after over into about amid says said new news live update updates video report reports more than its their his her
bir ve ile için olarak olan daha son yeni sonra kadar gibi çok""".split())


NON_LATIN = re.compile(r"[\u0370-\u03ff\u0400-\u04ff\u0590-\u05ff\u0600-\u06ff\u0900-\u097f\u0e00-\u0e7f\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]")


def cred_of(outlet):
    o = (outlet or "").strip().lower()
    if o.startswith("telegram"):
        return 40
    return CRED.get(o, 55)


def text_of(title):
    """Konum ve kümeleme için kullanılacak metin: Latin dışı başlıklarda Türkçe çevirisi."""
    if NON_LATIN.search(title):
        return ceviri.tr(title) or title
    return title


def _local(tag):
    return tag.rsplit("}", 1)[-1]


def parse_rss(raw, default_outlet):
    items = []
    root = ET.fromstring(raw)
    for it in root.iter():
        if _local(it.tag) != "item":
            continue
        f, src_el, img = {}, None, ""
        for c in it:
            k = _local(c.tag)
            f.setdefault(k, (c.text or "").strip())
            if k == "source":
                src_el = c
            if not img and k in ("content", "thumbnail", "enclosure"):     # media:content / media:thumbnail / enclosure
                u, ty = c.get("url") or "", (c.get("type") or c.get("medium") or "")
                if u and (k == "thumbnail" or "image" in ty or re.search(r"\.(jpe?g|png|webp)", u, re.I)):
                    img = u
            if not img and k == "group":
                for g in c:
                    if g.get("url") and ("image" in (g.get("type") or g.get("medium") or "image")):
                        img = g.get("url")
                        break
        title = re.sub(r"\s+", " ", html.unescape(f.get("title", ""))).strip()
        if not title:
            continue
        outlet = default_outlet
        if src_el is not None and (src_el.text or "").strip():
            outlet = src_el.text.strip()
            suf = " - " + outlet
            if title.endswith(suf):
                title = title[: -len(suf)].strip()
        rawdesc = html.unescape(f.get("description", ""))
        if not img:
            m = re.search(r'<img[^>]+src=["\']([^"\']+)', rawdesc)
            if m and not re.search(r"gstatic|pixel|1x1", m.group(1)):
                img = m.group(1)
        desc = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", rawdesc)).strip()
        if default_outlet == "Google News":
            desc = ""  # Google News açıklaması sadece başlık tekrarı + link listesi
        items.append({"title": title, "outlet": outlet, "url": f.get("link"), "desc": desc, "img": img,
                      "t": to_ms(f.get("pubDate") or f.get("date") or f.get("updated"))})
    return items


SYN = {"quake": "earthquake", "tremor": "earthquake", "deprem": "earthquake", "kill": "kill", "dead": "kill", "death": "kill",
       "airstrike": "strike", "bombing": "strike", "blast": "explosion", "shelling": "strike", "flood": "flood", "sel": "flood",
       "oldu": "kill", "saldiri": "strike", "saldirisi": "strike", "patlama": "explosion", "fuze": "missile"}


def _stem(w):
    for suf in ("ings", "ing", "ed", "es", "s"):
        if len(w) > len(suf) + 3 and w.endswith(suf):
            w = w[: -len(suf)]
            break
    return SYN.get(w, w)


def tokens(s):
    f = konum.fold(s)
    words = {_stem(w) for w in re.findall(r"[^\W\d_]{4,}", f) if w not in STOP}
    nums = set(re.findall(r"\d+(?:[.,]\d+)?", f)) - {"2025", "2026", "2027"}
    return words | {"#" + n for n in nums if len(n) >= 2 or "." in n or "," in n}


CASUAL_NUM = [
    re.compile(r"(?:at least |over |more than |nearly )?(\d{1,5})\s+(?:people\s+|civilians\s+|soldiers\s+|persons\s+)?(?:were\s+|are\s+)?(killed|dead|die|died|deaths)", re.I),
    re.compile(r"(?:kill(?:s|ed|ing)?|death toll (?:rises |climbs )?(?:to|at))\s+(?:at least\s+)?(\d{1,5})", re.I),
    re.compile(r"(\d{1,5})\s+kişi\s+(?:öldü|hayatını kaybetti|yaşamını yitirdi)", re.I),
]


def casualties(text):
    for rx in CASUAL_NUM:
        m = rx.search(text)
        if m:
            n = int(m.group(1))
            if 0 < n < 100000:
                return n
    return None


class NewsHub:
    def __init__(self):
        self.lock = threading.Lock()
        self.by_country = {}     # iso -> (zaman, öğeler)
        self.rss = {}            # url -> öğeler
        self.status = {"gnews_ok": 0, "gnews_err": 0, "rss_ok": 0, "rss_err": 0, "last_err": ""}
        self._cache = (None, None)
        self.version = 0
        self.hot = []
        self.tg = {}             # kanal -> öğeler
        self.channels = DEFAULT_TG

    def configure(self, settings):
        ch = settings.get("telegram_kanallari")
        if isinstance(ch, list):
            self.channels = [c.strip().lstrip("@") for c in ch if c.strip()]

    def tg_loop(self):
        while True:
            for ch in list(self.channels):
                try:
                    items = ek_kaynaklar.telegram_channel(ch)
                    with self.lock:
                        self.tg[ch] = items
                        self.version += 1
                    self.status["tg_ok"] = self.status.get("tg_ok", 0) + 1
                except Exception as e:
                    self.status["tg_err"] = self.status.get("tg_err", 0) + 1
                    self.status["last_err"] = f"Telegram {ch}: {e.__class__.__name__}"
                time.sleep(4)
            time.sleep(90)

    def translate_targets(self):
        """Konumlama/kümeleme için önce çevrilmesi gereken (Latin dışı) başlıklar."""
        with self.lock:
            raw = [x for _, items in self.by_country.values() for x in items] + [x for items in self.rss.values() for x in items] \
                + [x for items in self.tg.values() for x in items]
        return [x["title"] for x in sorted(raw, key=lambda x: -x["t"]) if NON_LATIN.search(x["title"])]

    # -------------------------------------------------------------- toplama
    def _gnews_country(self, iso, name):
        q = urllib.parse.quote(f'"{name}" when:1d')
        url = f"https://news.google.com/rss/search?q={q}&hl=en-US&gl=US&ceid=US:en"
        items = parse_rss(get(url, timeout=20), "Google News")[:PER_COUNTRY * 2]
        for x in items:
            x["hint"] = iso
        items.sort(key=lambda x: -x["t"])
        return items[:PER_COUNTRY]

    def gnews_loop(self):
        order = list(konum.COUNTRIES)
        i = n = 0
        while True:
            n += 1
            if self.hot and n % HOT_EVERY == 0:
                iso = self.hot[(n // HOT_EVERY) % len(self.hot)]
                name = konum.COUNTRY_NAME.get(iso)
            else:
                iso, name = order[i % len(order)]
                i += 1
            if name:
                try:
                    items = self._gnews_country(iso, name)
                    with self.lock:
                        self.by_country[iso] = (time.time(), items)
                        self.version += 1
                    self.status["gnews_ok"] += 1
                except Exception as e:
                    self.status["gnews_err"] += 1
                    self.status["last_err"] = f"Google News {iso}: {e.__class__.__name__}"
                    if "429" in str(e):
                        time.sleep(60)
            time.sleep(GNEWS_GAP)

    def rss_loop(self):
        while True:
            for outlet, url, hint in FEEDS:
                try:
                    items = parse_rss(get(url, timeout=20), outlet)
                    for x in items:
                        x["hint"] = hint
                    with self.lock:
                        self.rss[url] = items
                        self.version += 1
                    self.status["rss_ok"] += 1
                except Exception as e:
                    self.status["rss_err"] += 1
                    self.status["last_err"] = f"{outlet}: {e.__class__.__name__}"
            time.sleep(240)

    def start(self):
        threading.Thread(target=self.rss_loop, daemon=True).start()
        threading.Thread(target=self.gnews_loop, daemon=True).start()
        threading.Thread(target=self.tg_loop, daemon=True).start()
        threading.Thread(target=self._tr_watch, daemon=True).start()

    def _tr_watch(self):
        """Çeviri ilerledikçe (Latin dışı başlıklar konumlansın diye) yeniden hesapla."""
        last = 0
        while True:
            time.sleep(10)
            if ceviri.state["done"] != last:
                last = ceviri.state["done"]
                with self.lock:
                    self.version += 1

    # -------------------------------------------------------------- birleştirme
    def events(self):
        with self.lock:
            ver = self.version
            if self._cache[0] == ver:
                return self._cache[1]
            raw = [x for _, items in self.by_country.values() for x in items] + [x for items in self.rss.values() for x in items] \
                + [x for items in self.tg.values() for x in items]
        cutoff = (time.time() - MAX_AGE_H * 3600) * 1000
        seen, items = set(), []
        for x in sorted(raw, key=lambda x: -x["t"]):
            key = (konum.fold(x["title"])[:90], x["outlet"])
            if x["t"] < cutoff or key in seen:
                continue
            seen.add(key)
            x = dict(x)
            tx = text_of(x["title"])
            x["tx"] = tx
            x["tok"] = tokens(tx)
            loc = konum.locate(tx, x.get("hint")) or (konum.locate(x.get("desc", "")[:300], x.get("hint")) if x.get("tg") else None)
            x["loc"] = loc
            x["pk"] = loc[0] if loc and loc[3] == "şehir" else None
            items.append(x)

        # --- aynı olayı anlatan haberleri kümele (ters indeks ile hızlı)
        index, parent = {}, list(range(len(items)))

        def find(a):
            while parent[a] != a:
                parent[a] = parent[parent[a]]
                a = parent[a]
            return a

        for i, x in enumerate(items):
            counts = {}
            for t in x["tok"]:
                for j in index.get(t, ()):
                    counts[j] = counts.get(j, 0) + 1
            for j, c in counts.items():
                if c < 2:
                    continue
                y = items[j]
                if abs(x["t"] - y["t"]) > 18 * 3600e3:
                    continue
                jac = c / len(x["tok"] | y["tok"])
                same_place = x["pk"] and x["pk"] == y["pk"]
                diff_place = x["pk"] and y["pk"] and x["pk"] != y["pk"]
                if diff_place:
                    continue                      # farklı şehirler: asla aynı olay değil
                if (same_place and c >= 3 and jac >= .3) or (c >= 3 and jac >= .5) or (c >= 4 and jac >= .42):
                    parent[find(i)] = find(j)
            for t in x["tok"]:
                index.setdefault(t, []).append(i)
        groups = {}
        for i in range(len(items)):
            groups.setdefault(find(i), []).append(items[i])

        out, hot = [], {}
        for g in groups.values():
            g.sort(key=lambda x: (-cred_of(x["outlet"]), x["t"]))
            lead = g[0]
            outlets = {}
            for x in g:
                outlets.setdefault(x["outlet"].lower(), x)
            srcs = sorted(outlets.values(), key=lambda x: -cred_of(x["outlet"]))
            n = len(srcs)
            text = lead["title"] + " " + lead.get("desc", "")[:200]
            loc = next((x["loc"] for x in g if x["loc"] and x["loc"][3] == "şehir"), None) or lead["loc"]
            if not loc:
                loc = konum.locate(lead.get("desc", "")[:300], lead.get("hint"))
            if not loc:
                continue
            name, lat, lon, prec, cc = loc
            conflict = bool(CONFLICT.search(text))
            creds = [cred_of(x["outlet"]) for x in srcs]
            cred = round(max(creds) * .6 + sum(creds) / n * .4)
            indep = {x["outlet"].lower() for x in srcs if not x["outlet"].lower().startswith("telegram")}
            n_tg = n - len(indep)
            verify = "doğrulanmış" if len(indep) >= 3 else "kısmen doğrulanmış" if len(indep) == 2 or (len(indep) == 1 and n_tg) else "tek kaynak"
            # çelişki: kaynaklar farklı kayıp sayısı veriyor mu?
            nums = [(casualties(x["title"] + " " + x.get("desc", "")[:200]), x["outlet"]) for x in srcs]
            nums = [(v, o) for v, o in nums if v]
            celiski = None
            if len(nums) >= 2:
                lo, hi = min(nums), max(nums)
                if hi[0] - lo[0] >= 3 and hi[0] >= lo[0] * 1.3:
                    celiski = f"Kayıp sayısı kaynaklara göre farklı: {lo[0]} ({lo[1]}) ↔ {hi[0]} ({hi[1]})"
            places = {x["pk"] for x in g if x["pk"]}
            if len(places) > 1 and not celiski:
                celiski = "Kaynaklar farklı yerler veriyor: " + ", ".join(sorted(places)[:3])
            base = (60 + (15 if CASUALTY.search(text) else 0)) if conflict else 15
            sev = min(98, base + (min(12, int(math.log2(n) * 4)) if conflict else min(10, n * 2)))
            tr = lead["outlet"].lower() in TR_OUTLETS or lead.get("hint") == "TR" and re.search(r"[çğışöüÇĞİŞÖÜ]", lead["title"])
            e = ev(cat="catisma" if conflict else "haber", title=lead["title"], lat=lat, lon=lon, t=min(x["t"] for x in g),
                   sev=sev, url=lead["url"], src=lead["outlet"], place=name, prec=prec,
                   info=lead.get("desc", "")[:320], cred=cred, nsrc=n, verify=verify,
                   srcs=[{"o": x["outlet"], "u": x["url"], "c": cred_of(x["outlet"]), "t": x["title"], "i": x.get("img") or ""} for x in srcs[:8]],
                   img=next((x.get("img") for x in [lead] + srcs if x.get("img")), ""),
                   upd=max(x["t"] for x in g))
            if celiski:
                e["celiski"] = celiski
            if lead.get("tg") and len(indep) == 0:
                e["tg"] = True
            if tr:
                e["lang"] = "tr"
            if conflict and loc[4]:
                hot[loc[4]] = hot.get(loc[4], 0) + sev
            out.append(e)
        self.hot = [k for k, _ in sorted(hot.items(), key=lambda kv: -kv[1])[:15]]
        with self.lock:
            self._cache = (ver, out)
        return out

    def summary(self):
        with self.lock:
            nc = len(self.by_country)
        return {"countries": nc, "of": len(konum.COUNTRIES), **self.status}


HUB = NewsHub()
