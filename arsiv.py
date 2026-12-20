"""
SQLite arşivi (veri/arsiv.db): tüm olaylar kalıcı saklanır (varsayılan 90 gün).
  • /api/history?from=&to=  → geçmiş olaylar (zaman makinesi, 72 saatten eskisi)
  • /api/trend?cc=TR         → ülkenin son 30 günü, gün ve kategori bazında
"""
import json
import os
import sqlite3
import threading
import time

import konum

PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "veri", "arsiv.db")
KEEP_DAYS = 90
_lock = threading.Lock()
_db = sqlite3.connect(PATH, check_same_thread=False)
_db.execute("PRAGMA journal_mode=WAL")
_db.execute("""CREATE TABLE IF NOT EXISTS ev (id TEXT PRIMARY KEY, t INTEGER, cat TEXT, sev INTEGER, cc TEXT,
               lat REAL, lon REAL, src TEXT, js TEXT, first_seen INTEGER, last_seen INTEGER)""")
_db.execute("CREATE INDEX IF NOT EXISTS ev_t ON ev(t)")
_db.execute("CREATE INDEX IF NOT EXISTS ev_cc ON ev(cc, t)")
_db.execute("""CREATE TABLE IF NOT EXISTS mil (hex TEXT, t INTEGER, lat REAL, lon REAL, typ TEXT, cs TEXT)""")
_db.execute("CREATE INDEX IF NOT EXISTS mil_t ON mil(t)")
_db.commit()


def store_mil(rows):
    """Askerî uçak konumları (2 dk'da bir) – 30 günlük yoğunluk haritası için."""
    now = int(time.time() * 1000)
    with _lock:
        _db.executemany("INSERT INTO mil VALUES (?,?,?,?,?,?)", [(r[0], now, round(r[3], 3), round(r[4], 3), r[10] or "", r[1] or "") for r in rows])
        _db.commit()


def mil_heat(days=30, cell=0.5):
    t0 = int((time.time() - days * 86400) * 1000)
    with _lock:
        cur = _db.execute(f"""SELECT CAST(lat/{cell} AS INTEGER) - (lat<0), CAST(lon/{cell} AS INTEGER) - (lon<0), COUNT(*), COUNT(DISTINCT hex),
                              GROUP_CONCAT(DISTINCT typ) FROM mil WHERE t>=? GROUP BY 1, 2""", (t0,))
        rows = cur.fetchall()
        n, first = _db.execute("SELECT COUNT(*), MIN(t) FROM mil").fetchone()
    cells = [[a * cell, b * cell, c, d, sorted({x for x in (e or "").split(",") if x})[:6]] for a, b, c, d, e in rows if c >= 2]
    return {"cell": cell, "cells": cells, "n": n, "since": first}


def store(events):
    """Olayları arşive yaz / güncelle (2 dk'da bir)."""
    now = int(time.time() * 1000)
    rows = []
    for e in events:
        cc = e.get("cc_srv") or konum.country_of(e["lat"], e["lon"])
        if not cc:
            # denizde / kıyıda: en yakın ülke (2 adım)
            cc = next((c for c in (konum.country_of(e["lat"] + dy, e["lon"] + dx) for dx, dy in ((.3, 0), (-.3, 0), (0, .3), (0, -.3))) if c), None)
        rows.append((e["id"], e["t"], e["cat"], e["sev"], cc, e["lat"], e["lon"], e["src"],
                     json.dumps(e, ensure_ascii=False, separators=(",", ":")), now, now))
    with _lock:
        _db.executemany("""INSERT INTO ev VALUES (?,?,?,?,?,?,?,?,?,?,?)
                           ON CONFLICT(id) DO UPDATE SET sev=excluded.sev, js=excluded.js, last_seen=excluded.last_seen, cc=excluded.cc""", rows)
        _db.commit()


def history(t0, t1, limit=6000):
    with _lock:
        cur = _db.execute("SELECT js FROM ev WHERE t>=? AND t<? ORDER BY sev DESC LIMIT ?", (t0, t1, limit))
        return [json.loads(r[0]) for r in cur]


def trend(cc, days=30):
    t0 = int((time.time() - days * 86400) * 1000)
    with _lock:
        cur = _db.execute("""SELECT CAST((t/86400000) AS INTEGER) d, cat, COUNT(*), SUM(sev) FROM ev
                             WHERE cc=? AND t>=? GROUP BY d, cat ORDER BY d""", (cc, t0))
        rows = cur.fetchall()
    return [{"d": d * 86400000, "cat": c, "n": n, "s": s} for d, c, n, s in rows]


def stats():
    with _lock:
        n, t0 = _db.execute("SELECT COUNT(*), MIN(t) FROM ev").fetchone()
    return {"n": n, "since": t0}


def cleanup():
    with _lock:
        _db.execute("DELETE FROM ev WHERE t < ?", (int((time.time() - KEEP_DAYS * 86400) * 1000),))
        _db.execute("DELETE FROM mil WHERE t < ?", (int((time.time() - 45 * 86400) * 1000),))
        _db.commit()
