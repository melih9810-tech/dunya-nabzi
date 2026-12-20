"""
Canlı gemi takibi (AIS) – aisstream.io WebSocket akışı.
Ücretsiz API anahtarı: https://aisstream.io  (GitHub ile giriş → API Keys) → ayarlar.json "aisstream_api_key"
Bağımlılıksız: WebSocket istemcisi burada standart kütüphaneyle yazıldı.

Gemi satırı: [mmsi, ad, enlem, boylam, hız_knot, rota, pruva, tip_kodu, zaman_ms, seyir_durumu, varış, çağrı, boy_m, bayrak_mid]
"""
import base64
import json
import os
import socket
import ssl
import struct
import threading
import math
import time
from collections import deque

import konum
from kaynaklar import ev

HOST, PATH = "stream.aisstream.io", "/v0/stream"
STALE_S = 30 * 60


# ------------------------------------------------------------ minimal WebSocket istemcisi
class WS:
    def __init__(self, host, path):
        raw = socket.create_connection((host, 443), timeout=30)
        self.s = ssl.create_default_context().wrap_socket(raw, server_hostname=host)
        key = base64.b64encode(os.urandom(16)).decode()
        self.s.sendall((f"GET {path} HTTP/1.1\r\nHost: {host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                        f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\nUser-Agent: DunyaNabzi\r\n\r\n").encode())
        self.f = self.s.makefile("rb")
        status = self.f.readline()
        if b" 101 " not in status:
            raise ConnectionError("WebSocket el sıkışması başarısız: " + status.decode(errors="replace").strip())
        while self.f.readline() not in (b"\r\n", b""):
            pass
        self.s.settimeout(90)

    def _frame(self, op, payload):
        hdr = bytes([0x80 | op])
        n = len(payload)
        hdr += bytes([0x80 | n]) if n < 126 else bytes([0x80 | 126]) + struct.pack(">H", n) if n < 65536 else bytes([0x80 | 127]) + struct.pack(">Q", n)
        mask = os.urandom(4)
        self.s.sendall(hdr + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(payload)))

    def send(self, text):
        self._frame(1, text.encode())

    def recv(self):
        buf = b""
        while True:
            b1, b2 = self.f.read(2)
            op, n = b1 & 0x0F, b2 & 0x7F
            if n == 126:
                n = struct.unpack(">H", self.f.read(2))[0]
            elif n == 127:
                n = struct.unpack(">Q", self.f.read(8))[0]
            data = self.f.read(n)
            if op == 9:          # ping
                self._frame(10, data)
                continue
            if op == 8:
                raise ConnectionError("sunucu bağlantıyı kapattı")
            buf += data
            if b1 & 0x80:
                return buf

    def close(self):
        try:
            self.s.close()
        except Exception:
            pass


