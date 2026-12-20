"""
Haber basliklarindan konum cikaran basit gazetteer.
Satir bicimi:  isim | anahtar kelimeler | enlem | boylam
  * ile baslayan satirlar sehir/bolge: ulkeden once tercih edilir.
  Buyuk harfle baslayan anahtarlar (US, IDF, Mali...) harf duyarlidir.
  Isim alanindaki Turkce ad da otomatik olarak anahtar kelime sayilir.
Yeni yer eklemek icin bir satir eklemen yeterli.
"""
import re

PLACES_RAW = """
*Gazze|gaza,rafah,khan younis,han yunus,refah|31.42|34.36
*Batı Şeria|west bank,jenin,ramallah,nablus,hebron,tulkarem,cenin|32.0|35.25
*Kudüs|jerusalem|31.77|35.21
*Tel Aviv|tel aviv|32.08|34.78
*Kiev|kyiv,kiev,kyiv'|50.45|30.52
*Harkiv|kharkiv,harkov|49.99|36.23
*Odessa|odesa,odessa|46.48|30.72
*Donbas|donbas,donetsk,luhansk,pokrovsk,bakhmut,kramatorsk,donetsk|48.0|37.8
*Zaporijya|zaporizhzhia,zaporijya|47.84|35.14
*Kırım|crimea,sevastopol|44.95|34.1
*Kursk|kursk|51.73|36.19
*Darfur|darfur,el fasher,el-fasher|13.6|25.35
*Goma|goma|-1.68|29.22
*Keşmir|kashmir|34.08|74.8
*Halep|aleppo|36.2|37.16
*İstanbul|istanbul|41.01|28.98
*Ankara|ankara|39.93|32.86
*İzmir|izmir|38.42|27.14
*Antalya|antalya|36.9|30.7
*Hatay|hatay,antakya|36.2|36.16
*Gaziantep|gaziantep|37.07|37.38
*Kahramanmaraş|kahramanmaras|37.58|36.93
*Malatya|malatya|38.35|38.31
*Diyarbakır|diyarbakir|37.91|40.24
*Van|Van|38.5|43.4
*Adana|adana|37.0|35.32
*Bursa|bursa|40.19|29.06
*Konya|konya|37.87|32.48
*Erzurum|erzurum|39.9|41.27
*Trabzon|trabzon|41.0|39.72
Ukrayna|ukraine,ukrainian,ukrainians,zelensky,zelenski|49.0|31.4
Rusya|russia,russian,russians,kremlin,moscow,putin,moskova,kremlin|55.75|37.62
İsrail|israel,israeli,israelis,IDF,netanyahu,netanyahu|31.5|34.9
Filistin|palestine,palestinian,palestinians,hamas,filistinli|31.9|35.2
Lübnan|lebanon,lebanese,hezbollah,beirut,hizbullah,beyrut|33.89|35.5
Suriye|syria,syrian,syrians,damascus,şam,suriyeli|34.8|38.99
İran|iran,iranian,iranians,tehran,tahran|32.4|53.7
Irak|iraq,iraqi,iraqis,baghdad,bağdat,erbil|33.2|43.7
Yemen|yemen,yemeni,houthi,houthis,sanaa,husi,husiler|15.5|48.5
Suudi Arabistan|saudi,riyadh,riyad|23.9|45.1
Ürdün|jordanian,amman|31.2|36.5
Mısır|egypt,egyptian,egyptians,cairo,kahire|26.8|30.8
Libya|libya,libyan,tripoli,benghazi,trablus|26.3|17.2
Güney Sudan|south sudan,juba|6.9|31.3
Sudan|sudan,sudanese,khartoum,RSF,hartum|15.5|32.5
Etiyopya|ethiopia,ethiopian,tigray,amhara,addis ababa|9.1|40.5
Eritre|eritrea,eritrean|15.2|39.8
Somali|somalia,somali,al-shabab,al-shabaab,mogadishu,mogadişu|5.2|46.2
Kenya|kenya,kenyan,nairobi|-0.02|37.9
KD Kongo|congo,congolese,kinshasa,M23,kongo|-4.0|21.8
Nijerya|nigeria,nigerian,nigerians,lagos,abuja|9.1|8.7
Nijer|niger,niamey|17.6|8.1
Mali|Mali,malian,bamako|17.6|-4.0
Burkina Faso|burkina faso,burkinabe,ouagadougou|12.2|-1.6
Çad|chadian,n'djamena,ndjamena|15.5|18.7
Güney Afrika|south africa,south african,johannesburg,cape town,pretoria|-30.6|22.9
Mozambik|mozambique|-18.7|35.5
Zimbabve|zimbabwe|-19.0|29.2
Uganda|uganda,ugandan,kampala|1.37|32.3
Ruanda|rwanda,rwandan,kigali|-1.94|29.87
Kamerun|cameroon|7.37|12.35
Senegal|senegal,dakar|14.5|-14.45
Gana|ghana,accra|7.95|-1.02
Fas|morocco,moroccan,rabat|31.8|-7.1
Cezayir|algeria,algerian,algiers|28.0|1.66
Tunus|tunisia,tunisian,tunis|33.9|9.5
Madagaskar|madagascar|-18.8|46.9
Haiti|haiti,haitian,port-au-prince|18.97|-72.3
Küba|cuba,cuban,havana|21.5|-77.8
Meksika|mexico,mexican|23.6|-102.5
Guatemala|guatemala|15.8|-90.2
Honduras|honduras|15.2|-86.2
El Salvador|el salvador,salvadoran|13.8|-88.9
Nikaragua|nicaragua|12.9|-85.2
Panama|panama|8.5|-80.8
Venezuela|venezuela,venezuelan,caracas,maduro|6.4|-66.6
Kolombiya|colombia,colombian,bogota|4.6|-74.3
Ekvador|ecuador,ecuadorian,quito|-1.8|-78.2
Peru|peru,peruvian,lima|-9.2|-75.0
Bolivya|bolivia,bolivian|-16.3|-63.6
Brezilya|brazil,brazilian,lula,rio de janeiro,sao paulo|-14.2|-51.9
Arjantin|argentina,argentine,argentinian,buenos aires,milei|-38.4|-63.6
Şili|chile,chilean|-35.7|-71.5
ABD|US,U.S.,USA,united states,american,americans,washington,trump,white house,pentagon,new york,california,texas,florida,beyaz saray,amerikan,amerika|39.8|-98.6
Kanada|canada,canadian,canadians,ottawa,toronto|56.1|-106.3
Grönland|greenland|72.0|-40.0
Birleşik Krallık|UK,britain,british,london,england,scotland,wales,starmer,ingiltere,londra|54.0|-2.0
İrlanda|ireland,irish,dublin|53.4|-8.2
Fransa|france,french,paris,macron|46.2|2.2
Almanya|germany,german,berlin|51.2|10.4
İspanya|spain,spanish,madrid|40.5|-3.7
Portekiz|portugal,portuguese,lisbon|39.4|-8.2
İtalya|italy,italian,rome,meloni,roma|41.9|12.6
Hollanda|netherlands,dutch,amsterdam,the hague|52.1|5.3
Belçika|belgium,belgian,brussels,brüksel|50.5|4.5
İsviçre|switzerland,swiss,geneva,cenevre|46.8|8.2
Avusturya|austria,austrian,vienna,viyana|47.5|14.5
Polonya|poland,polish,warsaw,varşova|51.9|19.1
Çekya|czech,prague|49.8|15.5
Macaristan|hungary,hungarian,budapest,orban|47.2|19.5
Romanya|romania,romanian,bucharest|45.9|24.97
Bulgaristan|bulgaria,bulgarian,sofia|42.7|25.5
Yunanistan|greece,greek,athens,atina|39.1|21.8
Sırbistan|serbia,serbian,belgrade|44.0|21.0
Kosova|kosovo|42.6|20.9
Bosna-Hersek|bosnia,bosnian,sarajevo,saraybosna|43.9|17.7
Moldova|moldova,moldovan|47.4|28.4
Belarus|belarus,belarusian,minsk,lukashenko|53.7|27.95
Litvanya|lithuania,lithuanian,vilnius|55.2|23.9
Letonya|latvia,latvian,riga|56.9|24.6
Estonya|estonia,estonian,tallinn|58.6|25.0
Finlandiya|finland,finnish,helsinki|61.9|25.7
İsveç|sweden,swedish,stockholm|60.1|18.6
Norveç|norway,norwegian,oslo|60.5|8.5
Danimarka|denmark,danish,copenhagen|56.3|9.5
İzlanda|iceland|64.96|-19.0
Kıbrıs|cyprus|35.1|33.4
Türkiye|turkey,turkish,türkiye,turkiye,erdogan,erdoğan|39.0|35.2
Gürcistan|georgian,tbilisi|42.3|43.4
Ermenistan|armenia,armenian,yerevan,erivan|40.07|45.04
Azerbaycan|azerbaijan,azerbaijani,baku,bakü|40.1|47.6
Kazakistan|kazakhstan|48.0|66.9
Özbekistan|uzbekistan|41.4|64.6
Afganistan|afghanistan,afghan,afghans,taliban,kabul|33.9|67.7
Pakistan|pakistan,pakistani,islamabad,karachi,lahore|30.4|69.3
Hindistan|india,indian,new delhi,delhi,mumbai,modi|20.6|78.96
Bangladeş|bangladesh,bangladeshi,dhaka|23.7|90.4
Sri Lanka|sri lanka,sri lankan,colombo|7.9|80.8
Nepal|nepal,nepalese,kathmandu|28.4|84.1
Myanmar|myanmar,burma,burmese,yangon|21.9|95.96
Tayland|thailand,thai,bangkok|15.9|100.99
Kamboçya|cambodia,cambodian,phnom penh|12.6|104.99
Vietnam|vietnam,vietnamese,hanoi|14.06|108.3
Filipinler|philippines,philippine,filipino,manila|12.9|121.8
Endonezya|indonesia,indonesian,jakarta,bali|-0.8|113.9
Malezya|malaysia,malaysian,kuala lumpur|4.2|101.98
Singapur|singapore|1.35|103.82
Çin|china,chinese,beijing,xi jinping,shanghai,pekin,şangay|35.9|104.2
Hong Kong|hong kong|22.32|114.17
Tayvan|taiwan,taiwanese,taipei|23.7|120.96
Kuzey Kore|north korea,north korean,pyongyang,kim jong un|40.3|127.5
Güney Kore|south korea,south korean,seoul|35.9|127.8
Japonya|japan,japanese,tokyo|36.2|138.25
Avustralya|australia,australian,sydney,canberra,melbourne|-25.3|133.8
Yeni Zelanda|new zealand|-40.9|174.9
Katar|qatar,qatari,doha|25.35|51.18
BAE|UAE,emirates,emirati,dubai,abu dhabi|23.4|53.8
Umman|oman,omani,muscat|21.5|55.9
Kuveyt|kuwait|29.3|47.5
Bahreyn|bahrain|26.0|50.55
"""


