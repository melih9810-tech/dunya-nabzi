"""
Veri kaynaklari. Her fonksiyon ortak semada olay listesi dondurur:
  {id, cat, title, lat, lon, t(ms), mag, sev(0-100), url, src, info, place?, track?}
Yeni kaynak eklemek: ayni semada liste donduren bir fonksiyon yaz, server.py'deki SOURCES'a ekle.
"""
import hashlib
import html
import json
import math
import random
import re
import threading
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime

from yerler import locate

UA = {"User-Agent": "Mozilla/5.0 (compatible; DunyaNabzi-OSINT/2.1; +https://github.com/melih9810-tech/dunya-nabzi)"}
NEWS_MAX_AGE_H = 72


def get(url, timeout=20):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        raw = r.read()
        enc = (r.headers.get("Content-Encoding") or "").lower()
    if enc == "gzip" or raw[:2] == b"\x1f\x8b":
        import gzip
        raw = gzip.decompress(raw)
    return raw


def parse_json(raw):
    """JSON yerine HTML hata sayfası / boş yanıt gelirse anlaşılır hata ver (\"Expecting value\" yerine)."""
    if isinstance(raw, bytes):
        if raw[:2] == b"\x1f\x8b":
            import gzip
            raw = gzip.decompress(raw)
        raw = raw.decode("utf-8-sig", "replace")
    txt = raw.strip()
    if not txt:
        raise ValueError("sunucu boş yanıt döndü (yoğun olabilir, birazdan tekrar denenecek)")
    if txt[0] not in "{[":
        m = (re.search(r"<strong[^>]*>\s*Error\s*</strong>\s*:?\s*(.*?)</p>", txt, re.I | re.S)      # Overpass hata açıklaması
             or re.search(r"<title>(.*?)</title>", txt, re.I | re.S) or re.search(r"<p>(.*?)</p>", txt, re.I | re.S))
        msg = " ".join(re.sub(r"<[^>]+>", " ", m.group(1) if m else txt[:160]).split())
        raise ValueError("JSON yerine hata sayfası döndü: " + html.unescape(msg)[:140])
    return json.loads(txt)


def get_json(url, timeout=20):
    return parse_json(get(url, timeout))


