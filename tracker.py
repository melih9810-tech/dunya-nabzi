"""
Uçak takipçisi: tüm uçakların güncel durumunu sunucuda tutar, tarayıcıya sadece değişenleri (delta) gönderir.

Veri akışı:
  • Bölge tarayıcıları  – her ADS-B ağı için ayrı iş parçacığı. Kullanıcının baktığı bölge ~780 km'lik
                           döşemelere bölünür; merkez ~4 sn'de, kenarlar ~15 sn'de bir yenilenir.
  • Askerî / acil       – 60 sn'de bir dünya genelinde askerî uçaklar ve 7500/7600/7700.
  • OpenSky             – dünya geneli taban görüntü (anonim 15 dk, hesapla ~100 sn).
"""
import math
import threading
import time
import urllib.error
from collections import deque

import konum
import kaynaklar as K
from kaynaklar import ev

STALE_S = 25 * 60          # bu süre sinyal gelmeyen uçak silinir (anonim OpenSky 15 dk aralıklı)
STEP = 7.0                 # döşeme aralığı (derece enlem, ~780 km)
RADIUS_NM = 250            # döşeme yarıçapı (ADS-B API'lerinin üst sınırı, ~463 km)
VIEW_TIMEOUT = 90          # tarayıcı bu kadar süre sormazsa tarama durur


def hav(a, b, c, d):
    return K.haversine_km(a, b, c, d)


