"""
GDELT 2.0 olay akisi: dunya basinindan 15 dakikada bir cikarilan, sehir hassasiyetinde konumlanmis olaylar.
Sadece catisma (CAMEO 18-20), protesto (14) ve gerilim (13.8, 15, 17) olaylari alinir.
Indirilen 15 dakikalik dosyalar bellekte tutulur; her yenilemede sadece yeni dosyalar indirilir.
"""
import io
import math
import threading
import time
import zipfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse

from kaynaklar import ev, get

WINDOW_H = 12          # kac saatlik olay tutulsun
MAX_NEW_PER_CALL = 16  # bir yenilemede en fazla kac dosya indirilsin (ilk acilista ~4 saat)
MAX_EVENTS = 1100
BASE = "http://data.gdeltproject.org/gdeltv2/"

# CAMEO kodu -> (Turkce aciklama, kategori, temel siddet)
CODES = {
    "138": ("Askerî saldırı tehdidi", "gerilim", 35),
    "140": ("Protesto", "protesto", 18), "141": ("Gösteri / yürüyüş", "protesto", 20),
    "142": ("Açlık grevi", "protesto", 20), "143": ("Grev / boykot", "protesto", 20),
    "144": ("Yol / bina işgali", "protesto", 25), "145": ("Şiddetli protesto / isyan", "protesto", 42),
    "150": ("Askerî güç gösterisi", "gerilim", 30), "151": ("Polis alarmı", "gerilim", 25),
    "152": ("Askerî alarm / yığınak", "gerilim", 40), "153": ("Sınır kapatma", "gerilim", 30),
    "154": ("Olağanüstü hal", "gerilim", 40), "155": ("Siber saldırı", "gerilim", 45),
    "170": ("Baskı / zorlama", "gerilim", 22), "171": ("Mülklere el koyma", "gerilim", 25),
    "172": ("Yaptırım / kısıtlama", "gerilim", 22), "173": ("Gözaltı / tutuklama", "gerilim", 25),
    "174": ("Sınır dışı etme", "gerilim", 25), "175": ("Şiddetli baskı", "gerilim", 48),
    "180": ("Saldırı", "catisma", 55), "181": ("Kaçırma / rehin alma", "catisma", 65),
    "182": ("Fiziksel saldırı", "catisma", 50), "183": ("Bombalı saldırı", "catisma", 75),
    "184": ("İnsan kalkanı", "catisma", 60), "185": ("Suikast girişimi", "catisma", 65),
    "186": ("Suikast", "catisma", 75),
    "190": ("Askerî güç kullanımı", "catisma", 65), "191": ("Abluka", "catisma", 55),
    "192": ("Toprak işgali", "catisma", 70), "193": ("Hafif silahlarla çatışma", "catisma", 65),
    "194": ("Topçu / tank saldırısı", "catisma", 75), "195": ("Hava saldırısı", "catisma", 78),
    "196": ("Ateşkes ihlali", "catisma", 60),
    "200": ("Kitlesel şiddet", "catisma", 85), "201": ("Toplu sürgün", "catisma", 80),
    "202": ("Katliam", "catisma", 90), "203": ("Etnik temizlik", "catisma", 90),
    "204": ("KBRN silah kullanımı", "catisma", 95),
}
ROOT_OK = {"14", "15", "17", "18", "19", "20"}
MIN_SOURCES = {"catisma": 2, "protesto": 3, "gerilim": 3}
GEO_PREC = {"3": "şehir", "4": "şehir", "5": "il / eyalet"}

_files = {}  # dosya zaman damgasi -> satir listesi
_lock = threading.Lock()


def _ts(dt):
    return dt.strftime("%Y%m%d%H%M%S")