def to_ms(s):
    if not s:
        return int(time.time() * 1000)
    try:
        dt = datetime.fromisoformat(s.strip().replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return int(dt.timestamp() * 1000)
    except Exception:
        pass
    try:
        return int(parsedate_to_datetime(s).timestamp() * 1000)
    except Exception:
        return int(time.time() * 1000)


def ev(**kw):
    kw.setdefault("mag", 0)
    kw.setdefault("info", "")
    kw["lat"], kw["lon"] = round(kw["lat"], 4), round(kw["lon"], 4)
    kw["sev"] = int(max(0, min(100, kw.get("sev", 10))))
    kw["id"] = hashlib.sha1(f"{kw['src']}|{kw['title']}|{kw['lat']:.2f}".encode()).hexdigest()[:12]
    return kw


def quake_sev(m, depth=50, tsunami=False):
    s = 10 if m < 3 else 20 if m < 4 else 40 if m < 5 else 60 if m < 6 else 80 if m < 7 else 95
    if m >= 5 and depth < 20:
        s += 5
    return s + (10 if tsunami else 0)


# ------------------------------------------------------------ depremler
def usgs():
    d = get_json("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson")
    out = []
    for f in d.get("features", []):
        p, c = f["properties"], f["geometry"]["coordinates"]
        m = p.get("mag") or 0
        ts = bool(p.get("tsunami"))
        out.append(ev(
            cat="deprem", title=f"M{m:.1f} · {p.get('place') or 'Bilinmeyen konum'}",
            lat=c[1], lon=c[0], t=p.get("time") or to_ms(None), mag=m, depth=round(c[2], 1),
            sev=quake_sev(m, c[2], ts), url=p.get("url"), src="USGS",
            tkey=p.get("place") or "", tprefix=f"M{m:.1f} · ",
            info=f"Büyüklük {m:.1f} · Derinlik {c[2]:.0f} km" + (" · TSUNAMI UYARISI" if ts else "")
                 + (f" · Hissedildi: {p['felt']} bildirim" if p.get("felt") else ""),
        ))
    return out


KANDILLI_RE = re.compile(
    r"^(\d{4}\.\d{2}\.\d{2})\s+(\d{2}:\d{2}:\d{2})\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(\d+\.\d+)\s+"
    r"(\S+)\s+(\S+)\s+(\S+)\s+(.+?)\s{2,}(\S.*)?$")


def kandilli():
    raw = get("http://www.koeri.boun.edu.tr/scripts/lst0.asp").decode("windows-1254", errors="replace")
    out = []
    tr = timezone(timedelta(hours=3))
    for line in raw.splitlines():
        m = KANDILLI_RE.match(line.strip())
        if not m:
            continue
        date, clock, lat, lon, depth, md, ml, mw, place = m.groups()[:9]
        mag = next((float(x) for x in (mw, ml, md) if x not in ("-.-", "")), 0.0)
        if mag < 2.0:  # Kandilli: 2.0 alti alinmaz
            continue
        t = datetime.strptime(f"{date} {clock}", "%Y.%m.%d %H:%M:%S").replace(tzinfo=tr)
        place = re.sub(r"\s+", " ", place).strip().title()
        out.append(ev(
            cat="deprem", title=f"M{mag:.1f} · {place}", lat=float(lat), lon=float(lon),
            t=int(t.timestamp() * 1000), mag=mag, depth=float(depth), sev=quake_sev(mag, float(depth)),
            url="http://www.koeri.boun.edu.tr/scripts/lst0.asp", src="Kandilli",
            info=f"Büyüklük {mag:.1f} · Derinlik {float(depth):.0f} km", place=place,
            **({} if re.search(r"DENIZ|YUNANISTAN|IRAN|IRAK|SURIYE|BULGARISTAN|GURCISTAN|ERMENISTAN|AZERBAYCAN|KIBRIS", place.upper()) else {"ccx": "TR"}),
        ))
    if not out:
        raise RuntimeError("Kandilli listesi okunamadi")
    return out


# --------------------------------------------------------- NASA EONET
EONET_CAT = {
    "wildfires": ("yangin", 25), "severeStorms": ("firtina", 45), "volcanoes": ("volkan", 40),
    "floods": ("sel", 45), "seaLakeIce": ("buz", 10), "drought": ("kuraklik", 30),
    "landslides": ("heyelan", 40), "earthquakes": ("deprem", 30),
}


def _pt(g):
    c = g.get("coordinates")
    if g.get("type") == "Point":
        return c[1], c[0]
    try:
        ring = c[0]
        return sum(p[1] for p in ring) / len(ring), sum(p[0] for p in ring) / len(ring)
    except Exception:
        return None


def eonet():
    d = get_json("https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=30")
    out = []
    for e in d.get("events", []):
        geos = e.get("geometry") or []
        if not geos:
            continue
        cat, sev = EONET_CAT.get((e.get("categories") or [{}])[0].get("id"), ("diger", 15))
        if cat == "deprem":
            continue
        last = geos[-1]
        pt = _pt(last)
        if not pt:
            continue
        info = ""
        mv = last.get("magnitudeValue")
        if mv:
            unit = last.get("magnitudeUnit") or ""
            info = f"{mv} {unit}".strip()
            if cat == "firtina" and unit == "kts":
                sev = 45 if mv < 64 else 65 if mv < 96 else 85  # tropik firtina / kasirga / buyuk kasirga
                info = f"Rüzgâr {mv} knot (~{round(mv * 1.852)} km/sa)"
            if cat == "yangin" and unit == "acres":
                sev = 25 if mv < 5000 else 40 if mv < 50000 else 55
                info = f"Yanan alan ~{round(mv * 0.004047):,} km²".replace(",", ".")
        x = ev(cat=cat, title=e.get("title", ""), lat=pt[0], lon=pt[1], t=to_ms(last.get("date")),
               sev=sev, url=(e.get("sources") or [{}])[0].get("url") or e.get("link"),
               src="NASA EONET", info=info)
        if cat == "firtina" and len(geos) > 1:
            x["track"] = [[round(a, 3), round(b, 3)] for a, b in (p for p in map(_pt, geos) if p)]
        out.append(x)
    return out


# ---------------------------------------------------------------- GDACS
GDACS_CAT = {"TC": "firtina", "FL": "sel", "VO": "volkan", "DR": "kuraklik", "WF": "yangin"}
GDACS_LVL = {"Green": ("Yeşil", 30), "Orange": ("Turuncu", 65), "Red": ("Kırmızı", 90)}


def _gdacs_rss():
    """Yedek: GDACS RSS (API 400 verirse)."""
    root = ET.fromstring(get("https://www.gdacs.org/xml/rss.xml", timeout=30))
    feats = []
    for it in root.iter("item"):
        f = {}
        for ch in it.iter():
            f[ch.tag.rsplit("}", 1)[-1].lower()] = (ch.text or "").strip()
        try:
            lat, lon = float(f.get("lat")), float(f.get("long") or f.get("lon"))
        except (TypeError, ValueError):
            pt = (f.get("point") or "").split()
            if len(pt) != 2:
                continue
            lat, lon = float(pt[0]), float(pt[1])
        feats.append({"geometry": {"type": "Point", "coordinates": [lon, lat]},
                      "properties": {"eventtype": f.get("eventtype"), "name": f.get("title"), "alertlevel": f.get("alertlevel"),
                                     "url": f.get("link"), "country": f.get("country"), "fromdate": f.get("fromdate") or f.get("pubdate"),
                                     "severitydata": {"severitytext": f.get("severity", "")}}})
    return {"features": feats}


def gdacs():
    d, errs = None, []
    t1 = datetime.now(timezone.utc)
    for u in ("https://www.gdacs.org/gdacsapi/api/events/geteventlist/MAP",
              "https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=EQ;TC;FL;VO;DR;WF&alertlevel=green;orange;red"
              f"&fromDate={(t1 - timedelta(days=10)).strftime('%Y-%m-%d')}&toDate={t1.strftime('%Y-%m-%d')}"):
        try:
            d = get_json(u, timeout=30)
            if d.get("features"):
                break
        except Exception as e:
            errs.append(str(e)[:60])
    if not d or not d.get("features"):
        try:
            d = _gdacs_rss()
        except Exception as e:
            raise RuntimeError("GDACS API ve RSS alınamadı: " + "; ".join(errs + [str(e)[:60]]))
    out = []
    for f in d.get("features", []):
        p, g = f.get("properties") or {}, f.get("geometry") or {}
        et = p.get("eventtype")
        if et not in GDACS_CAT or g.get("type") != "Point":
            continue
        lvl, sev = GDACS_LVL.get(p.get("alertlevel"), (p.get("alertlevel") or "?", 30))
        url = p.get("url")
        if isinstance(url, dict):
            url = url.get("report") or url.get("details")
        st = (p.get("severitydata") or {}).get("severitytext") or ""
        out.append(ev(
            cat=GDACS_CAT[et], title=p.get("name") or p.get("description") or et,
            lat=g["coordinates"][1], lon=g["coordinates"][0], t=to_ms(p.get("fromdate")),
            sev=sev, url=url, src="GDACS", place=p.get("country") or None,
            info=f"GDACS uyarı seviyesi: {lvl}" + (f" · {st}" if st else ""),
        ))
    return out


# ------------------------------------------------- haberler / catisma
FEEDS = [
    ("BBC", "https://feeds.bbci.co.uk/news/world/rss.xml"),
    ("Al Jazeera", "https://www.aljazeera.com/xml/rss/all.xml"),
    ("The Guardian", "https://www.theguardian.com/world/rss"),
    ("France 24", "https://www.france24.com/en/rss"),
    ("DW", "https://rss.dw.com/rdf/rss-en-world"),
    ("NYT", "https://rss.nytimes.com/services/xml/rss/nyt/World.xml"),
    ("BBC Türkçe", "https://feeds.bbci.co.uk/turkce/rss.xml"),
    ("AA", "https://www.aa.com.tr/tr/rss/default?cat=dunya"),
]
TR_SOURCES = {"BBC Türkçe", "AA", "Kandilli"}

CONFLICT = re.compile(
    r"\b(wars?|attack\w*|strikes?|struck|airstrikes?|missiles?|drones?|bomb\w*|shell(ing|ed)|killed|kills|"
    r"troops|military|army|rebels?|ceasefire|truce|clash\w*|fighting|offensive|invasion|invade\w*|"
    r"insurgen\w*|terror\w*|gunmen|hostages?|soldiers?|artillery|front ?line|militia\w*|shot dead|"
    r"massacre|jihadist\w*|coup|"
    r"savaş\w*|saldırı\w*|saldırd\w*|füze\w*|bombardıman\w*|bomba\w*|çatışma\w*|ateşkes\w*|"
    r"öldürüldü|hayatını kaybetti|asker\w*|ordu\w*|SİHA|İHA|insansız hava\w*|operasyon\w*|işgal\w*|"
    r"cephe\w*|roket\w*|terör\w*|rehine\w*|darbe\w*|katliam\w*)\b", re.I)
CASUALTY = re.compile(r"\b(kill|kills|killed|killing|dead|deaths|massacre|casualt\w*|öldü\w*|hayatını kaybett\w*|ölü\w*|katliam\w*)\b", re.I)


def _local(tag):
    return tag.rsplit("}", 1)[-1]


def news():
    out, seen, ok = [], set(), 0
    cutoff = (time.time() - NEWS_MAX_AGE_H * 3600) * 1000
    for src, url in FEEDS:
        try:
            root = ET.fromstring(get(url))
            ok += 1
        except Exception:
            continue
        for it in root.iter():
            if _local(it.tag) != "item":
                continue
            f = {}
            for c in it:
                f.setdefault(_local(c.tag), (c.text or "").strip())
            title = re.sub(r"\s+", " ", html.unescape(f.get("title", ""))).strip()
            norm = re.sub(r"\W+", "", title.lower())
            if not title or norm in seen:
                continue
            seen.add(norm)
            desc = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html.unescape(f.get("description", "")))).strip()
            t = to_ms(f.get("pubDate") or f.get("date") or f.get("updated"))
            if t < cutoff:
                continue
            loc = locate(title) or locate(desc[:400])
            if not loc:
                continue
            name, lat, lon = loc
            text = title + " " + desc[:200]
            conflict = bool(CONFLICT.search(text))
            sev = (60 + (15 if CASUALTY.search(text) else 0)) if conflict else 15
            r = random.Random(title)  # ayni ulkedeki haberler ust uste binmesin
            spread = 0.35 if name in CITY_NAMES else 1.4
            out.append(ev(
                cat="catisma" if conflict else "haber", title=title,
                lat=lat + r.uniform(-spread, spread), lon=lon + r.uniform(-spread, spread),
                t=t, sev=sev, url=f.get("link"), src=src, place=name,
                info=(desc[:320] + "…") if len(desc) > 320 else desc,
            ))
    if ok == 0:
        raise RuntimeError("Hicbir haber akisina ulasilamadi")
    return out


