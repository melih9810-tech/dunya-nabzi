"""
Metinden konum çıkarma (geocoding).
Öncelik:  1) metinde geçen şehir (24 bin şehirlik dünya veritabanı + Türkçe adlar)
          2) metinde geçen ülke
          3) haberin ait olduğu ülke (ipucu)
Sonuç: (yer_adı, enlem, boylam, hassasiyet, ülke_kodu)   hassasiyet: "şehir" | "ülke"
Rastgele kaydırma YOK: aynı yerdeki olaylar aynı noktada toplanır (arayüz bunları kümeler).
"""
import json
import os
import re
import unicodedata

from yerler import PLACES

ROOT = os.path.dirname(os.path.abspath(__file__))


def fold(s):
    s = s.replace("İ", "I").replace("ı", "i")
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn").lower()


# ---------------------------------------------------------------- şehirler
CITIES = {}       # folded ad -> (nüfus, enlem, boylam, ülke, gösterim adı, özellik kodu)
CAPITAL = {}      # ülke kodu -> (ad, enlem, boylam)
with open(os.path.join(ROOT, "veri", "sehirler.tsv"), encoding="utf-8") as f:
    for line in f:
        name, cc, lat, lon, pop, fc = line.rstrip("\n").split("\t")
        k, pop = fold(name), int(pop)
        if k not in CITIES or pop > CITIES[k][0]:
            CITIES[k] = (pop, float(lat), float(lon), cc, name, fc)
        if fc == "PPLC" and (cc not in CAPITAL):
            CAPITAL[cc] = (name, float(lat), float(lon))
with open(os.path.join(ROOT, "veri", "belirsiz_isimler.txt"), encoding="utf-8") as f:
    AMBIG = {l.strip() for l in f if l.strip()}

# Büyük harfle başlayan ama yer olmayan sık kelimeler (cümle başı, ay, gün, kişi adları vb.)
NOT_PLACE = {fold(w) for w in """
January February March April May June July August September October November December Monday Tuesday Wednesday
Thursday Friday Saturday Sunday The A An In On At By For From With After Before Over Under Why How What Who When
Where Will Would Could Should Can Is Are Was Were Has Have Had Says Said New Old Big Live Watch Video Opinion Analysis
Breaking Update Updates Exclusive Report Reports President Minister Prime King Queen Prince Pope General Police Army
Court Supreme Senate Congress Parliament Government Trump Biden Harris Putin Zelensky Netanyahu Erdogan Erdoğan Xi
Modi Macron Starmer Merz Musk Jordan Victoria Florence Charlotte Austin Lincoln Jackson Hamilton Wellington Washington
Salem Kent Mercedes Sofia Regina Diana Elizabeth Marion Bern Nancy Ruth Eva Maria Mary Pablo Santiago San Santa St
Saint Mount North South East West Central United States Kingdom Union European Africa Asia America Europe Latin
Bu Ve İle Için Ama Son Yeni Büyük Türk Ordu Batman Mart Mayıs Ocak Şubat Nisan Haziran Temmuz Ağustos Eylül Ekim Kasım Aralık
""".split()}

WORD = re.compile(r"[^\W\d_][\w\-]*", re.UNICODE)

# ---------------------------------------------------------------- elle hazırlanmış yerler (Türkçe adlar, demonimler)
CITY_PL = [(n, lat, lon, pats) for n, city, lat, lon, pats in PLACES if city]
COUNTRY_PL = [(n, lat, lon, pats) for n, city, lat, lon, pats in PLACES if not city]

# ülke kodu -> Türkçe ad / koordinat (ipucu için)
with open(os.path.join(ROOT, "web", "countries.geojson"), encoding="utf-8") as f:
    _gj = json.load(f)
_ISO_FIX = {"France": "FR", "Norway": "NO", "Kosovo": "XK"}
COUNTRIES = []    # (iso2, İngilizce ad)
for ft in _gj["features"]:
    p = ft["properties"]
    iso = p["ISO_A2"] if p.get("ISO_A2") not in (None, "-99") else _ISO_FIX.get(p["ADMIN"])
    if iso and len(iso) == 2:
        COUNTRIES.append((iso, p["ADMIN"]))
