"""
Ek kaynaklar ve sabit katmanlar.
  afad()        AFAD deprem listesi (Türkiye resmî kaynak)
  firms()       NASA FIRMS uydu yangın / ısı noktaları (son 24 sa, MODIS) – anahtarsız açık CSV
  outages()     İnternet kesintileri: IODA (anahtarsız) ya da Cloudflare Radar (token varsa)
  telegram()    Açık Telegram kanallarının web önizlemesi (t.me/s/kanal) – anahtarsız
  radar()       RainViewer yağış radarı kare listesi
  nuclear()     Nükleer santraller (GeoNuclearData, pakete gömülü)
  cables()      Denizaltı internet kabloları (submarinecablemap.com, günlük önbellek)
  osm(bbox,tür) OpenStreetMap Overpass: askerî alanlar, limanlar, boru hatları (yakınlaşınca, görüş alanı için)
"""
import csv
import html
import io
import json
import os
import re
import threading
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

import konum
from kaynaklar import UA, ev, get, get_json, parse_json, quake_sev

ROOT = os.path.dirname(os.path.abspath(__file__))
CACHE_DIR = os.path.join(ROOT, "veri", "onbellek")
os.makedirs(CACHE_DIR, exist_ok=True)


# ------------------------------------------------------------ AFAD
def afad():
    now = datetime.now(timezone.utc)
    q = urllib.parse.urlencode({"start": (now - timedelta(hours=48)).strftime("%Y-%m-%dT%H:%M:%S"),
                                "end": now.strftime("%Y-%m-%dT%H:%M:%S"), "minmag": "2", "orderby": "timedesc", "limit": "500"})
    d = get_json("https://deprem.afad.gov.tr/apiv2/event/filter?" + q, timeout=25)
    out = []
    for x in d if isinstance(d, list) else d.get("result", []):
        try:
            m = float(x.get("magnitude") or 0)
            lat, lon, depth = float(x["latitude"]), float(x["longitude"]), float(x.get("depth") or 0)
            t = datetime.fromisoformat(str(x["date"]).replace("Z", "")).replace(tzinfo=timezone.utc)
        except Exception:
            continue
        place = x.get("location") or ", ".join(p for p in (x.get("district"), x.get("province")) if p) or "Türkiye"
        out.append(ev(cat="deprem", title=f"M{m:.1f} · {place}", lat=lat, lon=lon, t=int(t.timestamp() * 1000), mag=m,
                      depth=round(depth, 1), sev=quake_sev(m, depth), src="AFAD", lang="tr",
                      url=f"https://deprem.afad.gov.tr/event-detail/{x.get('eventID', '')}",
                      info=f"Büyüklük {m:.1f} ({x.get('type') or 'ML'}) · Derinlik {depth:.0f} km", place=place,
                      **({"ccx": "TR"} if (x.get("country") or "Türkiye") in ("Türkiye", "Turkey") and x.get("province") else {})))
    if not out and not isinstance(d, list):
        raise RuntimeError("AFAD yanıtı beklenmedik biçimde")
    return out


# ------------------------------------------------------------ NASA FIRMS
FIRMS_URL = "https://firms.modaps.eosdis.nasa.gov/data/active_fire/modis-c6.1/csv/MODIS_C6_1_Global_24h.csv"


def firms():
    """[[enlem, boylam, frp(MW), zaman_ms, güven], ...] – sadece güveni >= 50 olanlar."""
    raw = get(FIRMS_URL, timeout=60).decode("utf-8", errors="replace")
    out = []
    for r in csv.DictReader(io.StringIO(raw)):
        try:
            conf = int(r.get("confidence") or 0)
            if conf < 50:
                continue
            t = datetime.strptime(r["acq_date"] + r["acq_time"].zfill(4), "%Y-%m-%d%H%M").replace(tzinfo=timezone.utc)
            out.append([round(float(r["latitude"]), 3), round(float(r["longitude"]), 3), round(float(r.get("frp") or 0), 1),
                        int(t.timestamp() * 1000), conf])
        except Exception:
            continue
    return out