class Tracker:
    def __init__(self, settings):
        self.settings = settings
        self.lock = threading.Lock()
        self.ac, self.rv, self.hist = {}, {}, {}
        self.removed = deque(maxlen=200000)
        self.v = 0
        self.min_v = 0
        self.view = None            # (lat, lon, alt, ts)
        self.tiles_last = {}        # (sağlayıcı, lat, lon) -> son başarılı tarama  (her ağ kendi alıcılarıyla ayrıca tarar)
        self.jam = {}               # (enlem°, boylam°) -> {hex: (zaman, kötü_mü)}   GPS karıştırma ızgarası
        self.anoms = []             # uçuş anomalisi olayları
        self._anom_seen = {}
        self._cc_counts = None
        self.inflight = set()
        self.status = {}
        self.emerg = []
        self.prov = {p["name"]: {"cfg": p, "backoff": 0, "ok": 0, "err": 0, "last_err": "", "last_ok": 0, "strikes": 0} for p in K.READSB}

    # ------------------------------------------------------------ durum
    def upsert(self, rows):
        now_ms = time.time() * 1000
        with self.lock:
            for r in rows:
                h = r[0]
                if not h:
                    continue
                o = self.ac.get(h)
                if o is not None:
                    if r[14] <= o[14]:
                        continue
                    for i in (2, 10, 11, 12):        # ülke, tip, tescil, açıklama: eksikse eskisini koru
                        if not r[i]:
                            r[i] = o[i]
                    if r[9] == 0 and o[9] == 1:       # askerî işareti kalıcı
                        r[9], r[13] = 1, o[13]
                if r[14] > now_ms + 60000:
                    r[14] = int(now_ms)
                if len(r) > 16 and r[16] is not None and r[16] >= 0 and r[5] > 1500:
                    cell = (int(r[3] // 1), int(r[4] // 1))
                    self.jam.setdefault(cell, {})[h] = (now_ms, r[16] < 7)
                self.v += 1
                self.ac[h], self.rv[h] = r, self.v
                hq = self.hist.get(h)
                if hq is None:
                    hq = self.hist[h] = deque(maxlen=120)
                if not hq or (r[14] - hq[-1][3] > 15000 and hav(hq[-1][0], hq[-1][1], r[3], r[4]) > 0.8):
                    hq.append((r[3], r[4], r[5], r[14]))

    def prune(self):
        cut = (time.time() - STALE_S) * 1000
        with self.lock:
            for h in [h for h, r in self.ac.items() if r[14] < cut]:
                self.v += 1
                self.removed.append((self.v, h))
                del self.ac[h], self.rv[h]
                self.hist.pop(h, None)
            if self.removed:
                self.min_v = self.removed[0][0] - 1 if len(self.removed) == self.removed.maxlen else 0

    def delta(self, since):
        with self.lock:
            full = since <= 0 or since < self.min_v or since > self.v
            if full:
                rows, rm = list(self.ac.values()), []
            else:
                rows = [self.ac[h] for h, v in self.rv.items() if v > since]
                rm = [h for v, h in self.removed if v > since]
            return self.v, full, rows, rm

    def track(self, h):
        with self.lock:
            return list(self.hist.get(h, []))

    def set_view(self, lat, lon, alt):
        self.view = (lat, lon, alt, time.time())

    # ------------------------------------------------------------ döşemeler
    def tiles(self):
        v = self.view
        if not v or time.time() - v[3] > VIEW_TIMEOUT:
            return []
        lat, lon, alt, _ = v
        horizon = 6371 * math.acos(1 / (1 + max(alt, .02)))
        vis = min(2400, horizon * .75)
        out = []
        lat0 = round(lat / STEP) * STEP
        for i in range(-5, 6):
            la = lat0 + i * STEP
            if abs(la) > 84:
                continue
            dlon = STEP / max(.18, math.cos(math.radians(la)))
            lo0 = round(lon / dlon) * dlon
            for j in range(-9, 10):
                lo = ((lo0 + j * dlon + 180) % 360) - 180
                d = hav(lat, lon, la, lo)
                if d <= vis + 420:
                    out.append((round(la, 3), round(lo, 3), d))
        out.sort(key=lambda t: t[2])
        return out[:48]

    def pick_tile(self, prov):
        now = time.time()
        best, score = None, 0
        with self.lock:
            for la, lo, d in self.tiles():
                k = (prov, la, lo)
                if any((q, la, lo) in self.inflight for q in self.prov):
                    continue
                interval = 8 + d / 90
                last = max(self.tiles_last.get((q, la, lo), 0) for q in self.prov)
                s = (now - last) / interval
                if s > 1 and s > score:
                    best, score = k, s
            if best:
                self.inflight.add(best)
        return best

    def coverage(self):
        now = time.time()
        with self.lock:
            ts = self.tiles()
            ages = [now - max((self.tiles_last.get((p, la, lo), 0) for p in self.prov), default=0) for la, lo, _ in ts]
            ages = [a for a in ages if a < now - 1]
        fresh = [a for a in ages if a < 30]
        return {"tiles": len(ts), "fresh": len(fresh), "avg_age": round(sum(fresh) / len(fresh), 1) if fresh else None}

    # ------------------------------------------------------------ iş parçacıkları
    def _err(self, p, e):
        """Ücretsiz ağlara saygılı bekleme: 429'da artan süre, 403'te (geçici engel) uzun mola."""
        p["err"] += 1
        p["last_err"] = f"{e.__class__.__name__}: {e}"[:160]
        code = getattr(e, "code", None)
        p["strikes"] = p.get("strikes", 0) + 1
        if code == 403:
            wait = 30 * 60
        elif code == 429:
            ra = 0
            try:
                ra = int(e.headers.get("Retry-After") or 0)
            except Exception:
                pass
            wait = max(ra, min(15 * 60, 60 * 2 ** min(p["strikes"] - 1, 4)))
        else:
            wait = min(5 * 60, 10 * p["strikes"])
        p["backoff"] = time.time() + wait

    def sweeper(self, name):
        p = self.prov[name]
        while True:
            if time.time() < p["backoff"]:
                time.sleep(1)
                continue
            tile = self.pick_tile(name)
            if not tile:
                time.sleep(.4)
                continue
            try:
                rows = K.readsb_rows(name, p["cfg"]["area"].format(lat=tile[1], lon=tile[2], r=RADIUS_NM))
                self.upsert(rows)
                with self.lock:
                    self.tiles_last[tile] = time.time()
                p["ok"] += 1
                p["last_ok"] = time.time()
                p["strikes"] = 0
            except Exception as e:
                self._err(p, e)
            finally:
                with self.lock:
                    self.inflight.discard(tile)

    def mil_loop(self):
        i = 0
        while True:
            t0 = time.time()
            names = list(self.prov)
            done = False
            for k in range(len(names)):
                name = names[(i + k) % len(names)]
                p = self.prov[name]
                if time.time() < p["backoff"]:
                    continue
                try:
                    rows = K.readsb_rows(name, p["cfg"]["mil"], True)
                    sq = list(K.SQUAWK)[i % len(K.SQUAWK)]
                    try:
                        rows += K.readsb_rows(name, p["cfg"]["sqk"].format(sq))
                    except Exception:
                        pass
                    self.upsert(rows)
                    with self.lock:
                        em = list({r[0]: self.ac.get(r[0], r) for r in rows if r[9] == 2}.values())
                    self.emerg = K.emergency_events(em)
                    self.status["ADS-B askerî"] = {"ok": True, "n": len(rows), "via": name, "last_ok": time.time(), "every": 60}
                    done = True
                    break
                except Exception as e:
                    self._err(p, e)
            if not done:
                waits = [int(self.prov[n]["backoff"] - time.time()) for n in names]
                self.status["ADS-B askerî"] = {"ok": False, "every": 60,
                                              "err": "Ağlar şu an istek sınırında; en geç " + str(max(1, min(waits) // 60 + 1)) + " dk içinde tekrar denenecek"}
            i += 1
            time.sleep(max(10, 60 - (time.time() - t0)))

    def opensky_loop(self):
        cid = self.settings.get("opensky_client_id") or None
        sec = self.settings.get("opensky_client_secret") or None
        every = 100 if cid and sec else 900
        while True:
            t0 = time.time()
            try:
                rows = K.opensky_global(cid, sec)
                self.upsert(rows)
                self._airspace(rows)
                self.status["OpenSky"] = {"ok": True, "n": len(rows), "last_ok": time.time(), "every": every,
                                          "via": "hesap" if cid else "anonim"}
                wait = every
            except Exception as e:
                code = getattr(e, "code", None)
                msg = f"{e.__class__.__name__}: {e}"[:160]
                if code == 429:
                    msg = "Günlük anonim kota doldu (429). ayarlar.json'a ücretsiz OpenSky hesabı ekleyebilirsin."
                elif code == 401:
                    msg = "OpenSky hesap bilgileri hatalı (401). ayarlar.json'u kontrol et."
                self.status["OpenSky"] = {"ok": False, "err": msg, "every": every}
                wait = 900 if code == 429 else 120
            time.sleep(max(10, wait - (time.time() - t0)))

    def prune_loop(self):
        while True:
            time.sleep(30)
            self.prune()

    # ------------------------------------------------------------ GPS karıştırma (gpsjam.org yöntemi)
    def jamming(self):
        """Son 60 dk'da 1°x1° hücrede düşük konum doğruluğu (NIC<7) bildiren uçak oranı."""
        cut = (time.time() - 3600) * 1000
        out = []
        with self.lock:
            for cell, d in list(self.jam.items()):
                for h in [h for h, (t, _) in d.items() if t < cut]:
                    del d[h]
                if not d:
                    del self.jam[cell]
                    continue
                n = len(d)
                bad = sum(1 for _, b in d.values() if b)
                if n >= 4 and bad / n >= .1:
                    out.append([cell[0], cell[1], round(bad / n, 2), n])
        return out

    # ------------------------------------------------------------ uçuş anomalileri
    def _anom(self, key, **kw):
        if time.time() - self._anom_seen.get(key, 0) < 3600:
            return
        self._anom_seen[key] = time.time()
        self.anoms.append(ev(cat="ucak", src="Anomali", lang="tr", t=int(time.time() * 1000), **kw))
        self.anoms = self.anoms[-300:]

    def detect(self):
        now = time.time() * 1000
        with self.lock:
            items = [(h, list(q), self.ac.get(h)) for h, q in self.hist.items() if len(q) >= 6]
        for h, pts, r in items:
            if not r:
                continue
            pts = [p for p in pts if now - p[3] < 45 * 60e3]
            name = r[1] or r[11] or h.upper()
            # 1) daire çizme / bekleme (keşif uçağı, İHA, holding)
            if len(pts) >= 6:
                clat = sum(p[0] for p in pts) / len(pts)
                clon = sum(p[1] for p in pts) / len(pts)
                rad = max(hav(clat, clon, p[0], p[1]) for p in pts)
                turn, prev = 0.0, None
                for a, b in zip(pts, pts[1:]):
                    y = math.sin(math.radians(b[1] - a[1])) * math.cos(math.radians(b[0]))
                    x = math.cos(math.radians(a[0])) * math.sin(math.radians(b[0])) - math.sin(math.radians(a[0])) * math.cos(math.radians(b[0])) * math.cos(math.radians(b[1] - a[1]))
                    brg = math.degrees(math.atan2(y, x))
                    if prev is not None:
                        turn += abs((brg - prev + 540) % 360 - 180)
                    prev = brg
                if rad < 70 and turn > 600 and r[5] > 1000:
                    kind = "askerî uçak" if r[9] == 1 else "uçak"
                    self._anom(("orbit", h), title=f"{name} · {kind} daire çiziyor (~{int(rad)} km yarıçap)",
                               lat=clat, lon=clon, sev=65 if r[9] == 1 else 40, icao=h,
                               url=f"https://globe.adsbexchange.com/?icao={h}",
                               info=f"Son 45 dk'da {int(turn)}° dönüş · {r[10] or ''} {r[12] or ''} · keşif / İHA / bekleme paterni olabilir".strip())
            # 2) hızlı alçalma
            if len(r) > 17 and r[17] < -6000 and r[5] < 7000 and now - r[14] < 120e3:
                self._anom(("desc", h), title=f"{name} · hızlı alçalma ({int(r[17])} ft/dk)", lat=r[3], lon=r[4], sev=70, icao=h,
                           url=f"https://globe.adsbexchange.com/?icao={h}", info=f"İrtifa {int(r[5] * 3.281)} ft · olası acil iniş")

    def _airspace(self, rows):
        """Ardışık iki dünya görüntüsü arasında bir ülkenin hava trafiği %70+ düşerse uyar."""
        counts = {}
        for r in rows:
            cc = konum.country_of(r[3], r[4])
            if cc:
                counts[cc] = counts.get(cc, 0) + 1
        prev, self._cc_counts = self._cc_counts, counts
        if not prev:
            return
        for cc, n0 in prev.items():
            n1 = counts.get(cc, 0)
            if n0 >= 25 and n1 <= n0 * .3:
                cap = konum.CAPITAL.get(cc)
                if cap:
                    self._anom(("air", cc), title=f"{konum.COUNTRY_NAME.get(cc, cc)} hava sahası boşaldı ({n0} → {n1} uçak)",
                               lat=cap[1], lon=cap[2], sev=80, info="Dünya geneli iki ardışık uçak görüntüsü arasında ani düşüş: hava sahası kapanışı, NOTAM veya güvenlik olayı olabilir.")

    def mil_archive_loop(self):
        import arsiv
        while True:
            time.sleep(120)
            try:
                now = time.time() * 1000
                with self.lock:
                    rows = [r for r in self.ac.values() if r[9] == 1 and now - r[14] < 180e3]
                if rows:
                    arsiv.store_mil(rows)
            except Exception as e:
                print("askerî arşiv hatası:", e)

    def detect_loop(self):
        while True:
            time.sleep(60)
            try:
                self.detect()
            except Exception as e:
                print("anomali tespiti hatası:", e)

    def start(self):
        for name in self.prov:
            threading.Thread(target=self.sweeper, args=(name,), daemon=True).start()
        for fn in (self.mil_loop, self.opensky_loop, self.prune_loop, self.detect_loop, self.mil_archive_loop):
            threading.Thread(target=fn, daemon=True).start()

    def provider_status(self):
        out = {}
        now = time.time()
        for name, p in self.prov.items():
            ok = p["last_ok"] and now - p["last_ok"] < 60
            out[name] = {"ok": bool(ok) or (p["err"] == 0), "n": p["ok"], "err": p["last_err"],
                         "last_ok": p["last_ok"] or None, "backoff": max(0, round(p["backoff"] - now))}
        return out
