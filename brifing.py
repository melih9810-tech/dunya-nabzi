"""
Durum brifingi (30 dk'da bir).
  • ayarlar.json'da "anthropic_api_key" varsa: Claude ile yazılmış Türkçe analitik özet.
  • Yoksa: kurallı özet (bölge bölge en önemli, en çok doğrulanmış olaylar + sayılar).
"""
import json
import threading
import time
import urllib.request

import konum

REGIONS = [
    ("Ukrayna – Rusya", lambda la, lo: 44 <= la <= 56 and 22 <= lo <= 45),
    ("Orta Doğu", lambda la, lo: 12 <= la <= 42 and 32 <= lo <= 63),
    ("Türkiye ve çevresi", lambda la, lo: 35 <= la <= 43 and 25 <= lo <= 45),
    ("Avrupa", lambda la, lo: 35 <= la <= 72 and -25 <= lo <= 40),
    ("Afrika", lambda la, lo: -36 <= la <= 37 and -20 <= lo <= 52),
    ("Güney ve Orta Asya", lambda la, lo: 5 <= la <= 45 and 60 <= lo <= 95),
    ("Doğu Asya ve Pasifik", lambda la, lo: -50 <= la <= 60 and 95 <= lo <= 180),
    ("Amerika", lambda la, lo: -60 <= la <= 75 and -170 <= lo <= -30),
]


def region_of(e):
    for name, f in REGIONS:
        if f(e["lat"], e["lon"]):
            return name
    return "Diğer"


def score(e, now):
    v = {"doğrulanmış": 25, "kısmen doğrulanmış": 10}.get(e.get("verify"), 0)
    age_h = (now - e["t"]) / 3600e3
    return e["sev"] + v + min(15, (e.get("nsrc") or 1) * 3) - age_h * 2


def rule_based(events, extra):
    now = time.time() * 1000
    recent = [e for e in events if now - e["t"] < 24 * 3600e3 and e["cat"] not in ("haber",) and not e.get("tg")]
    by = {}
    for e in sorted(recent, key=lambda e: -score(e, now)):
        by.setdefault(region_of(e), []).append(e)
    lines = []
    n_conf = sum(1 for e in recent if e["cat"] == "catisma")
    n_ver = sum(1 for e in recent if e.get("verify") == "doğrulanmış")
    big = max((e for e in recent if e["cat"] == "deprem"), key=lambda e: e.get("mag", 0), default=None)
    lines.append(f"Son 24 saatte {n_conf} çatışma kaydı, {n_ver} doğrulanmış haber"
                 + (f", en büyük deprem {big['title']}" if big else "") + ".")
    if extra.get("jam"):
        lines.append(f"GPS karıştırma: {extra['jam']} bölgede uçaklar düşük konum doğruluğu bildiriyor.")
    if extra.get("outages"):
        lines.append("İnternet kesintisi: " + ", ".join(extra["outages"][:5]) + ".")
    for name, _ in REGIONS + [("Diğer", None)]:
        items = by.get(name, [])[:4]
        if not items:
            continue
        lines.append(f"## {name}")
        for e in items:
            tag = " · doğrulanmış" if e.get("verify") == "doğrulanmış" else f" · {e['nsrc']} kaynak" if (e.get("nsrc") or 0) > 1 else ""
            lines.append(f"- {e['title']} ({e.get('place') or e.get('cname') or ''}{tag})")
    return "\n".join(lines)


def ai_brief(events, extra, key, model):
    now = time.time() * 1000
    top = sorted([e for e in events if now - e["t"] < 24 * 3600e3], key=lambda e: -score(e, now))[:70]
    data = "\n".join(f"- [{e['cat']}|şiddet {e['sev']}|{e.get('verify', e['src'])}|{e.get('place', '')}] {e['title']}" for e in top)
    prompt = ("Aşağıda bir OSINT panosundan son 24 saatin en önemli olayları var. Türkçe, tarafsız, kısa bir durum brifingi yaz: "
              "önce 2-3 cümlelik genel tablo, sonra '## Bölge' başlıkları altında madde madde (her bölge en fazla 4 madde). "
              "Sadece verilen olaylara dayan, tahmin yürütme; tek kaynaklı iddiaları 'doğrulanmamış' diye belirt. "
              f"Ek göstergeler: {json.dumps(extra, ensure_ascii=False)}\n\nOlaylar:\n{data}")
    body = json.dumps({"model": model, "max_tokens": 1400, "messages": [{"role": "user", "content": prompt}]}).encode()
    req = urllib.request.Request("https://api.anthropic.com/v1/messages", data=body, headers={
        "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=90) as r:
        d = __import__('kaynaklar').parse_json(r.read())
    return "".join(b.get("text", "") for b in d.get("content", []))


class Brief:
    def __init__(self, settings, get_events, get_extra):
        self.settings, self.get_events, self.get_extra = settings, get_events, get_extra
        self.data = {"t": 0, "text": "Brifing hazırlanıyor…", "ai": False}

    def build(self):
        ev, extra = self.get_events(), self.get_extra()
        key = (self.settings.get("anthropic_api_key") or "").strip()
        if key:
            try:
                text = ai_brief(ev, extra, key, self.settings.get("anthropic_model") or "claude-haiku-5-5")
                self.data = {"t": int(time.time() * 1000), "text": text, "ai": True}
                return
            except Exception as e:
                err = f"Yapay zekâ özeti alınamadı ({e.__class__.__name__}); kurallı özet gösteriliyor."
        else:
            err = ""
        self.data = {"t": int(time.time() * 1000), "text": rule_based(ev, extra), "ai": False, "note": err}

    def loop(self):
        time.sleep(35)
        while True:
            try:
                self.build()
                wait = 1800
            except Exception as e:
                print("brifing hatası:", e)
                self.data = {**self.data, "note": f"Brifing oluşturulamadı: {e.__class__.__name__}: {str(e)[:120]}"}
                wait = 60
            time.sleep(wait)

    def start(self):
        threading.Thread(target=self.loop, daemon=True).start()