from yerler import PLACES  # noqa: E402
CITY_NAMES = {p[0] for p in PLACES if p[1]}


# ------------------------------------------------------- hava trafigi
# Ucak satiri: [icao, cagri, ulke, enlem, boylam, irtifa_m, hiz_kt, rota, squawk, flag, tip, tescil, aciklama,
#               isaret_kaynagi, konum_zamani_ms, veri_kaynagi]
#   flag: 0 sivil/bilinmiyor, 1 askeri, 2 acil durum squawk
MIL_PREFIX = ("RCH", "CNV", "FORTE", "HOMER", "LAGR", "JAKE", "DUKE", "SPAR", "SAM", "NAVY", "EVAC",
              "TOPCAT", "NATO", "MMF", "ASCOT", "RRR", "GAF", "CTM", "IAM", "BAF", "PLF", "HAF",
              "TUAF", "RSD", "CFC", "SHF", "KNIFE", "QUID", "HAVOC", "NCHO")
SQUAWK = {"7500": ("Kaçırma (7500)", 95), "7600": ("Telsiz arızası (7600)", 50), "7700": ("Genel acil durum (7700)", 75)}
# Ucretsiz, anahtarsiz topluluk ADS-B aglari (readsb bicimi). Her biri ~1 istek/sn kabul ediyor.
READSB = [
    {"name": "airplanes.live", "mil": "https://api.airplanes.live/v2/mil",
     "sqk": "https://api.airplanes.live/v2/squawk/{}", "area": "https://api.airplanes.live/v2/point/{lat}/{lon}/{r}"},
    {"name": "adsb.lol", "mil": "https://api.adsb.lol/v2/mil",
     "sqk": "https://api.adsb.lol/v2/sqk/{}", "area": "https://api.adsb.lol/v2/lat/{lat}/lon/{lon}/dist/{r}"},
    {"name": "adsb.fi", "mil": "https://opendata.adsb.fi/api/v2/mil",
     "sqk": "https://opendata.adsb.fi/api/v2/sqk/{}", "area": "https://opendata.adsb.fi/api/v2/lat/{lat}/lon/{lon}/dist/{r}"},
]
_last_call = {}
_throttle_lock = threading.Lock()