# ------------------------------------------------------------ internet kesintileri
def outages(cf_token=None):
    now = int(time.time())
    out = []
    if cf_token:
        req = urllib.request.Request("https://api.cloudflare.com/client/v4/radar/annotations/outages?dateRange=2d&format=json&limit=100",
                                     headers={**UA, "Authorization": "Bearer " + cf_token})
        with urllib.request.urlopen(req, timeout=25) as r:
            d = parse_json(r.read())
        for a in (d.get("result") or {}).get("annotations", []):
            for cc in (a.get("locations") or []):
                cap = konum.CAPITAL.get(cc)
                if not cap:
                    continue
                cause = a.get("outage", {}).get("outageCause") or a.get("eventType") or ""
                out.append(ev(cat="kesinti", title=f"İnternet kesintisi · {konum.COUNTRY_NAME.get(cc, cc)}", lat=cap[1], lon=cap[2],
                              t=int(datetime.fromisoformat(a["startDate"].replace("Z", "+00:00")).timestamp() * 1000),
                              sev=70 if "government" in cause.lower() else 55, src="Cloudflare Radar", lang="tr", place=cap[0], prec="ülke",
                              url=a.get("linkedUrl") or "https://radar.cloudflare.com/outage-center",
                              info=" · ".join(x for x in [cause, a.get("description") or "", a.get("scope") or ""] if x)[:300]))
        return out
    url = f"https://api.ioda.inetintel.cc.gatech.edu/v2/outages/summary?from={now - 86400}&until={now}&entityType=country&limit=100"
    d = get_json(url, timeout=30)
    for x in d.get("data") or []:
        ent = x.get("entity") or {}
        cc = (ent.get("code") or "").upper()
        score = (x.get("scores") or {}).get("overall") or 0
        if not cc or score < 5000:      # IODA skorları logaritmik; küçükler gürültü
            continue
        cap = konum.CAPITAL.get(cc)
        if not cap:
            continue
        sev = 50 if score < 1e5 else 65 if score < 1e7 else 80
        out.append(ev(cat="kesinti", title=f"İnternet kesintisi · {ent.get('name') or konum.COUNTRY_NAME.get(cc, cc)}",
                      lat=cap[1], lon=cap[2], t=(now - 3600) * 1000, sev=sev, src="IODA", lang="tr", place=cap[0], prec="ülke",
                      url=f"https://ioda.inetintel.cc.gatech.edu/country/{cc}",
                      info=f"Son 24 sa kesinti skoru {int(score):,} · {x.get('event_cnt', '?')} olay (BGP / aktif ölçüm / ağ teleskobu)".replace(",", ".")))
    return out


# ------------------------------------------------------------ Telegram (açık kanal önizlemesi)
def telegram_channel(ch):
    raw = get(f"https://t.me/s/{ch}", timeout=20).decode("utf-8", errors="replace")
    items = []
    for block in raw.split('class="tgme_widget_message_wrap')[1:]:   # her mesaj kendi bloğunda
        post = re.search(r'data-post="([^"]+)"', block)
        body = re.search(r'<div class="tgme_widget_message_text[^"]*"[^>]*>(.*?)</div>', block, re.S)
        dt = re.search(r'<time[^>]+datetime="([^"]+)"', block)
        if not (post and body and dt):
            continue
        text = re.sub(r"<br\s*/?>", " ", body.group(1))
        text = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", text))).strip()
        if len(text) < 25:
            continue
        title = re.split(r"(?<=[.!?])\s", text, 1)[0][:220]
        items.append({"title": title, "outlet": f"Telegram · {ch}", "url": f"https://t.me/{post.group(1)}", "desc": text[:400],
                      "t": int(datetime.fromisoformat(dt.group(1).replace("Z", "+00:00")).timestamp() * 1000), "hint": None, "tg": True})
    return items[-30:]


# ------------------------------------------------------------ RainViewer
def radar():
    d = get_json("https://api.rainviewer.com/public/weather-maps.json", timeout=15)
    frames = (d.get("radar") or {}).get("past", []) + (d.get("radar") or {}).get("nowcast", [])
    return {"host": d.get("host"), "frames": [{"t": f["time"] * 1000, "path": f["path"]} for f in frames]}


# ------------------------------------------------------------ sabit katmanlar
def nuclear():
    with open(os.path.join(ROOT, "veri", "nukleer.json"), encoding="utf-8") as f:
        return json.load(f)


_cables = {"t": 0, "data": None}


def cables():
    path = os.path.join(CACHE_DIR, "kablolar.json")
    if _cables["data"] and time.time() - _cables["t"] < 86400:
        return _cables["data"]
    try:
        if os.path.exists(path) and time.time() - os.path.getmtime(path) < 7 * 86400:
            with open(path, encoding="utf-8") as f:
                data = json.load(f)
        else:
            gj = get_json("https://www.submarinecablemap.com/api/v3/cable/cable-geo.json", timeout=60)
            data = []
            for ft in gj.get("features", []):
                g = ft.get("geometry") or {}
                lines = g["coordinates"] if g.get("type") == "MultiLineString" else [g.get("coordinates", [])]
                data.append({"n": ft["properties"].get("name", ""), "c": ft["properties"].get("color", "#38e1ff"),
                             "l": [[[round(x, 3), round(y, 3)] for x, y in ln[::2] + ln[-1:]] for ln in lines if len(ln) > 1]})
            with open(path, "w", encoding="utf-8") as f:
                json.dump(data, f)
        _cables.update(t=time.time(), data=data)
    except Exception as e:
        raise RuntimeError(f"kablo verisi alınamadı: {e}")
    return _cables["data"]


OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter",
            "https://maps.mail.ru/osm/tools/overpass/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]
_op_bad = {}      # sunucu -> bu zamana kadar deneme (hata sonrası bekleme)
OSM_Q = {
    "askeri": 'nwr["military"~"base|airfield|naval_base|barracks|range|training_area"]({b});nwr["landuse"="military"]["name"]({b});',
    "liman": 'nwr["landuse"="port"]({b});nwr["harbour"~"yes|port"]["name"]({b});nwr["industrial"="port"]({b});',
    "boru": 'way["man_made"="pipeline"]["substance"~"gas|oil|fuel|petroleum"]({b});',
}
_osm_cache = {}
_osm_lock = threading.Lock()
_op_sem = threading.Semaphore(1)


def osm(kind, s, w, n, e):
    """Görüş alanındaki OSM nesneleri. bbox en fazla ~8°x8° olmalı."""
    if kind not in OSM_Q:
        raise ValueError("bilinmeyen tür")
    s, w, n, e = (round(v * 2) / 2 for v in (s, w, n, e))
    if (n - s) * (e - w) > 40:
        raise ValueError("Alan çok geniş – daha fazla yakınlaş")
    key = (kind, s, w, n, e)
    with _osm_lock:
        c = _osm_cache.get(key)
        if c and time.time() - c[0] < 6 * 3600:
            return c[1]
    b = f"{s},{w},{n},{e}"
    geom = "out geom 400;" if kind == "boru" else "out center 600;"
    q = f"[out:json][timeout:25];({OSM_Q[kind].format(b=b)});{geom}"
    errs, d = [], None
    _op_sem.acquire()          # Overpass IP başına 2 eş zamanlı sorgu verir: hep sırayla sor
    try:
        d, errs = _overpass(q)
    finally:
        _op_sem.release()
    if d is None:
        if c:                 # süresi geçmiş de olsa aynı alanın önbelleği varsa onu ver
            return c[1]
        raise RuntimeError("OSM sunucuları şu an yoğun, birkaç dakika sonra otomatik tekrar denenecek (" + "; ".join(errs[:3]) + ")")
    return _osm_finish(kind, key, d)


def _overpass(q):
    errs, d = [], None
    order = sorted(OVERPASS, key=lambda u: _op_bad.get(u, 0))          # en son sorunsuz olan önce
    for url in order:
        try:
            req = urllib.request.Request(url, data=urllib.parse.urlencode({"data": q}).encode(),
                                         headers={**UA, "Accept": "application/json", "Content-Type": "application/x-www-form-urlencoded"})
            with urllib.request.urlopen(req, timeout=30 if _op_bad.get(url, 0) > time.time() else 60) as r:
                d = parse_json(r.read())
            if "elements" not in d:
                raise ValueError(d.get("remark") or "beklenmeyen yanıt")
            if d.get("remark") and not d["elements"]:          # "runtime error: Query timed out" vb.
                raise ValueError(d["remark"][:80])
            _op_bad.pop(url, None)
            break
        except Exception as ex:
            code = getattr(ex, "code", None)
            _op_bad[url] = time.time() + (120 if code == 429 else 300)
            msg = "zaman aşımı" if "10060" in str(ex) or "timed out" in str(ex) else str(ex)[:70]
            errs.append(f"{url.split('/')[2]}: {'HTTP ' + str(code) if code else msg}")
            d = None
    return d, errs


def _osm_finish(kind, key, d):
    out = []
    for x in d.get("elements", []):
        tags = x.get("tags") or {}
        name = tags.get("name:tr") or tags.get("name:en") or tags.get("name") or ""
        if kind == "boru":
            pts = [[round(p["lon"], 4), round(p["lat"], 4)] for p in x.get("geometry") or []]
            if len(pts) > 1:
                out.append({"n": name or tags.get("operator", ""), "s": tags.get("substance", ""), "l": pts})
        else:
            c = x.get("center") or {"lat": x.get("lat"), "lon": x.get("lon")}
            if c.get("lat") is None:
                continue
            out.append({"n": name, "t": tags.get("military") or tags.get("landuse") or tags.get("harbour") or "",
                        "lat": round(c["lat"], 4), "lon": round(c["lon"], 4), "op": tags.get("operator", ""),
                        "u": f"https://www.openstreetmap.org/{x['type']}/{x['id']}"})
    with _osm_lock:
        _osm_cache[key] = (time.time(), out)
    return out


