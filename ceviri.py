"""
Sürekli çalışan Türkçe çevirmen + kalıcı önbellek (ceviri_onbellek.json).
• Her 2 sn'de çevrilmemiş metinleri kontrol eder, önce başlıkları sonra özetleri çevirir.
• Her paket bitince arayüz güncellenir (kademeli: haberler birer birer Türkçeleşir).
• İki ayrı Google uç noktası dener; biri engellenirse diğerine geçer.
"""
import json
import os
import re
import threading
import time
import urllib.parse
import urllib.request

PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ceviri_onbellek.json")
MAX_CACHE = 30000
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36"}
TR_CHARS = re.compile(r"[ğışĞİŞ]")          # yalnız Türkçeye özgü harfler (ö/ü/ç Almanca, Fransızca vb.'de de var)
TR_WORDS = re.compile(r"\b(ve|bir|ile|için|olarak|dedi|oldu|sonra|yeni|büyük|açıkladı|türkiye)\b", re.I)


def is_turkish(text):
    return bool(TR_CHARS.search(text) or len(TR_WORDS.findall(text)) >= 2)

_lock = threading.Lock()
_bad = {}
state = {"pending": 0, "done": 0, "errors": 0, "last_err": "", "endpoint": "", "busy": False}
try:
    with open(PATH, encoding="utf-8") as f:
        CACHE = json.load(f)
except Exception:
    CACHE = {}


def _open(url, data=None):
    req = urllib.request.Request(url, data=data, headers=UA)
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode("utf-8"))


def _gtx_multi(texts):
    """translate_a/t (gtx): her metin ayrı q → sıralı dizi döner; satır kayması olmaz."""
    data = "&".join("q=" + urllib.parse.quote(t) for t in texts).encode()
    d = _open("https://translate.googleapis.com/translate_a/t?client=gtx&sl=auto&tl=tr&format=text", data)
    if isinstance(d, str):
        d = [d]
    out = []
    for x in d:
        while isinstance(x, list):
            x = x[0] if x else ""
        out.append(str(x).strip())
    if len(out) != len(texts):
        raise ValueError("eleman sayısı uyuşmadı")
    return out


def _gtx(texts):
    """translate_a/single: satırları \n ile birleştirip tek istekte çevirir."""
    q = "\n".join(t.replace("\n", " ") for t in texts)
    data = urllib.parse.urlencode({"q": q}).encode()
    d = _open("https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=tr&dt=t", data)
    out = "".join(seg[0] for seg in d[0] if seg and seg[0]).split("\n")
    if len(out) != len(texts):
        raise ValueError("satır sayısı uyuşmadı")
    return [o.strip() for o in out]


def _dict_chrome(texts):
    """clients5 uç noktası: her metin ayrı q parametresi, dizi döner."""
    qs = "&".join("q=" + urllib.parse.quote(t) for t in texts)
    d = _open("https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=tr&" + qs)
    out = []
    for x in d:
        out.append((x[0] if isinstance(x, list) else x).strip())
    if len(out) != len(texts):
        raise ValueError("eleman sayısı uyuşmadı")
    return out


ENDPOINTS = [("translate.googleapis/t", _gtx_multi), ("clients5.google", _dict_chrome), ("translate.googleapis", _gtx)]


def _translate(texts):
    """Paket hata verirse ikiye bölerek dener; bozuk tek metin None döner, hepsi başarısızsa hata fırlatır."""
    res = _split(texts)
    if not any(r is not None for r in res):
        raise RuntimeError(state.get("last_err") or "çeviri servisine ulaşılamadı")
    return res


def _split(texts, depth=0):
    try:
        return _translate1(texts)
    except Exception as e:
        state["last_err"] = str(e)[:200]
        if len(texts) <= 1 or depth > 4:
            return [None] * len(texts)
        h = len(texts) // 2
        a = _split(texts[:h], depth + 1)
        if not any(x is not None for x in a):          # ilk yarı da tümden başarısız: ağ sorunu, boşuna deneme
            return a + [None] * (len(texts) - h)
        return a + _split(texts[h:], depth + 1)


def _translate1(texts):
    errs = []
    for name, fn in ENDPOINTS:
        try:
            res = fn(texts)
            state["endpoint"] = name
            return res
        except Exception as e:
            errs.append(f"{name}: {e.__class__.__name__} {e}"[:120])
    raise RuntimeError(" | ".join(errs))


def _chunks(items, max_chars=1800, max_n=30):
    cur, size = [], 0
    for t in items:
        if cur and (size + len(t) > max_chars or len(cur) >= max_n):
            yield cur
            cur, size = [], 0
        cur.append(t)
        size += len(t) + 1
    if cur:
        yield cur


def needs(text):
    return bool(text) and len(text) > 2 and text not in CACHE and not is_turkish(text)


def tr(text):
    return CACHE.get(text)


def save():
    with _lock:
        data = dict(list(CACHE.items())[-MAX_CACHE:])
    try:
        tmp = PATH + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False)
        os.replace(tmp, PATH)
    except Exception as e:
        print("çeviri önbelleği kaydedilemedi:", e)


def start(get_targets, on_progress):
    """get_targets(): öncelik sırasıyla çevrilecek metinler. on_progress(): arayüzü güncelle."""
    def loop():
        fails, last_save = 0, time.time()
        while True:
            try:
                todo = [t for t in dict.fromkeys(get_targets()) if needs(t)]
            except Exception:
                todo = []
            state["pending"], state["busy"] = len(todo), bool(todo)
            if not todo:
                time.sleep(2)
                continue
            for ch in list(_chunks(todo))[:15]:
                ch = [t for t in ch if needs(t)]       # bu arada arayüz isteğiyle çevrilmiş olabilir
                if not ch:
                    continue
                try:
                    for o, t in zip(ch, _translate(ch)):
                        if t:
                            CACHE[o] = t
                        else:
                            _bad[o] = _bad.get(o, 0) + 1
                            if _bad[o] >= 3:
                                CACHE[o] = o
                    state["done"] += len(ch)
                    state["pending"] = max(0, state["pending"] - len(ch))
                    state["last_err"] = ""
                    fails = 0
                    on_progress()
                except Exception as e:
                    for t in ch:                     # sürekli hata veren metin kuyruğu tıkamasın
                        _bad[t] = _bad.get(t, 0) + 1
                        if _bad[t] >= 3:
                            CACHE[t] = t
                    fails += 1
                    state["errors"] += 1
                    state["last_err"] = str(e)[:200]
                    time.sleep(min(60, 3 * fails))
                    break
                time.sleep(.25)
            if time.time() - last_save > 30:
                save()
                last_save = time.time()

    threading.Thread(target=loop, daemon=True).start()


def busy():
    return state["busy"], state["pending"]
