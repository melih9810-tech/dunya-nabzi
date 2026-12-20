# Dünya Nabzı · OSINT Konsolu

> Dünyada şu an ne oluyor? Çatışmalar, depremler, afetler, haberler, uçaklar, gemiler ve uydular — tek bir 3D kürede, canlı.

**Dünya Nabzı**, açık kaynaklardan (OSINT) gelen verileri bilgisayarında çalışan küçük bir Python sunucusunda toplayıp tarayıcıda 3D küre ya da 2D harita üzerinde gösteren bir izleme konsoludur. Kurulum gerektirmez: Python'un standart kütüphanesi yeterlidir, ek paket yoktur.

<!-- Ekran görüntüsü eklemek için: docs/ekran.png dosyasını koyup bu satırı aç
![Dünya Nabzı](docs/ekran.png)
-->

*English: A local OSINT dashboard that shows live conflicts, earthquakes, disasters, news, aircraft, ships and satellites on a 3D globe. Pure Python standard library on the server, no install needed. The UI is in Turkish; English titles are available with the TR/EN switch.*

---

## Hızlı başlangıç

```bash
git clone https://github.com/melih9810-tech/dunya-nabzi.git
cd dunya-nabzi
python server.py          # Windows: baslat.bat · Linux/macOS: ./baslat.sh
```

Tarayıcı kendiliğinden **http://localhost:8765** adresini açar. Python 3.8 veya üstü yeterlidir.

İlk çalıştırmada `ayarlar.json` oluşur. Hiçbir anahtar girmeden de çalışır; anahtarlar sadece ek özellikleri açar (aşağıya bak).

## Çalışma alanları

Her şey bir aradayken harita kalabalıklaşır. Üst çubuktaki düğmelerle konuya göre sadeleştirilmiş görünümlere geçilir (**Shift + 0…5**):

| Alan | Ne gösterir |
|---|---|
| **Hepsi** | Tüm katmanlar, senin kendi ayarlarınla |
| **Olaylar** | Çatışma, protesto, deprem, afet, haber + uydu ısı noktaları |
| **Hava** | Canlı uçuşlar, askerî ve acil durumdaki uçaklar, GPS karıştırma, uçuş anomalileri |
| **Deniz** | Gemiler (AIS), limanlar, denizaltı kabloları, deniz anomalileri |
| **Uzay** | Canlı uydular, yörüngeler, geçiş saatleri |
| **Altyapı** | Nükleer santraller, kablolar, boru hatları, askerî alanlar, internet kesintileri |

"Hepsi"ye dönünce kendi katman ayarların geri gelir.

## Özellikler

**Olaylar ve haberler**
- 177 ülkenin Google News akışı, 25 yerel dil baskısı, uluslararası RSS, GDELT olay veritabanı ve açık Telegram kanalları
- Her haber 24 bin şehirlik veritabanıyla **şehir düzeyinde** konumlanır; aynı yerdeki olaylar tek kümede toplanır
- Aynı olayı veren yayıncılar tek hikâyede birleşir: **DOĞRULANMIŞ / 2 KAYNAK / TEK KAYNAK**, yayıncı güvenilirlik puanı, kaynaklar arası **çelişki** tespiti (farklı ölü sayısı, farklı yer)
- Yabancı haberler arka planda **Türkçeye çevrilir** (önce ekranda görünenler)
- **Haber kartı:** kapak fotoğrafı, galeri, video, tam metin (çevrili), sesli okuma, sabitleme
- **Görsel doğrulama:** fotoğrafı Google Lens / Yandex / TinEye / Bing'de tersine arama
- **Uydu önce/sonra:** olay yerinin NASA VIIRS günlük görüntüsü ya da Sentinel-2 ↔ güncel, kaydırıcıyla
- Bluesky'dan olay yeriyle ilgili son paylaşımlar

**Doğal afetler**
- Depremler: AFAD + Kandilli + USGS (aynı deprem tek kayıtta, kurum kurum büyüklük)
- NASA EONET, BM GDACS uyarıları, NASA FIRMS uydu ısı noktaları, RainViewer yağış radarı

**Hava trafiği**
- airplanes.live, adsb.lol, adsb.fi ağları birleştirilerek baktığın bölge birkaç saniyede bir taranır, dünya geneli OpenSky'dan gelir
- Uçaklar ekran kartında akıcı hareket eder; seçili uçağın rotası çizilir, **F** ile kamera takip eder
- Askerî uçak tespiti, acil durum kodları (7500/7600/7700), daire çizen uçak, hızlı alçalma, boşalan hava sahası
- **GPS karıştırma** haritası (uçakların bildirdiği konum doğruluğundan, gpsjam.org yöntemi)
- Askerî uçuş yoğunluğu: 30 günlük arşivden ısı haritası