def polite_get(name, url, gap=2.5, timeout=12):
    """Saglayici basina en az `gap` saniye aralikla istek (ucretsiz API kurallarina uyum)."""
    while True:
        with _throttle_lock:
            wait = gap - (time.time() - _last_call.get(name, 0))
            if wait <= 0:
                _last_call[name] = time.time()
                break
        time.sleep(wait)
    return get(url, timeout=timeout)


def readsb_rows(prov, url, mil=False):
    d = parse_json(polite_get(prov, url))
    now = d.get("now")
    now = (now / 1000 if now and now > 1e11 else now) or time.time()
    rows = []
    for a in d.get("ac") or []:
        lat, lon, alt = a.get("lat"), a.get("lon"), a.get("alt_baro")
        sp = a.get("seen_pos")
        if lat is None or lon is None or alt == "ground" or (sp or 0) > 300:
            continue
        sq = str(a.get("squawk") or "")
        db_mil = bool((a.get("dbFlags") or 0) & 1)
        flag = 2 if sq in SQUAWK else 1 if (mil or db_mil) else 0
        rows.append([a.get("hex", "").lower().lstrip("~"), (a.get("flight") or "").strip(), "", round(lat, 4), round(lon, 4),
                     round((alt or 0) * 0.3048), round(a.get("gs") or 0), round(a.get("track") or a.get("true_heading") or 0),
                     sq, flag, a.get("t") or "", a.get("r") or "", a.get("desc") or a.get("ownOp") or "",
                     "veritabanı" if (mil or db_mil) else "", int((now - (sp or 0)) * 1000), prov,
                     a.get("nic") if a.get("nic") is not None else -1, a.get("baro_rate") or a.get("geom_rate") or 0])
    return rows


