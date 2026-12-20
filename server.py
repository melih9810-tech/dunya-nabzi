#!/usr/bin/env python3
"""
DUNYA NABZI · OSINT  -  yerel sunucu
Calistir:  python server.py      (ya da Windows'ta baslat.bat'a cift tikla)
Tarayici:  http://localhost:8765

Her veri kaynagi kendi zamanlayicisiyla arka planda guncellenir; HTTP istekleri asla beklemez.
Sadece Python standart kutuphanesi kullanir.
"""
import gzip
import json
import mimetypes
import os
import sys
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

import arsiv
import ceviri
import ek_kaynaklar as E
import gdelt
import kaynaklar as K
import medya
from brifing import Brief
from ais import Vessels
from haberler import HUB
from tracker import Tracker

ROOT = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(ROOT, "web")
SETTINGS_PATH = os.path.join(ROOT, "ayarlar.json")
DEFAULT_SETTINGS = {
    "_aciklama": "OpenSky: opensky-network.org > Account > API Client (bos = anonim). Gemiler: aisstream.io > API Keys (ucretsiz). Yapay zeka ozeti: console.anthropic.com (istege bagli). Internet kesintisi: Cloudflare Radar token (istege bagli, yoksa IODA). lan_erisimi: true ise ayni agdaki telefondan http://BILGISAYAR-IP:8765",
    "opensky_client_id": "",
    "opensky_client_secret": "",
    "aisstream_api_key": "",
    "anthropic_api_key": "",
    "anthropic_model": "claude-haiku-5-5",
    "cloudflare_radar_token": "",
    "telegram_kanallari": ["ClashReport", "Middle_East_Spectator", "DeepStateUA", "rybar", "intelslava", "QudsNen", "AJENews_Official", "warmonitors"],
    "lan_erisimi": False,
    "port": 8765,
}

# kaynak adi -> (fonksiyon, yenileme suresi sn)
SOURCES = {
    "USGS": (K.usgs, 60),
    "Kandilli": (K.kandilli, 60),
    "AFAD": (E.afad, 60),
    "GDACS": (K.gdacs, 600),
    "NASA EONET": (K.eonet, 900),
    "GDELT": (gdelt.events, 300),
    "Haberler": (HUB.events, 30),
    "İnternet kesintileri": (lambda: E.outages(SETTINGS.get("cloudflare_radar_token")), 900),
    "Anomaliler": (lambda: TRACKER.anoms + SHIPS.anoms, 30),
}

try:
    sys.stdout.reconfigure(errors="replace")
except Exception:
    pass


def log(*a):
    print(time.strftime("[%H:%M:%S]"), *a, flush=True)


def load_settings():
    try:
        with open(SETTINGS_PATH, encoding="utf-8") as f:
            return {**DEFAULT_SETTINGS, **json.load(f)}
    except FileNotFoundError:
        with open(SETTINGS_PATH, "w", encoding="utf-8") as f:
            json.dump(DEFAULT_SETTINGS, f, ensure_ascii=False, indent=2)
    except Exception as e:
        log("ayarlar.json okunamadi:", e)
    return dict(DEFAULT_SETTINGS)


SETTINGS = load_settings()
TRACKER = Tracker(SETTINGS)
SHIPS = Vessels(SETTINGS.get('aisstream_api_key'))
HUB.configure(SETTINGS)


_last_log = {}


def every_log(name, sec=300):
    if time.time() - _last_log.get(name, 0) > sec:
        _last_log[name] = time.time()
        return True
    return False