COUNTRY_NAME = dict(COUNTRIES)


def _city_candidates(text, hint_cc):
    words = [(m.group(0), m.start()) for m in WORD.finditer(text.replace("’", "'").replace("'", " "))]
    out = []
    for i in range(len(words)):
        if not words[i][0][:1].isupper():
            continue
        for n in (3, 2, 1):
            if i + n > len(words):
                continue
            span = words[i:i + n]
            if not all(w[0][:1].isupper() for w in span):
                continue
            k = fold(" ".join(w[0] for w in span))
            c = CITIES.get(k)
            if not c:
                continue
            pop, lat, lon, cc, name, fc = c
            if n == 1 and k in NOT_PLACE:
                continue
            if k in AMBIG and pop < 1_000_000:
                continue
            min_pop = 15000 if cc == hint_cc else (50000 if n > 1 else 150000)
            if pop < min_pop and fc != "PPLC":
                continue
            out.append((span[0][1], -(cc == hint_cc), -pop, name, lat, lon, cc))
            break
    return out


def locate(text, hint_cc=None):
    if not text:
        return None
    cands = _city_candidates(text, hint_cc)
    if cands:
        cands.sort()
        _, _, _, name, lat, lon, cc = cands[0]
        return name, lat, lon, "şehir", cc
    best = None
    for n, lat, lon, pats in CITY_PL:
        pos = min((m.start() for p in pats for m in [p.search(text)] if m), default=None)
        if pos is not None and (best is None or pos < best[0]):
            best = (pos, n, lat, lon)
    if best:
        return best[1], best[2], best[3], "şehir", None
    for n, lat, lon, pats in COUNTRY_PL:
        pos = min((m.start() for p in pats for m in [p.search(text)] if m), default=None)
        if pos is not None and (best is None or pos < best[0]):
            best = (pos, n, lat, lon)
    if best:
        return best[1], best[2], best[3], "ülke", None
    if hint_cc and hint_cc in CAPITAL:
        name, lat, lon = CAPITAL[hint_cc]
        return COUNTRY_NAME.get(hint_cc, name), lat, lon, "ülke", hint_cc
    return None


# ---------------------------------------------------------------- nokta → ülke (sunucu tarafı: arşiv, hava sahası analizi)
_POLYS = []   # (iso, bbox, [halkalar])
for ft in _gj["features"]:
    p = ft["properties"]
    iso = p["ISO_A2"] if p.get("ISO_A2") not in (None, "-99") else _ISO_FIX.get(p["ADMIN"], p.get("ADM0_A3"))
    g = ft["geometry"]
    polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
    for poly in polys:
        xs = [c[0] for c in poly[0]]
        ys = [c[1] for c in poly[0]]
        _POLYS.append((iso, (min(xs), min(ys), max(xs), max(ys)), poly))


def _in_ring(x, y, r):
    c = False
    j = len(r) - 1
    for i in range(len(r)):
        xi, yi = r[i][0], r[i][1]
        xj, yj = r[j][0], r[j][1]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            c = not c
        j = i
    return c


_cc_cache = {}


def country_of(lat, lon):
    """Noktanın içinde olduğu ülkenin ISO2 kodu; denizde ise None."""
    k = (round(lat, 2), round(lon, 2))
    if k in _cc_cache:
        return _cc_cache[k]
    res = None
    for iso, (x0, y0, x1, y1), poly in _POLYS:
        if x0 <= lon <= x1 and y0 <= lat <= y1 and _in_ring(lon, lat, poly[0]) and not any(_in_ring(lon, lat, h) for h in poly[1:]):
            res = iso
            break
    if len(_cc_cache) > 200000:
        _cc_cache.clear()
    _cc_cache[k] = res
    return res


def near_land(lat, lon, deg=0.25):
    """Nokta karada mı ya da kıyıya ~25 km'den yakın mı?"""
    return any(country_of(lat + dy, lon + dx) for dx, dy in ((0, 0), (deg, 0), (-deg, 0), (0, deg), (0, -deg)))