def _parse(raw):
    rows = []
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        data = z.read(z.namelist()[0]).decode("utf-8", errors="replace")
    for line in data.splitlines():
        f = line.split("\t")
        if len(f) < 61:
            continue
        root, base = f[28], f[27]
        if root not in ROOT_OK and base != "138":
            continue
        if f[51] not in GEO_PREC or not f[56] or not f[57]:
            continue
        info = CODES.get(base) or CODES.get(root + "0")
        if not info:
            continue
        try:
            rows.append((base, float(f[56]), float(f[57]), f[52], f[53], f[6].title(), f[16].title(),
                         int(f[32] or 0), int(f[31] or 0), f[59], f[60], f[51], f[25] == "1"))
        except ValueError:
            continue
    return rows


def _download(ts):
    try:
        return ts, _parse(get(f"{BASE}{ts}.export.CSV.zip", timeout=30))
    except Exception:
        return ts, []  # eksik dosyalar olabiliyor; bos kaydet, tekrar deneme


def events():
    last = get(BASE + "lastupdate.txt", timeout=15).decode().split()
    url = next(x for x in last if x.endswith(".export.CSV.zip"))
    latest = datetime.strptime(url.rsplit("/", 1)[1][:14], "%Y%m%d%H%M%S")
    wanted = [_ts(latest - timedelta(minutes=15 * i)) for i in range(WINDOW_H * 4)]
    with _lock:
        missing = [t for t in wanted if t not in _files][:MAX_NEW_PER_CALL]
    with ThreadPoolExecutor(6) as pool:
        for ts, rows in pool.map(_download, missing):
            with _lock:
                _files[ts] = rows
    with _lock:
        for t in list(_files):
            if t not in wanted:
                del _files[t]
        all_rows = [r for t in wanted if t in _files for r in _files[t]]

    # ayni yer + ayni olay turu -> tek kayit (kaynaklar birlestirilir)
    agg = {}
    for base, lat, lon, place, cc, a1, a2, nsrc, nment, added, src, gtype, is_root in all_rows:
        key = (base, round(lat, 2), round(lon, 2))
        a = agg.get(key)
        if not a:
            a = agg[key] = {"base": base, "lat": lat, "lon": lon, "place": place, "a1": set(), "a2": set(),
                            "src": 0, "ment": 0, "urls": [], "t": added, "gtype": gtype, "root": False}
        a["src"] += nsrc
        a["ment"] += nment
        a["root"] = a["root"] or is_root
        if added > a["t"]:
            a["t"] = added
        if a1:
            a["a1"].add(a1)
        if a2:
            a["a2"].add(a2)
        if src and src not in a["urls"] and len(a["urls"]) < 6:
            a["urls"].append(src)

    out = []
    for a in agg.values():
        title, cat, sev = CODES.get(a["base"]) or CODES[a["base"][:2] + "0"]
        if a["src"] < MIN_SOURCES[cat] or not a["root"]:
            continue
        sev = min(98, sev + int(min(15, math.log2(1 + a["src"]) * 3.5)))
        parts = [p.strip() for p in a["place"].split(",")]
        short = ", ".join(dict.fromkeys(p for p in (parts[0], parts[-1]) if p))
        actors = " → ".join(x for x in (", ".join(sorted(a["a1"])[:2]), ", ".join(sorted(a["a2"])[:2])) if x)
        t = datetime.strptime(a["t"], "%Y%m%d%H%M%S").replace(tzinfo=timezone.utc)
        dom = urlparse(a["urls"][0]).netloc.replace("www.", "") if a["urls"] else "gdelt"
        out.append(ev(
            cat=cat, title=f"{title} · {short}", lat=a["lat"], lon=a["lon"], t=int(t.timestamp() * 1000),
            sev=sev, src=f"GDELT · {dom}", url=a["urls"][0] if a["urls"] else None, urls=a["urls"],
            place=a["place"], lang="tr", prec=GEO_PREC[a["gtype"]],
            info=" · ".join(x for x in [f"Taraflar: {actors}" if actors else "", f"{a['src']} kaynak, {a['ment']} anma",
                                         f"konum hassasiyeti: {GEO_PREC[a['gtype']]}"] if x),
        ))
    out.sort(key=lambda e: (e["sev"], e["t"]), reverse=True)
    return out[:MAX_EVENTS]