def _pattern(k):
    # Buyuk harfle baslayan anahtarlar (US, IDF, Mali, Van...) harf duyarlidir; digerleri degil
    flags = 0 if k[:1].isupper() else re.I
    return re.compile(r"(?<!\w)" + re.escape(k) + r"(?!\w)", flags)


def _build():
    places = []
    for line in PLACES_RAW.strip().splitlines():
        name, kws, lat, lon = line.split("|")
        city = name.startswith("*")
        name = name.lstrip("*")
        words = {k.strip() for k in kws.split(",") if k.strip()}
        if len(name) > 3 or name in ("ABD", "BAE"):
            words.add(name)
        places.append((name, city, float(lat), float(lon), [_pattern(k) for k in words]))
    return places


PLACES = _build()


def locate(text):
    """Metindeki en uygun yeri dondurur: (isim, enlem, boylam) ya da None.
    Sehir/bolge eslesmesi ulkeden once gelir; esitlikte metinde ilk gecen kazanir."""
    best = None
    for name, city, lat, lon, pats in PLACES:
        pos = min((m.start() for p in pats for m in [p.search(text)] if m), default=None)
        if pos is None:
            continue
        key = (0 if city else 1, pos)
        if best is None or key < best[0]:
            best = (key, name, lat, lon)
    return best[1:] if best else None