_os_token = {"tok": None, "exp": 0}


def opensky_token(cid, secret):
    if _os_token["tok"] and time.time() < _os_token["exp"] - 60:
        return _os_token["tok"]
    data = urllib.parse.urlencode({"grant_type": "client_credentials", "client_id": cid, "client_secret": secret}).encode()
    req = urllib.request.Request("https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token",
                                 data=data, headers=UA)
    with urllib.request.urlopen(req, timeout=20) as r:
        d = parse_json(r.read())
    _os_token.update(tok=d["access_token"], exp=time.time() + d.get("expires_in", 1800))
    return _os_token["tok"]


def opensky_global(cid=None, secret=None):
    """Tum dunya goruntusu. Anonim: ~100 sorgu/gun. Ucretsiz hesapla (ayarlar.json): ~1000 sorgu/gun."""
    headers = dict(UA)
    if cid and secret:
        headers["Authorization"] = "Bearer " + opensky_token(cid, secret)
    req = urllib.request.Request("https://opensky-network.org/api/states/all", headers=headers)
    with urllib.request.urlopen(req, timeout=45) as r:
        d = parse_json(r.read())
    rows = []
    for s in d.get("states") or []:
        lon, lat = s[5], s[6]
        if lat is None or lon is None or s[8]:
            continue
        icao, cs = s[0], (s[1] or "").strip()
        alt = s[7] if s[7] is not None else (s[13] or 0)
        sq = s[14] or ""
        guess = cs.startswith(MIL_PREFIX) or icao[:2] in ("ae", "af")
        rows.append([icao, cs, s[2], round(lat, 4), round(lon, 4), round(alt or 0), round((s[9] or 0) * 1.94384),
                     round(s[10] or 0), sq, 2 if sq in SQUAWK else 1 if guess else 0, "", "", "",
                     "tahmin" if guess else "", int((s[3] or s[4] or time.time()) * 1000), "OpenSky",
                     -1, round((s[11] or 0) * 196.85)])
    return rows


def emergency_events(rows):
    out = []
    for r in rows:
        if r[9] == 2 and r[8] in SQUAWK:
            label, sev = SQUAWK[r[8]]
            out.append(ev(cat="ucak", title=f"{r[1] or r[0].upper()} · {label}", lat=r[3], lon=r[4],
                          t=r[14], sev=sev, src="ADS-B", icao=r[0], lang="tr",
                          url=f"https://globe.adsbexchange.com/?icao={r[0]}",
                          info=" · ".join(x for x in [r[12] or r[10], f"{round(r[5] * 3.281):,} ft".replace(",", "."), f"{r[6]} kt"] if x)))
    return out


def haversine_km(a, b, c, d):
    p = math.pi / 180
    x = math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2
    return 12742 * math.asin(math.sqrt(x))