**Deniz trafiği** (ücretsiz aisstream.io anahtarı ile)
- Canlı küresel AIS, gemi tipine göre renkler, AIS'i kapatan ("karanlığa giren") gemiler, açık denizde gemiden gemiye aktarım (STS)

**Uzay**
- CelesTrak yörünge verisiyle uzay istasyonları, askerî, yer gözlem, GPS, meteoroloji ve Starlink uyduları
- Konumlar ayrı bir iş parçacığında (Web Worker) SGP4 ile hesaplanır; 7000 Starlink uydusu arayüzü dondurmaz
- Uyduya tıkla: yörünge, yer izi, irtifa, hız, ekran merkezinin üzerinden sonraki 24 saatteki geçişler

**Analiz araçları**
- Durum brifingi (kurallı ya da Anthropic API anahtarıyla yapay zekâ)
- İzleme listesi ve **bölge alarmları** (ses + masaüstü bildirimi)
- **Vaka dosyaları:** olay, uçak, gemi, uydu ve notları topla, PDF rapor ya da JSON indir
- SQLite arşiv (90 gün), ülke trend grafikleri, **zaman makinesi** (son 7 günü saat saat oynat)
- Ülke dosyası ve PDF rapor, CSV/JSON dışa aktarma
- 2D hafif mod (zayıf bilgisayarlar için), telefona kurulabilir (PWA)

## Ayarlar (`ayarlar.json`)

Örnek: [`ayarlar.ornek.json`](ayarlar.ornek.json). Hepsi isteğe bağlıdır.

| Ayar | Ne işe yarar | Nereden |
|---|---|---|
| `opensky_client_id` / `opensky_client_secret` | Dünya geneli uçaklar 15 dk yerine ~100 sn'de bir yenilenir | opensky-network.org → Account → API Client |
| `aisstream_api_key` | Canlı gemi verisi | aisstream.io → API Keys (ücretsiz) |
| `anthropic_api_key` | Durum brifingini yapay zekâ yazar | console.anthropic.com |
| `cloudflare_radar_token` | İnternet kesintileri Cloudflare'den (yoksa IODA) | dash.cloudflare.com |
| `telegram_kanallari` | İzlenecek açık Telegram kanalları | — |
| `lan_erisimi` | `true` ise aynı ağdaki telefondan `http://BILGISAYAR-IP:8765` | — |
| `port` | Sunucu portu (varsayılan 8765) | — |

> `ayarlar.json` anahtarlarını içerir ve `.gitignore`'dadır. **Depoya yükleme.**

## Kısayollar

| Tuş | İşlev |
|---|---|
| `Shift + 0…5` | Çalışma alanı (Hepsi, Olaylar, Hava, Deniz, Uzay, Altyapı) |
| `1…5` | Harita modu (canlı, uydu, harita, koyu, gece) |
| `/` | Ara |
| `Esc` | Detayı kapat |
| `F` | Seçili uçağı kamerayla takip et |
| `V` | 2D / 3D |
| `R` | Yenile |
| `Boşluk` | Kürenin dönmesini aç/kapat |

## Mimari

```
tarayıcı (web/)                          sunucu (Python, standart kütüphane)
───────────────                          ───────────────────────────────────
three.js küre / MapLibre 2D   ◄─ delta ─  server.py      HTTP + JSON API, gzip
GPU'da hareket (dead-reckoning)           tracker.py     uçak durumu, bölge taraması, anomaliler
satworker.js (SGP4, Web Worker)           haberler.py    haber toplama, kümeleme, doğrulama
                                          ceviri.py      Türkçe çeviri + önbellek
                                          konum.py       şehir düzeyinde konumlama
                                          ais.py         gemi akışı (WebSocket)
                                          arsiv.py       SQLite arşiv
                                          medya.py       haber görseli, metin, video
```

- Her veri kaynağı kendi zamanlayıcısıyla arka planda güncellenir; tarayıcı hiçbir isteği beklemez.
- Tarayıcıya yalnızca **değişen** uçak ve gemiler gönderilir.
- Kaynaklardan biri çökse bile diğerleri çalışır. Üstteki **"x/y kaynak"** düğmesi her kaynağın durumunu ve hatasını gösterir.

### Dosyalar