# ------------------------------------------------------------ gemi durumu
class Vessels:
    def __init__(self, key):
        self.key = (key or "").strip()
        self.lock = threading.Lock()
        self.ships, self.rv, self.static = {}, {}, {}
        self.removed = deque(maxlen=100000)
        self.v = 0
        self.min_v = 0
        self.msgs = 0
        self.seen = {}           # mmsi -> son bilinen satır (24 saat tutulur; "karanlığa giren" tespiti için)
        self.anoms = []
        self._anom_seen = {}
        self._sts_prev = set()
        self.status = {"ok": None, "err": "" if self.key else "API anahtarı yok – ayarlar.json'a aisstream_api_key ekle (ücretsiz: aisstream.io)"}

    def _upsert(self, m):
        md = m.get("MetaData") or {}
        mmsi = str(md.get("MMSI") or "")
        if not mmsi:
            return
        t = m.get("MessageType")
        body = (m.get("Message") or {}).get(t) or {}
        if t == "ShipStaticData":
            dim = body.get("Dimension") or {}
            self.static[mmsi] = {"type": body.get("Type") or 0, "dest": (body.get("Destination") or "").strip(),
                                 "call": (body.get("CallSign") or "").strip(), "name": (body.get("Name") or "").strip(),
                                 "len": (dim.get("A") or 0) + (dim.get("B") or 0)}
            return
        lat, lon = md.get("latitude"), md.get("longitude")
        if lat is None or lon is None or abs(lat) > 90 or abs(lon) > 180:
            return
        st = self.static.get(mmsi, {})
        hd = body.get("TrueHeading")
        cog = body.get("Cog") or 0
        row = [mmsi, (st.get("name") or md.get("ShipName") or "").strip(), round(lat, 4), round(lon, 4),
               round(body.get("Sog") or 0, 1), round(cog), round(hd if hd is not None and hd < 360 else cog),
               st.get("type", 0), int(time.time() * 1000), body.get("NavigationalStatus", 15),
               st.get("dest", ""), st.get("call", ""), st.get("len", 0), mmsi[:3]]
        with self.lock:
            self.v += 1
            self.ships[mmsi], self.rv[mmsi] = row, self.v
            self.seen[mmsi] = row

    def run(self):
        if not self.key:
            return
        backoff = 5
        while True:
            ws = None
            try:
                ws = WS(HOST, PATH)
                ws.send(json.dumps({"APIKey": self.key, "BoundingBoxes": [[[-90, -180], [90, 180]]],
                                    "FilterMessageTypes": ["PositionReport", "StandardClassBPositionReport",
                                                           "ExtendedClassBPositionReport", "ShipStaticData"]}))
                self.status = {"ok": True, "err": ""}
                backoff = 5
                while True:
                    msg = json.loads(ws.recv())
                    if "error" in msg:
                        raise ConnectionError(msg["error"])
                    self.msgs += 1
                    self._upsert(msg)
            except Exception as e:
                self.status = {"ok": False, "err": f"{e.__class__.__name__}: {e}"[:200]}
                time.sleep(backoff)
                backoff = min(120, backoff * 2)
            finally:
                if ws:
                    ws.close()

    def prune_loop(self):
        while True:
            time.sleep(60)
            cut = (time.time() - STALE_S) * 1000
            with self.lock:
                for k in [k for k, r in self.ships.items() if r[8] < cut]:
                    self.v += 1
                    self.removed.append((self.v, k))
                    del self.ships[k], self.rv[k]
                if len(self.removed) == self.removed.maxlen:
                    self.min_v = self.removed[0][0] - 1

    # ------------------------------------------------------------ anomaliler
    def _anom(self, key, **kw):
        if time.time() - self._anom_seen.get(key, 0) < 6 * 3600:
            return
        self._anom_seen[key] = time.time()
        self.anoms.append(ev(cat="deniz", src="AIS anomali", lang="tr", t=int(time.time() * 1000), **kw))
        self.anoms = self.anoms[-300:]

    def detect(self):
        now = time.time() * 1000
        with self.lock:
            live = list(self.ships.values())
            seen = dict(self.seen)
        # yoğunluk ızgarası (kapsama sağlıklı mı?)
        grid = {}
        for r in live:
            if now - r[8] < 15 * 60e3:
                k = (int(r[2] * 2), int(r[3] * 2))
                grid[k] = grid.get(k, 0) + 1
        # 1) karanlığa giren gemi: hareket hâlindeyken, kapsaması iyi bir bölgede 2-12 saattir sinyal yok
        for m, r in seen.items():
            age = now - r[8]
            if not (2 * 3600e3 < age < 12 * 3600e3) or r[4] < 3:
                continue
            if grid.get((int(r[2] * 2), int(r[3] * 2)), 0) < 6:
                continue                     # bölgede başka gemi de görünmüyorsa kapsama sorunu olabilir
            g = r[7]
            sev = 70 if 80 <= g < 90 else 55
            self._anom(("dark", m), title=f"{r[1] or 'MMSI ' + m} · AIS sinyalini kapattı ({int(age / 3600e3)} sa)",
                       lat=r[2], lon=r[3], sev=sev, mmsi=m, url=f"https://www.marinetraffic.com/en/ais/details/ships/mmsi:{m}",
                       info=f"Son hız {r[4]} kn, rota {r[5]}° · çevresindeki gemiler yayın yapmaya devam ediyor · "
                            f"{'tanker – yaptırım ihlali/gölge filo şüphesi' if 80 <= g < 90 else 'kasıtlı kapatma olabilir'}")
        # 2) gemiden gemiye aktarım (STS): açık denizde iki gemi <400 m, ikisi de duruyor
        cells = {}
        for r in live:
            if r[4] < 1 and now - r[8] < 30 * 60e3:
                cells.setdefault((round(r[2], 2), round(r[3], 2)), []).append(r)
        pairs = set()
        for (la, lo), rs in cells.items():
            cand = list(rs)
            for dla in (-.01, 0, .01):
                for dlo in (-.01, 0, .01):
                    if dla or dlo:
                        cand += cells.get((round(la + dla, 2), round(lo + dlo, 2)), [])
            for a in rs:
                for b in cand:
                    if a[0] < b[0] and K_dist(a, b) < .4:
                        pairs.add((a[0], b[0]))
        for a, b in pairs & self._sts_prev:         # iki ardışık taramada da yan yana → kalıcı
            ra, rb = self.ships.get(a), self.ships.get(b)
            if not ra or not rb or konum.near_land(ra[2], ra[3], .2):
                continue
            tank = any(80 <= x[7] < 90 for x in (ra, rb))
            self._anom(("sts", a, b), title=f"Gemiden gemiye aktarım şüphesi · {ra[1] or a} ↔ {rb[1] or b}",
                       lat=ra[2], lon=ra[3], sev=70 if tank else 50, mmsi=a,
                       info=f"Açık denizde iki gemi 400 m'den yakın ve duruyor (≥5 dk){' · tanker var: petrol aktarımı / yaptırım delme şüphesi' if tank else ''}")
        self._sts_prev = pairs
        # eski kayıtları temizle
        with self.lock:
            for m in [m for m, r in self.seen.items() if now - r[8] > 24 * 3600e3]:
                del self.seen[m]

    def detect_loop(self):
        while True:
            time.sleep(300)
            try:
                self.detect()
            except Exception as e:
                print("gemi anomali hatası:", e)

    def delta(self, since):
        with self.lock:
            full = since <= 0 or since < self.min_v or since > self.v
            if full:
                return self.v, True, list(self.ships.values()), []
            return (self.v, False, [self.ships[k] for k, v in self.rv.items() if v > since],
                    [k for v, k in self.removed if v > since])

    def info(self):
        return {**self.status, "n": len(self.ships), "msgs": self.msgs, "has_key": bool(self.key)}

    def start(self):
        threading.Thread(target=self.run, daemon=True).start()
        threading.Thread(target=self.prune_loop, daemon=True).start()
        threading.Thread(target=self.detect_loop, daemon=True).start()


def K_dist(a, b):
    """İki gemi satırı arası km."""
    dla = math.radians(b[2] - a[2])
    dlo = math.radians(b[3] - a[3]) * math.cos(math.radians(a[2]))
    return 6371 * math.hypot(dla, dlo)