def jdump(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


# ================================================================ olaylar
QUAKE_PRI = {"AFAD": 0, "Kandilli": 1, "USGS": 2}


def fuse_quakes(evs):
    """USGS / AFAD / Kandilli aynı depremi bildiriyorsa tek kayıtta birleştir: kurumların büyüklükleri ayrı ayrı gösterilir."""
    quakes = sorted([e for e in evs if e["cat"] == "deprem" and e["src"] in QUAKE_PRI], key=lambda e: QUAKE_PRI[e["src"]])
    out = [e for e in evs if not (e["cat"] == "deprem" and e["src"] in QUAKE_PRI)]
    groups = []
    for q in quakes:
        for g in groups:
            h = g[0]
            if abs(q["t"] - h["t"]) < 120_000 and K.haversine_km(q["lat"], q["lon"], h["lat"], h["lon"]) < 80:
                g.append(q)
                break
        else:
            groups.append([q])
    for g in groups:
        lead = dict(g[0])
        if len(g) > 1:
            ag = {}
            for q in g:
                ag.setdefault(q["src"], q)
            lead["agencies"] = [{"s": q["src"], "m": q.get("mag"), "u": q.get("url")} for q in ag.values()]
            lead["verify"] = "doğrulanmış" if len(ag) >= 3 else "kısmen doğrulanmış" if len(ag) == 2 else "tek kaynak"
            lead["info"] = (lead.get("info") or "") + " · " + " / ".join(f"{q['src']} M{q.get('mag', 0):.1f}" for q in ag.values())
        out.append(lead)
    return out


class EventStore:
    def __init__(self):
        self.lock = threading.Lock()
        self.data = {n: [] for n in SOURCES}
        self.status = {n: {"ok": None, "every": every} for n, (_, every) in SOURCES.items()}
        self.v = 1
        self._cache = (None, None)

    def bump(self):
        with self.lock:
            self.v += 1

    def worker(self, name, fn, every):
        while True:
            t0 = time.time()
            try:
                items = fn()
                with self.lock:
                    prev = self.data[name]
                    changed = not self.status[name].get("ok") or (items is not prev and
                              [(e.get("id"), e.get("sev"), e.get("title")) for e in items] != [(e.get("id"), e.get("sev"), e.get("title")) for e in prev])
                    self.data[name] = items
                    self.status[name] = {**self.status[name], "ok": True, "n": len(items), "ms": int((time.time() - t0) * 1000),
                                         "last_ok": time.time(), "every": every, "err": ""}
                    if changed:
                        self.v += 1
                if name != "Haberler" or every_log(name):
                    log(f"{name}: {len(items)} olay ({int((time.time() - t0) * 1000)} ms)")
                wait = every
            except Exception as e:
                with self.lock:
                    prev = self.status.get(name, {})
                    self.status[name] = {**prev, "ok": False, "err": f"{e.__class__.__name__}: {e}"[:200], "every": every}
                    self.v += 1
                log(f"{name} HATA:", e)
                wait = min(every, 90)
            time.sleep(max(5, wait - (time.time() - t0)))

    def localized(self):
        return [self.localize(e) for e in self.all_raw()] + TRACKER.emerg

    def media_loop(self):
        """Haber görsellerini arka planda önceden bul (Google News çözümü + og:image) → kart açılınca anında gelir."""
        time.sleep(40)
        tried = set()
        while True:
            try:
                evs = [e for e in self.all_raw() if e.get("url") and not e.get("img") and (e.get("nsrc") or e.get("tg") or "GDELT" in str(e.get("src")))]
                evs.sort(key=lambda e: (-(e.get("sev") or 0) // 20, -(e.get("t") or 0)))
                n = 0
                for e in evs:
                    if e["url"] in tried:
                        continue
                    tried.add(e["url"])
                    medya.meta(e["url"])
                    n += 1
                    time.sleep(1.5)
                    if n >= 20:
                        break
                if len(tried) > 20000:
                    tried.clear()
            except Exception as ex:
                log("görsel ön-yükleme:", ex)
            time.sleep(20)

    def archive_loop(self):
        time.sleep(60)
        n = 0
        while True:
            try:
                arsiv.store(self.localized())
                n += 1
                if n % 360 == 1:
                    arsiv.cleanup()
            except Exception as e:
                log("arşiv hatası:", e)
            time.sleep(120)

    @staticmethod
    def is_tr(e):
        return e.get("lang") == "tr" or e["src"] in K.TR_SOURCES

    def all_raw(self):
        with self.lock:
            evs = [e for n in SOURCES for e in self.data[n]]
        return fuse_quakes(evs)

    def translate_targets(self):
        """Ekranda görünen olaylar önce: önemli + yeni başlıklar, sonra özetler ve diğer kaynak başlıkları."""
        evs = [e for e in self.all_raw() if not self.is_tr(e)]
        now = time.time() * 1000
        evs.sort(key=lambda e: -((e.get("sev") or 0) + (40 if now - e["t"] < 6 * 3600e3 else 0) + (20 if e.get("nsrc") else 0)))
        titles, infos = [], []
        for e in evs:
            titles.append(e.get("tkey") or e["title"])
            for x in (e.get("srcs") or [])[1:3]:
                infos.append(x.get("t"))
            if e["cat"] in ("haber", "catisma") and e.get("info"):
                infos.append(e["info"])
        return titles + infos

    def localize(self, e):
        x = dict(e)
        x.pop("tkey", None)
        x.pop("tprefix", None)
        if self.is_tr(e):
            return x
        t = ceviri.tr(e.get("tkey") or e["title"])
        if t:
            x["orig"], x["title"] = e["title"], (e.get("tprefix") or "") + t
        if e.get("info") and e["cat"] in ("haber", "catisma"):
            ti = ceviri.tr(e["info"])
            if ti:
                x["info_orig"], x["info"] = e["info"], ti
        return x

    def version(self):
        return f"{self.v}.{len(TRACKER.emerg)}.{ceviri.state['done']}"

    def body(self):
        ver = self.version()
        if self._cache[0] == ver:
            return self._cache[1]
        busy, pending = ceviri.busy()
        hs = HUB.summary()
        events = [self.localize(e) for e in self.all_raw()] + TRACKER.emerg
        with self.lock:
            status = {k: dict(v) for k, v in self.status.items()}
        st = ceviri.state
        status["NASA FIRMS"] = FIRES.st
        status["RainViewer"] = RADAR.st
        status["Çeviri"] = {"ok": st["errors"] == 0 or st["done"] > 0, "n": sum(1 for e in events if "orig" in e),
                            "busy": busy, "pending": pending, "via": st["endpoint"], "err": st["last_err"]}
        if "Haberler" in status:
            status["Haberler"]["via"] = f"{hs['countries']}/{hs['of']} ülke tarandı"
            if hs["last_err"] and hs["gnews_ok"] == 0:
                status["Haberler"]["err"] = hs["last_err"]
        b = jdump({"v": ver, "events": events, "status": status, "translating": busy, "now": int(time.time() * 1000)})
        self._cache = (ver, b)
        return b

    def start(self):
        HUB.start()
        ceviri.start(lambda: self.translate_targets()[:3000] + HUB.translate_targets()[:1500], lambda: None)
        threading.Thread(target=self.archive_loop, daemon=True).start()
        threading.Thread(target=self.media_loop, daemon=True).start()
        for name, (fn, every) in SOURCES.items():
            threading.Thread(target=self.worker, args=(name, fn, every), daemon=True).start()


STORE = EventStore()


class Cached:
    """Arka planda belirli aralıkla yenilenen tek değer (yangın noktaları, radar)."""
    def __init__(self, name, fn, every):
        self.name, self.fn, self.every = name, fn, every
        self.body, self.st = jdump({"ok": False, "err": "yükleniyor"}), {"ok": None, "every": every}

    def loop(self):
        while True:
            t0 = time.time()
            try:
                d = self.fn()
                self.body = jdump({"ok": True, "t": int(time.time() * 1000), "data": d})
                self.st = {"ok": True, "n": len(d) if isinstance(d, list) else len(d.get("frames", [])), "last_ok": time.time(), "every": self.every}
                wait = self.every
            except Exception as e:
                self.st = {**self.st, "ok": False, "err": f"{e.__class__.__name__}: {e}"[:200]}
                wait = min(self.every, 180)
            time.sleep(max(10, wait - (time.time() - t0)))

    def start(self):
        threading.Thread(target=self.loop, daemon=True).start()


FIRES = Cached("NASA FIRMS", E.firms, 1800)
RADAR = Cached("RainViewer", E.radar, 300)


def brief_extra():
    out = [e.get("place") for e in STORE.data.get("İnternet kesintileri", [])]
    return {"jam": len(TRACKER.jamming()), "outages": [o for o in out if o]}


BRIEF = Brief(SETTINGS, STORE.localized, brief_extra)


# ================================================================ HTTP
class Sunucu(ThreadingHTTPServer):
    daemon_threads = True

    def handle_error(self, request, client_address):
        import sys
        if isinstance(sys.exc_info()[1], (ConnectionAbortedError, ConnectionResetError, BrokenPipeError)):
            return                              # tarayıcı bağlantıyı kapattı: konsolu kirletme
        super().handle_error(request, client_address)


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def _send(self, code, body, ctype, cache="no-store"):
        try:
            self._send_raw(code, body, ctype, cache)
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            self.close_connection = True       # tarayıcı isteği iptal etti (sayfa yenilendi vb.): sorun değil

    def _send_raw(self, code, body, ctype, cache):
        gz = len(body) > 1400 and "gzip" in (self.headers.get("Accept-Encoding") or "") and (
            ctype.startswith(("application/json", "text/", "application/geo")))
        if gz:
            body = gzip.compress(body, 5)
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        if gz:
            self.send_header("Content-Encoding", "gzip")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        u = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        J = "application/json; charset=utf-8"
        try:
            if u.path == "/api/events":
                if q.get("v") == STORE.version():
                    return self._send(200, b'{"same":true}', J)
                return self._send(200, STORE.body(), J)
            if u.path == "/api/flights":
                if "lat" in q:
                    TRACKER.set_view(float(q["lat"]), float(q["lon"]), float(q.get("alt", 1)))
                v, full, rows, rm = TRACKER.delta(int(q.get("since", 0)))
                st = dict(TRACKER.status)
                st.update({f"↳ {k}": s for k, s in TRACKER.provider_status().items()})
                return self._send(200, jdump({"v": v, "full": full, "ac": rows, "rm": rm, "status": st,
                                              "cov": TRACKER.coverage(), "now": int(time.time() * 1000)}), J)
            if u.path == "/api/fires":
                return self._send(200, FIRES.body, J)
            if u.path == "/api/radar":
                return self._send(200, RADAR.body, J)
            if u.path == "/api/jam":
                return self._send(200, jdump({"cells": TRACKER.jamming()}), J)
            if u.path == "/api/brief":
                return self._send(200, jdump(BRIEF.data), J)
            if u.path == "/api/sats":
                out, errs = {}, {}
                for g in q.get("g", "stations").split(","):
                    try:
                        out[g] = E.satellites(g)
                        if not out[g]:
                            errs[g] = "liste boş geldi"
                    except Exception as ex:
                        errs[g] = str(ex)[:120]
                return self._send(200, jdump({"groups": out, "errors": errs, "names": E.SAT_GROUPS}), J, "max-age=3600")
            if u.path == "/api/meta":
                return self._send(200, jdump(medya.meta(q["u"])), J)
            if u.path == "/api/social":
                return self._send(200, jdump({"posts": medya.social(q["q"])}), J)
            if u.path == "/api/milheat":
                return self._send(200, jdump(arsiv.mil_heat(int(q.get("days", 30)))), J)
            if u.path == "/api/img":
                return self._proxy_img(q["u"])
            if u.path == "/api/history":
                return self._send(200, jdump({"events": arsiv.history(int(q["from"]), int(q["to"]))}), J)
            if u.path == "/api/trend":
                return self._send(200, jdump({"days": arsiv.trend(q["cc"].upper()), "arsiv": arsiv.stats()}), J)
            if u.path == "/api/layer":
                k = q.get("kind")
                if k == "nuclear":
                    return self._send(200, jdump({"data": E.nuclear()}), J, "max-age=86400")
                if k == "cables":
                    return self._send(200, jdump({"data": E.cables()}), J, "max-age=86400")
                return self._send(200, jdump({"data": E.osm(k, *(float(q[x]) for x in ("s", "w", "n", "e")))}), J)
            if u.path == "/api/ships":
                v, full, rows, rm = SHIPS.delta(int(q.get("since", 0)))
                return self._send(200, jdump({"v": v, "full": full, "s": rows, "rm": rm, "status": SHIPS.info()}), J)
            if u.path == "/api/track":
                return self._send(200, jdump({"pts": TRACKER.track(q.get("hex", ""))}), J)
        except (BrokenPipeError, ConnectionResetError):
            return
        except Exception as e:
            return self._send(500, jdump({"error": str(e)}), J)
        path = "index.html" if u.path in ("", "/") else u.path.lstrip("/")
        full = os.path.normpath(os.path.join(WEB, path))
        if not full.startswith(WEB) or not os.path.isfile(full):
            return self._send(404, b"404", "text/plain")
        ctype = mimetypes.guess_type(full)[0] or "application/octet-stream"
        if full.endswith((".js", ".mjs")):
            ctype = "text/javascript"
        if full.endswith(".webmanifest"):
            ctype = "application/manifest+json"
        if full.endswith(".geojson"):
            ctype = "application/geo+json"
        if ctype.startswith("text/"):
            ctype += "; charset=utf-8"
        cache = "max-age=604800" if ("img" + os.sep) in full or "vendor" in full or full.endswith(".geojson") else "no-cache"
        with open(full, "rb") as f:
            try:
                self._send(200, f.read(), ctype, cache)
            except (BrokenPipeError, ConnectionResetError):
                pass

    def _proxy_img(self, url):
        """Bazı haber siteleri görselleri başka siteye vermiyor (hotlink); sunucu üzerinden getir."""
        data, ct, last = None, "", None
        host = urlparse(url).hostname or ""
        for hdr in ({**medya.UA, "Referer": f"https://{host}/", "Accept": "image/avif,image/webp,image/*,*/*;q=0.8"},
                    {**medya.UA, "Accept": "image/*,*/*;q=0.8"}):
            try:
                with medya.open_url(url, hdr, timeout=8) as r:
                    ct = (r.headers.get("Content-Type") or "").split(";")[0].strip()
                    data = r.read(8_000_000)
                break
            except Exception as e:
                last = e
        if data is None:
            return self._send(502, str(last)[:100].encode(), "text/plain")
        if not ct.startswith("image/"):          # bazı CDN'ler tür bildirmiyor: ilk baytlardan anla
            sig = {b"\xff\xd8": "image/jpeg", b"\x89P": "image/png", b"GI": "image/gif", b"RI": "image/webp"}
            ct = sig.get(data[:2]) or ("image/avif" if b"ftypavif" in data[:32] else "")
            if not ct:
                return self._send(415, b"", "text/plain")
        return self._send(200, data, ct, "max-age=86400")

    def do_POST(self):
        u = urlparse(self.path)
        try:
            n = int(self.headers.get("Content-Length") or 0)
            body = json.loads(self.rfile.read(min(n, 200_000)) or b"{}")
            if u.path == "/api/translate":
                texts = [t for t in body.get("texts", []) if isinstance(t, str)][:40]
                todo = [t for t in texts if ceviri.needs(t)]
                for ch in ceviri._chunks(todo):
                    try:
                        for o, t in zip(ch, ceviri._translate(ch)):
                            if t:
                                ceviri.CACHE[o] = t
                    except Exception as ex:
                        log("çeviri isteği:", ex)
                return self._send(200, jdump({"tr": [ceviri.tr(t) or t for t in texts]}), "application/json; charset=utf-8")
        except Exception as e:
            return self._send(500, jdump({"error": str(e)[:200]}), "application/json")
        return self._send(404, b"404", "text/plain")

    def log_message(self, *a):
        pass


def main():
    port = int(os.environ.get("PORT", SETTINGS.get("port") or 8765))
    url = f"http://localhost:{port}"
    host = "0.0.0.0" if SETTINGS.get("lan_erisimi") else "127.0.0.1"
    srv = Sunucu((host, port), Handler)
    srv.daemon_threads = True
    print("=" * 60)
    print("  DUNYA NABZI · OSINT   ->  ", url)
    print("  OpenSky:", "hesap ile" if SETTINGS.get("opensky_client_id") else "anonim (ayarlar.json ile hesap ekleyebilirsin)")
    if host == "0.0.0.0":
        import socket
        try:
            s_ = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s_.connect(("8.8.8.8", 80)); ip = s_.getsockname()[0]; s_.close()
            print(f"  Ayni agdaki telefondan: http://{ip}:{port}")
        except Exception:
            pass
    print("  Gemiler:", "aisstream.io bagli" if SETTINGS.get("aisstream_api_key") else "kapali (ayarlar.json > aisstream_api_key, ucretsiz)")
    print("  Kapatmak icin bu pencereyi kapat ya da Ctrl+C")
    print("=" * 60)
    STORE.start()
    TRACKER.start()
    SHIPS.start()
    FIRES.start()
    RADAR.start()
    BRIEF.start()
    if "--no-browser" not in sys.argv:
        threading.Timer(1.0, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nKapatildi.")


if __name__ == "__main__":
    main()