# ------------------------------------------------------------ uydular (CelesTrak TLE, 6 saat disk önbelleği)
SAT_GROUPS = {"stations": "Uzay istasyonları", "military": "Askerî", "resource": "Yer gözlem / keşif", "gnss": "Navigasyon (GPS/GLONASS/Galileo/BeiDou)",
              "weather": "Meteoroloji", "starlink": "Starlink"}
_sat_lock = threading.Lock()


SAT_NAME = {
    "stations": r"^(ISS|CSS|TIANHE|WENTIAN|MENGTIAN|TIANZHOU|SHENZHOU|SOYUZ|PROGRESS|CREW DRAGON|DRAGON|AXIOM|HTV|CYGNUS)",
    "weather": r"^(NOAA|GOES|METOP|METEOR|FENGYUN|FY-|HIMAWARI|METEOSAT|MSG|ELEKTRO|INSAT-3D|GOMS|DMSP|SUOMI|JPSS|GK-2A|ARKTIKA)",
    "starlink": r"^STARLINK",
    "gnss": r"^(GPS|NAVSTAR|GLONASS|COSMOS 2[45]\d\d \(GLONASS|GALILEO|GSAT0|BEIDOU|QZS|IRNSS|NAVIC)",
    "resource": r"^(SENTINEL|LANDSAT|WORLDVIEW|PLEIADES|SPOT|GAOFEN|SUPERVIEW|KOMPSAT|RESURS|CARTOSAT|RADARSAT|ICEYE|CAPELLA|TERRA|AQUA|SKYSAT|FLOCK|GOKTURK|GÖKTÜRK|RASAT|IMECE)",
    "military": r"^(USA |NROL|COSMOS|KOSMOS|YAOGAN|OFEQ|OFFEQ|SAR-LUPE|SARAH|CSO|HELIOS|GOKTURK|IMECE|WGS|MUOS|AEHF|SBIRS|DSP|MILSTAR|SKYNET|SICRAL|SYRACUSE|BLACKJACK|TJS|SHIYAN|LUCH|OLYMP)",
}


def _tle_parse(text):
    lines = [l.rstrip() for l in text.splitlines() if l.strip()]
    out, i = [], 0
    while i < len(lines) - 2:
        if lines[i + 1].startswith("1 ") and lines[i + 2].startswith("2 ") and not lines[i].startswith(("1 ", "2 ")):
            out.append([lines[i].strip(), lines[i + 1].strip(), lines[i + 2].strip()])
            i += 3
        else:
            i += 1
    return out


def _celestrak(group, timeout=60):
    errs = []
    for u in (f"https://celestrak.org/NORAD/elements/gp.php?GROUP={group}&FORMAT=tle",
              f"https://celestrak.com/NORAD/elements/gp.php?GROUP={group}&FORMAT=tle",
              f"https://celestrak.org/NORAD/elements/{group}.txt"):
        try:
            raw = get(u, timeout=timeout).decode("utf-8", "replace")
            if len(_tle_parse(raw)) > 0:
                return raw
            errs.append(" ".join(re.sub(r"<[^>]+>", " ", raw[:160]).split())[:70] or "boş yanıt")
        except Exception as ex:
            errs.append(f"HTTP {ex.code}" if hasattr(ex, "code") else f"{ex.__class__.__name__}")
        time.sleep(1)
    raise RuntimeError("; ".join(errs[:2]))


def _cached_tle(name, fetch, max_age=6 * 3600):
    path = os.path.join(CACHE_DIR, f"tle_{name}.txt")
    if os.path.exists(path) and time.time() - os.path.getmtime(path) < max_age:
        with open(path, encoding="utf-8") as f:
            return f.read()
    try:
        raw = fetch()
        with open(path, "w", encoding="utf-8") as f:
            f.write(raw)
        return raw
    except Exception:
        if os.path.exists(path):                      # süresi geçmiş önbellek: yoktan iyidir
            with open(path, encoding="utf-8") as f:
                return f.read()
        raise


def satellites(group):
    if group not in SAT_GROUPS:
        raise ValueError("bilinmeyen uydu grubu")
    with _sat_lock:
        try:
            return _tle_parse(_cached_tle(group, lambda: _celestrak(group)))
        except Exception as e1:
            # yedek: tüm aktif uydular tek dosyada, isimden gruba ayır
            try:
                allsat = _tle_parse(_cached_tle("active", lambda: _celestrak("active", 90), 12 * 3600))
            except Exception as e2:
                raise RuntimeError(f"CelesTrak: {e1} / toplu liste: {e2}")
            rx = re.compile(SAT_NAME[group], re.I)
            out = [x for x in allsat if rx.search(x[0])]
            if not out:
                raise RuntimeError(f"CelesTrak: {e1}")
            return out