| Dosya | İçerik |
|---|---|
| `server.py` | Sunucu, API uçları, kaynak işçileri |
| `kaynaklar.py` | USGS, Kandilli, EONET, GDACS, ADS-B ağları, OpenSky |
| `ek_kaynaklar.py` | AFAD, FIRMS, kesintiler, Telegram, radar, nükleer, kablolar, OSM, uydular |
| `haberler.py` | Haber merkezi: ülke taraması, kümeleme, doğrulama |
| `gdelt.py` | GDELT olayları (CAMEO kodları → Türkçe) |
| `tracker.py` | Uçak takipçisi, GPS karıştırma, uçuş anomalileri |
| `ais.py` | Gemi takibi ve deniz anomalileri |
| `konum.py`, `yerler.py` | Konum çıkarma, gazetteer |
| `ceviri.py` | Çeviri kuyruğu |
| `medya.py` | Haber sayfasından görsel/metin/video, Bluesky |
| `arsiv.py` | SQLite arşiv |
| `brifing.py` | Durum brifingi |
| `web/` | Arayüz (`app.js`, `satworker.js`, `style.css`, `index.html`) |
| `veri/` | Şehir veritabanı, nükleer santral listesi |

### API

| Uç | Açıklama |
|---|---|
| `GET /api/events?v=` | Tüm olaylar (sürüm değişmediyse `{"same":true}`) |
| `GET /api/flights?since=&lat=&lon=&alt=` | Değişen uçaklar |
| `GET /api/ships?since=` | Değişen gemiler |
| `GET /api/sats?g=stations,military` | Uydu yörünge verisi (TLE) |
| `GET /api/history?from=&to=` · `/api/trend?cc=TR` | Arşiv |
| `GET /api/meta?u=` · `/api/img?u=` | Haber sayfası özeti · görsel aracısı (yalnız genel internet adresleri) |
| `POST /api/translate` | `{"texts": [...]}` → Türkçe |

## Veri kaynakları ve kullanım koşulları

Bu proje verileri **barındırmaz**; her kaynaktan senin bilgisayarın doğrudan çeker. Her kaynağın kendi kullanım koşulları geçerlidir (çoğu ticari olmayan kullanıma izin verir).

| Kaynak | Veri |
|---|---|
| [USGS](https://earthquake.usgs.gov), [Kandilli (KOERİ)](http://www.koeri.boun.edu.tr), [AFAD](https://deprem.afad.gov.tr) | Depremler |
| [NASA EONET](https://eonet.gsfc.nasa.gov), [GDACS](https://www.gdacs.org), [NASA FIRMS](https://firms.modaps.eosdis.nasa.gov) | Afetler, yangınlar |
| [GDELT](https://www.gdeltproject.org), Google News RSS, yayıncı RSS akışları | Olaylar, haberler |
| [airplanes.live](https://airplanes.live), [adsb.lol](https://adsb.lol), [adsb.fi](https://adsb.fi), [OpenSky](https://opensky-network.org) | Uçaklar |
| [aisstream.io](https://aisstream.io) | Gemiler |
| [CelesTrak](https://celestrak.org) | Uydu yörüngeleri |
| [IODA](https://ioda.inetintel.cc.gatech.edu) / [Cloudflare Radar](https://radar.cloudflare.com) | İnternet kesintileri |
| [RainViewer](https://www.rainviewer.com), [NASA GIBS](https://earthdata.nasa.gov/gibs), [EOX Sentinel-2 cloudless](https://s2maps.eu), [Esri](https://www.esri.com) | Radar, uydu görüntüleri, harita karoları |
| [OpenStreetMap](https://www.openstreetmap.org) (Overpass), [submarinecablemap.com](https://www.submarinecablemap.com), [GeoNuclearData](https://github.com/cristianst85/GeoNuclearData) | Altyapı |
| [GeoNames](https://www.geonames.org) (CC BY 4.0), [Natural Earth](https://www.naturalearthdata.com) | Şehirler, ülke sınırları |
| Bluesky public API, Telegram açık kanal önizlemeleri | Sosyal medya |

**Kullanılan kütüphaneler** (`web/vendor/`, derlenmiş hâlde): [three.js](https://threejs.org) (MIT), [globe.gl](https://github.com/vasturiano/globe.gl) (MIT), [MapLibre GL JS](https://maplibre.org) (BSD-3), [satellite.js](https://github.com/shashwatak/satellite-js) (MIT). Küre dokuları NASA Blue Marble / Black Marble (kamu malı).

## Sınırlamalar

- Haberlerin konumu başlıktaki yer adlarından çıkarılır; yanılabilir. "Ülke geneli" etiketli olaylar başkente konur.
- Askerî uçak işareti çağrı kodu ve ICAO aralığına dayanan bir **tahmindir**.
- Ücretsiz ADS-B ağlarının alıcısı az olan bölgelerde Flightradar24'ten daha az uçak görünür.
- Sosyal medya ve tek kaynaklı haberler doğrulanmamış bilgidir. Bu araç bir başlangıç noktasıdır, son söz değildir.

## Lisans

Kod [MIT](LICENSE) lisanslıdır. Veriler kendi kaynaklarının koşullarına tabidir.
