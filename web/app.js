// DÜNYA NABZI // OSINT  –  istemci v5 (performans mimarisi)
import { THREE, Globe } from './vendor/globe-bundle.js';
import * as SG from './vendor/satellite.js';

// ================================================================== sabitler
// shape: 0 nokta · 1 elmas · 2 deprem halkası · 3 üçgen · 4 halka · 5 uçak
const CATS = {
  catisma:  { ad: 'Çatışma',   renk: '#ff2d55', shape: 1 },
  deprem:   { ad: 'Deprem',    renk: '#ff8a3d', shape: 2 },
  yangin:   { ad: 'Yangın',    renk: '#ffc53d', shape: 3 },
  volkan:   { ad: 'Volkan',    renk: '#ff4fd8', shape: 3 },
  firtina:  { ad: 'Fırtına',   renk: '#38e1ff', shape: 4 },
  sel:      { ad: 'Sel',       renk: '#4d86ff', shape: 4 },
  heyelan:  { ad: 'Heyelan',   renk: '#c08b5c', shape: 3 },
  kuraklik: { ad: 'Kuraklık',  renk: '#d4b13f', shape: 4 },
  ucak:     { ad: 'Hava anomali', renk: '#ff7a1a', shape: 5 },
  deniz:    { ad: 'Deniz anomali', renk: '#0ea5e9', shape: 1 },
  kesinti:  { ad: 'İnternet kesintisi', renk: '#a78bfa', shape: 4 },
  gerilim:  { ad: 'Gerilim',   renk: '#f472b6', shape: 1 },
  protesto: { ad: 'Protesto',  renk: '#2dd4bf', shape: 0 },
  haber:    { ad: 'Haber',     renk: '#a5b4fc', shape: 0 },
  buz:      { ad: 'Buz',       renk: '#cfefff', shape: 0 },
  diger:    { ad: 'Diğer',     renk: '#9aa7b8', shape: 0 },
};
const AC = [{ ad: 'Sivil', renk: '#ffc61a' }, { ad: 'Askerî', renk: '#ff3355' }, { ad: 'Acil', renk: '#ff00d4' }];
const SHIP = {
  kargo: { ad: 'Kargo', renk: '#22c55e' }, tanker: { ad: 'Tanker', renk: '#ef4444' }, yolcu: { ad: 'Yolcu', renk: '#3b82f6' },
  balikci: { ad: 'Balıkçı', renk: '#fb923c' }, askeri: { ad: 'Askerî / kolluk', renk: '#e879f9' }, hizmet: { ad: 'Römorkör / hizmet', renk: '#22d3ee' },
  gezi: { ad: 'Yat / yelkenli', renk: '#c4b5fd' }, diger: { ad: 'Diğer / bilinmiyor', renk: '#94a3b8' },
};
const shipGroup = t => t >= 70 && t < 80 ? 'kargo' : t >= 80 && t < 90 ? 'tanker' : t >= 60 && t < 70 ? 'yolcu' : t === 30 ? 'balikci'
  : t === 35 || t === 55 ? 'askeri' : (t >= 31 && t <= 33) || (t >= 50 && t < 60) ? 'hizmet' : t === 36 || t === 37 ? 'gezi' : 'diger';
const MID = { 271: 'Türkiye', 272: 'Ukrayna', 273: 'Rusya', 237: 'Yunanistan', 239: 'Yunanistan', 240: 'Yunanistan', 241: 'Yunanistan', 209: 'Kıbrıs', 210: 'Kıbrıs', 212: 'Kıbrıs',
  215: 'Malta', 229: 'Malta', 248: 'Malta', 249: 'Malta', 256: 'Malta', 218: 'Almanya', 211: 'Almanya', 226: 'Fransa', 227: 'Fransa', 228: 'Fransa', 232: 'Birleşik Krallık', 233: 'Birleşik Krallık',
  235: 'Birleşik Krallık', 247: 'İtalya', 224: 'İspanya', 225: 'İspanya', 244: 'Hollanda', 245: 'Hollanda', 257: 'Norveç', 258: 'Norveç', 259: 'Norveç', 265: 'İsveç', 266: 'İsveç', 219: 'Danimarka',
  220: 'Danimarka', 230: 'Finlandiya', 261: 'Polonya', 275: 'Letonya', 276: 'Estonya', 277: 'Litvanya', 304: 'Antigua', 305: 'Antigua', 308: 'Bahamalar', 309: 'Bahamalar', 311: 'Bahamalar',
  338: 'ABD', 366: 'ABD', 367: 'ABD', 368: 'ABD', 369: 'ABD', 316: 'Kanada', 351: 'Panama', 352: 'Panama', 353: 'Panama', 354: 'Panama', 355: 'Panama', 356: 'Panama', 357: 'Panama',
  370: 'Panama', 371: 'Panama', 372: 'Panama', 373: 'Panama', 374: 'Panama', 412: 'Çin', 413: 'Çin', 414: 'Çin', 477: 'Hong Kong', 431: 'Japonya', 432: 'Japonya', 440: 'Güney Kore', 441: 'Güney Kore',
  419: 'Hindistan', 422: 'İran', 403: 'Suudi Arabistan', 470: 'BAE', 471: 'BAE', 466: 'Katar', 447: 'Kuveyt', 425: 'Irak', 428: 'İsrail', 450: 'Lübnan', 468: 'Suriye', 622: 'Mısır', 636: 'Liberya',
  637: 'Liberya', 538: 'Marshall Adaları', 518: 'Cook Adaları', 563: 'Singapur', 564: 'Singapur', 565: 'Singapur', 566: 'Singapur', 525: 'Endonezya', 533: 'Malezya', 548: 'Filipinler', 574: 'Vietnam',
  503: 'Avustralya', 512: 'Yeni Zelanda', 710: 'Brezilya', 701: 'Arjantin', 725: 'Şili', 345: 'Meksika', 214: 'Moldova', 213: 'Gürcistan', 423: 'Azerbaycan', 341: 'St Kitts', 667: 'Sierra Leone', 620: 'Komorlar' };
const flagOf = mid => MID[+mid] || ('MID ' + mid);
const VERIFY = { 'doğrulanmış': ['DOĞRULANMIŞ', '#22c55e'], 'kısmen doğrulanmış': ['2 KAYNAK', '#ffd60a'], 'tek kaynak': ['TEK KAYNAK', '#94a3b8'] };
const credCol = c => c >= 80 ? '#22c55e' : c >= 65 ? '#a3e635' : c >= 50 ? '#ffd60a' : '#ef4444';
const SEV = [[80, 'KRİTİK', '#ff2d55'], [55, 'YÜKSEK', '#ff8a3d'], [30, 'ORTA', '#ffd60a'], [0, 'DÜŞÜK', '#38e1ff']];
const MODES = [['live', 'Canlı'], ['sat', 'Uydu'], ['topo', 'Harita'], ['tac', 'Koyu'], ['night', 'Gece']];
const SPANS = [[6, '6 sa'], [24, '24 sa'], [72, '72 sa'], [168, '7 gün'], [0, 'Tümü']];
const REGIONS = [
  ['Orta Doğu', 31, 40, 1.15], ['Ukrayna cephesi', 48.5, 35, .75], ['Türkiye', 39, 35, .85],
  ['Sudan & Afrika Boynuzu', 11, 35, 1.3], ['Sahel', 15, 3, 1.3], ['Güney Asya', 25, 78, 1.4],
  ['Doğu Asya', 31, 121, 1.4], ['Avrupa', 50, 12, 1.3], ['Kuzey Amerika', 40, -98, 1.6],
  ['Latin Amerika', -12, -62, 1.8], ['Ateş Çemberi', 15, 145, 2.4], ['Dünya', 25, 30, 2.6],
];
// Anahtarsız Esri karoları (CARTO artık API anahtarı istiyor)
const ESRI = n => `https://server.arcgisonline.com/ArcGIS/rest/services/${n}/MapServer/tile/{z}/{y}/{x}`;
const esriFn = n => (x, y, l) => `https://server.arcgisonline.com/ArcGIS/rest/services/${n}/MapServer/tile/${l}/${y}/${x}`;
const TILES = { sat: esriFn('World_Imagery'), tac: esriFn('Canvas/World_Dark_Gray_Base'), topo: esriFn('World_Topo_Map') };
const ISO_FIX = { France: 'FR', Norway: 'NO', Kosovo: 'XK', 'N. Cyprus': 'CY', Somaliland: 'SO' };
const HOUR = 36e5;
const SHAPE_SVG = [
  c => `<circle cx="7" cy="7" r="4.5" fill="${c}" stroke="#000" stroke-opacity=".6"/>`,
  c => `<path d="M7 1.5 12.5 7 7 12.5 1.5 7Z" fill="${c}" stroke="#000" stroke-opacity=".6"/>`,
  c => `<circle cx="7" cy="7" r="2.4" fill="${c}"/><circle cx="7" cy="7" r="5.4" fill="none" stroke="${c}" stroke-width="1.6"/>`,
  c => `<path d="M7 1.8 12.6 11.8H1.4Z" fill="${c}" stroke="#000" stroke-opacity=".6"/>`,
  c => `<circle cx="7" cy="7" r="4.6" fill="none" stroke="${c}" stroke-width="2.2"/><circle cx="7" cy="7" r="1.6" fill="${c}"/>`,
  c => `<path d="M7 1 8 5.5 13 7.5 13 8.6 8 7.6 7.9 11 9.6 12.2 9.6 13 7 12.4 4.4 13 4.4 12.2 6.1 11 6 7.6 1 8.6 1 7.5 6 5.5Z" fill="${c}"/>`,
];
const shipSvg = c => `<span class="shape"><svg viewBox="0 0 14 14"><path d="M7 1 10 5V12.5H4V5Z" fill="${c}" stroke="#000" stroke-opacity=".5"/></svg></span>`;
const shapeSvg = (s, c) => `<span class="shape"><svg viewBox="0 0 14 14">${SHAPE_SVG[s](c)}</svg></span>`;

// ================================================================== yardımcılar
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cat = e => CATS[e.cat] || CATS.diger;
const sevOf = s => SEV.find(x => s >= x[0]);
const rgba = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`;
const pad = n => String(n).padStart(2, '0');
const nf = n => Math.round(n).toLocaleString('tr-TR');
const ago = t => { const m = Math.max(0, (Date.now() - t) / 6e4); if (m < 60) return Math.round(m) + ' dk'; const h = m / 60; if (h < 48) return Math.round(h) + ' sa'; return Math.round(h / 24) + ' gün'; };
const utcStr = t => { const d = new Date(t); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}Z`; };
const dms = (v, pos, neg) => { const a = Math.abs(v), d = Math.floor(a), m = Math.floor((a - d) * 60), s = ((a - d) * 60 - m) * 60; return `${d}°${pad(m)}′${s.toFixed(1).padStart(4, '0')}″${v >= 0 ? pos : neg}`; };
const fmtLL = (lat, lon) => `${Math.abs(lat).toFixed(4)}°${lat >= 0 ? 'K' : 'G'} ${Math.abs(lon).toFixed(4)}°${lon >= 0 ? 'D' : 'B'}`;
const km = (a, b, c, d) => { const p = Math.PI / 180, x = Math.sin((c - a) * p / 2) ** 2 + Math.cos(a * p) * Math.cos(c * p) * Math.sin((d - b) * p / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const ls = (k, d) => { try { const v = localStorage.getItem('dn_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem('dn_' + k, JSON.stringify(v)); } catch { } };
const toast = msg => { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2000); };
const bootlog = s => { $('bootlog').textContent += '\n> ' + s; };
// ---- çeviri: sunucu arka planda çevirir; ekranda çevrilmemiş kalan metinleri tarayıcı hemen ister
const TRC = new Map(), trQueue = new Set();
const TR_RE = /[ğışĞİŞ]/, TR_W = /(^|\s)(ve|bir|ile|için|olarak|dedi|oldu|sonra|yeni|açıkladı)(?=\s|$)/gi;
const isTurkish = t => TR_RE.test(t) || (t.match(TR_W) || []).length >= 2;
function trText(t) {
  if (!t || S.lang !== 'tr') return t;
  const c = TRC.get(t); if (c) return c;
  if (t.length > 3 && !isTurkish(t) && /\p{L}{3}/u.test(t)) { trQueue.add(t); clearTimeout(trText.h); trText.h = setTimeout(flushTr, 250); }
  return t;
}
async function flushTr() {
  const batch = [...trQueue].slice(0, 40); batch.forEach(t => trQueue.delete(t));
  if (!batch.length) return;
  try {
    const r = await (await fetch('/api/translate', { method: 'POST', body: JSON.stringify({ texts: batch }) })).json();
    const map = new Map();
    (r.tr || []).forEach((t, i) => { if (t && t !== batch[i]) { TRC.set(batch[i], t); map.set(batch[i], t); } else TRC.set(batch[i], batch[i]); });
    if (map.size) swapTexts(map);
  } catch { batch.forEach(t => TRC.delete(t)); }
  if (trQueue.size) setTimeout(flushTr, 400);
}
// ekrandaki aynı metinleri yerinde değiştir (listeyi/paneli baştan çizmeden)
function swapTexts(map) {
  for (const root of ['list', 'dbody', 'ncards', 'tick', 'tip', 'brief']) {
    const el = document.getElementById(root); if (!el) continue;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) { const t = map.get(n.nodeValue.trim()); if (t) n.nodeValue = n.nodeValue.replace(n.nodeValue.trim(), t); }
  }
  const L = document.getElementById('list'); if (L) L.__h = null;
}
const placeName = e => (e.prec === 'ülke' || !e.place) ? (e.cname || e.place) : e.place;
const T = e => (S.lang === 'en' && e.orig) ? e.orig : e.orig ? e.title : trText(e.title);
const INFO = e => (S.lang === 'en' && e.info_orig) ? e.info_orig : e.info_orig ? e.info : trText(e.info);
const acName = p => p[1] || p[11] || p[0].toUpperCase();

// ================================================================== durum
const S = {
  ev: [], status: {}, flStatus: {}, updated: 0,
  off: new Set(ls('off', [])), acOff: new Set(ls('acOff', [])),
  layers: Object.assign({ countries: true, heat: false, flights: true, clouds: true }, ls('layers', {})),
  mode: ls('mode', 'live'), span: ls('span', 72), lang: ls('lang', 'tr'), minSev: 0, q: '',
  country: null, hours: null, sel: null, selAc: null, tab: 'feed',
  pins: new Map(ls('pins', [])), ac: [], acMap: new Map(), acT: 0, area: null, focus: null, vis: [], scores: new Map(),
  sh: [], shMap: new Map(), selSh: null, shOff: new Set(ls('shOff', [])), shStatus: null, clusters: [],
};
S.layers = Object.assign({ ships: true }, S.layers);
let is2D = ls('view', '3d') === '2d', map2d = null, map2dReady = false, shTimer = null, shVer = 0;
let hd = false, dayNight = null, clouds = null, flTimer = null, flLoading = false, evTimer = null, evVer = '', flVer = 0, flCov = null, flNow = 0;
S.follow = false;
const hasAc = () => S.ac.length > 0;
const savePins = () => lsSet('pins', [...S.pins]);

// ================================================================== küre
bootlog('3D motor yükleniyor');
const world = new Globe($('globe'), { animateIn: true })
  .backgroundImageUrl('img/night-sky.png')
  .showAtmosphere(true).atmosphereColor('#3d9bff').atmosphereAltitude(.19)
  .globeTileEngineMaxLevel(18)
  .enablePointerInteraction(false)
  .pathPoints('track').pathPointLat(p => p[0]).pathPointLng(p => p[1]).pathPointAlt(d => d.kind === 'area' ? .0008 : .004)
  .pathColor(d => d.kind === 'zone' ? ['rgba(255,214,10,.8)', 'rgba(255,214,10,.8)'] : d.kind === 'area' ? ['rgba(56,225,255,.55)', 'rgba(56,225,255,.55)'] : ['rgba(56,225,255,.05)', 'rgba(56,225,255,.9)'])
  .pathStroke(d => d.kind === 'area' ? .6 : 1.4)
  .pathDashLength(d => d.kind === 'area' || d.kind === 'zone' ? .012 : .04).pathDashGap(d => d.kind === 'area' ? .008 : .008)
  .pathDashAnimateTime(d => d.kind === 'area' ? 40000 : 10000).pathTransitionDuration(0)
  .heatmapPointLat('lat').heatmapPointLng('lon').heatmapPointWeight(e => e.sev / 100)
  .heatmapBandwidth(1.4).heatmapColorSaturation(2.2).heatmapBaseAltitude(.002).heatmapTopAltitude(.04)
  .polygonCapColor(f => f.__cap).polygonSideColor(() => 'rgba(0,0,0,0)').polygonStrokeColor(f => f.__stroke)
  .polygonAltitude(f => f.__alt).polygonCapCurvatureResolution(3).polygonsTransitionDuration(0)
  .htmlLat('lat').htmlLng('lon').htmlAltitude(.002).htmlTransitionDuration(0)
  .htmlElement(d => { const w = document.createElement('div'), el = document.createElement('div'); el.className = 'hl'; el.innerHTML = `${esc(d.name.toLocaleUpperCase('tr-TR'))}<em>${Math.round(d.s)}</em>`; w.appendChild(el); w.style.pointerEvents = 'none'; return w; })
  .onZoom(pov => { if (dayNight) dayNight.uniforms.globeRotation.value.set(pov.lng, pov.lat); hud(pov); hdCheck(pov); osmSoon(); });

world.pointOfView({ lat: 32, lng: 38, altitude: 2.4 });
const ctl = world.controls();
ctl.autoRotate = true; ctl.autoRotateSpeed = .25; ctl.enableDamping = true; ctl.dampingFactor = .08;
ctl.addEventListener('start', () => { ctl.autoRotate = false; });
const renderer = world.renderer(), camera = world.camera(), scene = world.scene();
renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
addEventListener('resize', () => { world.width(innerWidth).height(innerHeight); markU.uAspect.value = innerWidth / innerHeight; });

// ---------- gece / gündüz shader'ı (gerçek güneş konumu)
const VERT = `varying vec3 vN; varying vec2 vUv;
void main(){ vN = normalize(normalMatrix * normal); vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const SUN = `#define PI 3.141592653589793
uniform vec2 sunPosition; uniform vec2 globeRotation;
float rad(float a){ return a*PI/180.0; }
vec3 p2c(vec2 c){ float th = rad(90.0-c.x), ph = rad(90.0-c.y); return vec3(sin(ph)*cos(th), cos(ph), sin(ph)*sin(th)); }
vec3 sunDir(){ float lo = rad(globeRotation.x), la = -rad(globeRotation.y);
  mat3 rx = mat3(1,0,0, 0,cos(la),-sin(la), 0,sin(la),cos(la));
  mat3 ry = mat3(cos(lo),0,sin(lo), 0,1,0, -sin(lo),0,cos(lo));
  return normalize(rx * ry * p2c(sunPosition)); }`;
const FRAG = `${SUN}
uniform sampler2D dayT; uniform sampler2D nightT; uniform sampler2D waterT; uniform float forceNight;
varying vec3 vN; varying vec2 vUv;
void main(){
  vec3 n = normalize(vN), s = sunDir();
  float i = dot(n, s);
  float b = smoothstep(-0.12, 0.16, i) * (1.0 - forceNight);
  vec3 day = texture2D(dayT, vUv).rgb * 1.08;
  vec3 night = texture2D(nightT, vUv).rgb * 1.35 + vec3(0.004, 0.008, 0.02);
  vec3 col = mix(night, day * (0.35 + 0.65 * smoothstep(-0.05, 0.5, i)), b);
  col += vec3(0.32, 0.12, 0.03) * exp(-pow(i * 7.0, 2.0)) * (1.0 - forceNight) * 0.45;
  float w = texture2D(waterT, vUv).r;
  vec3 h = normalize(s + vec3(0.0, 0.0, 1.0));
  col += vec3(1.0, 0.92, 0.75) * pow(max(dot(n, h), 0.0), 55.0) * w * b * 0.55;
  col += vec3(0.15, 0.35, 0.7) * pow(1.0 - max(n.z, 0.0), 3.0) * 0.25 * (0.3 + 0.7 * b);
  gl_FragColor = vec4(col, 1.0);
}`;
const CLOUD_FRAG = `${SUN}
uniform sampler2D cloudT; uniform float forceNight; varying vec3 vN; varying vec2 vUv;
void main(){
  vec4 c = texture2D(cloudT, vUv);
  float b = smoothstep(-0.15, 0.2, dot(normalize(vN), sunDir())) * (1.0 - forceNight);
  gl_FragColor = vec4(vec3(mix(0.05, 1.0, b)), c.a * mix(0.1, 0.8, b));
}`;

function sunPos(t = Date.now()) { // NOAA yaklaşımı: güneşin tepede olduğu nokta
  const d = new Date(t), doy = (t - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5;
  const hr = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
  const g = 2 * Math.PI / 365 * (doy - 1 + (hr - 12) / 24);
  const eot = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  return [((-15 * (hr - 12) - eot / 4 + 540) % 360) - 180, dec * 180 / Math.PI];
}

async function initTextures() {
  const L = new THREE.TextureLoader();
  const [day, night, water] = await Promise.all(['img/earth-blue-marble.jpg', 'img/earth-night.jpg', 'img/earth-water.png'].map(u => L.loadAsync(u)));
  const aniso = renderer.capabilities.getMaxAnisotropy();
  [day, night].forEach(t => { t.anisotropy = aniso; });
  const pov = world.pointOfView();
  dayNight = new THREE.ShaderMaterial({
    uniforms: {
      dayT: { value: day }, nightT: { value: night }, waterT: { value: water }, forceNight: { value: 0 },
      sunPosition: { value: new THREE.Vector2(...sunPos()) }, globeRotation: { value: new THREE.Vector2(pov.lng, pov.lat) },
    },
    vertexShader: VERT, fragmentShader: FRAG,
  });
  bootlog('uydu dokuları yüklendi · güneş konumu hesaplandı');
  applyMode();
  L.load('img/clouds.png', tex => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { cloudT: { value: tex }, forceNight: dayNight.uniforms.forceNight, sunPosition: dayNight.uniforms.sunPosition, globeRotation: dayNight.uniforms.globeRotation },
      vertexShader: VERT, fragmentShader: CLOUD_FRAG, transparent: true, depthWrite: false,
    });
    clouds = new THREE.Mesh(new THREE.SphereGeometry(world.getGlobeRadius() * 1.006, 96, 96), mat);
    clouds.renderOrder = 1;
    scene.add(clouds); applyMode();
    (function spin() { clouds.rotation.y += 0.00005; requestAnimationFrame(spin); })();
  });
  setInterval(() => dayNight.uniforms.sunPosition.value.set(...sunPos()), 30000);
}

// Yakınlaşınca (irtifa < ~3500 km) otomatik yüksek çözünürlüklü karolara geç
function hdCheck(pov = world.pointOfView()) {
  const want = pov.altitude < (hd ? .62 : .5);
  if (want !== hd) { hd = want; applyMode(); }
}
function applyMode() {
  const m = S.mode;
  const tile = m === 'sat' ? TILES.sat : m === 'tac' ? TILES.tac : m === 'topo' ? TILES.topo : hd ? (m === 'night' ? TILES.tac : TILES.sat) : null;
  if (tile) { if (world.globeTileEngineUrl() !== tile) world.globeTileEngineUrl(tile); }
  else { world.globeTileEngineUrl(null); if (dayNight) { dayNight.uniforms.forceNight.value = m === 'night' ? 1 : 0; world.globeMaterial(dayNight); } }
  world.showGraticules(m === 'tac');
  world.atmosphereColor(m === 'tac' ? '#1c6b8f' : '#3d9bff');
  if (clouds) clouds.visible = S.layers.clouds && !tile;
  if (borders) { borders.material.opacity = m === 'tac' || tile ? .55 : .22; borders.material.color.set(m === 'tac' || tile ? '#7fd3ff' : '#b4d8ff'); }
  $('modes').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
  hud();
  if (map2dReady) apply2DMode();
}

// ================================================================== kamera (2D ve 3D ortak)
const altToZoom = a => Math.max(1, Math.min(17, Math.log2(2.4 / Math.max(a, .002)) + 1.4));
const zoomToAlt = z => 2.4 / 2 ** (z - 1.4);
function view() {
  if (is2D && map2d) { const c = map2d.getCenter(); return { lat: c.lat, lng: c.lng, altitude: zoomToAlt(map2d.getZoom()) }; }
  return world.pointOfView();
}
function flyTo(lat, lng, altitude, ms = 1000) {
  ctl.autoRotate = false;
  if (is2D && map2d) map2d.flyTo({ center: [lng, lat], zoom: altToZoom(altitude), duration: ms, essential: true });
  else world.pointOfView({ lat, lng, altitude }, ms);
}

// ================================================================== işaretçi motoru
// Tek draw call ile binlerce ikon. Uçaklar kalıcı GPU tamponunda; sadece değişenler yazılır,
// konumları her karede GPU'da hız + rotaya göre ilerletilir (dead-reckoning).
const BASE_T = Date.now(), D2R = Math.PI / 180, GR = world.getGlobeRadius();
const MARK_VERT = `
attribute vec3 color; attribute float size; attribute float shape; attribute float pulse; attribute float heading;
attribute float speed; attribute float t0; attribute vec3 p0; attribute float tu;
uniform float uPR; uniform float uScale; uniform float uAspect; uniform float uNow; uniform float uSel;
varying vec3 vColor; varying float vShape; varying float vPulse; varying float vRot; varying float vSel; varying float vSeed; varying float vAge;
void main(){
  vec3 wp = position; float R = length(wp); vec3 n = wp / R;
  vec3 north = normalize(vec3(0.0, 1.0, 0.0) - n * n.y);
  float h = radians(heading);
  if (speed > 2.0) {
    float dt = clamp(uNow - t0, 0.0, 1500.0);
    float ang = speed * 0.514444 * dt / 6371000.0;
    vec3 east = cross(north, n);
    n = normalize(n * cos(ang) + (north * cos(h) + east * sin(h)) * sin(ang));
    wp = n * R;
    north = normalize(vec3(0.0, 1.0, 0.0) - n * n.y);
  }
  float bf = clamp((uNow - tu) / 1.8, 0.0, 1.0);
  if (bf < 1.0) {               // yeni veri geldiğinde eski konumdan yumuşak geçiş (sıçrama yok)
    bf = bf * bf * (3.0 - 2.0 * bf);
    n = normalize(mix(normalize(p0), n, bf));
    wp = n * R;
    north = normalize(vec3(0.0, 1.0, 0.0) - n * n.y);
  }
  float sel = abs(float(gl_VertexID) - uSel) < 0.5 ? 1.0 : 0.0;
  float facing = dot(n, normalize(cameraPosition - wp));
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  float s = size * uPR * uScale * (pulse > 0.5 ? 2.4 : 1.0) * (sel > 0.5 ? 1.9 : 1.0);
  gl_PointSize = (facing < 0.01 || size < 0.5) ? 0.0 : s;
  vec4 p2 = projectionMatrix * viewMatrix * vec4(wp + north * 0.3, 1.0);
  vec2 a = gl_Position.xy / gl_Position.w, b = p2.xy / p2.w;
  vRot = atan(b.y - a.y, (b.x - a.x) * uAspect) - h - 1.5707963;
  vColor = color; vShape = shape; vPulse = pulse; vSel = sel; vSeed = fract(position.x * 0.137 + position.z * 0.071);
  vAge = speed > 2.0 ? clamp((uNow - t0 - 120.0) / 480.0, 0.0, 1.0) : 0.0;
}`;
const MARK_FRAG = `
uniform float uTime;
varying vec3 vColor; varying float vShape; varying float vPulse; varying float vRot; varying float vSel; varying float vSeed; varying float vAge;
float box(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float tri(vec2 p, float r){ const float k = 1.7320508; p.x = abs(p.x) - r; p.y = p.y + r / k;
  if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.0; p.x -= clamp(p.x, -2.0 * r, 0.0); return -length(p) * sign(p.y); }
void main(){
  vec2 p0 = vec2(gl_PointCoord.x * 2.0 - 1.0, 1.0 - gl_PointCoord.y * 2.0);
  float shp = vShape, ringF = 0.0;
  if (shp > 9.5) { shp -= 10.0; ringF = 1.0; }   // küme: beyaz halka
  vec2 p = p0 * (vPulse > 0.5 ? 2.4 : 1.0) * (vSel > 0.5 ? 1.9 : 1.0) * (ringF > 0.5 ? 1.35 : 1.0);
  float r = length(p), d;
  if (shp < 0.5)      d = r - 0.55;
  else if (shp < 1.5) d = (abs(p.x) + abs(p.y) - 0.78) * 0.7071;
  else if (shp < 2.5) d = min(r - 0.3, abs(r - 0.7) - 0.11);
  else if (shp < 3.5) d = tri(p + vec2(0.0, 0.12), 0.62);
  else if (shp < 4.5) d = min(abs(r - 0.55) - 0.14, r - 0.16);
  else if (shp > 6.5) {   // uydu: gövde + güneş panelleri
    d = min(box(p, vec2(0.22, 0.22)), box(p, vec2(0.92, 0.13)) ) ;
    d = min(d, max(box(p, vec2(0.92, 0.13)), -box(p, vec2(0.36, 0.2))) );
  }
  else if (shp > 5.5) {   // gemi: sivri pruvalı gövde
    float c = cos(vRot), s = sin(vRot);
    vec2 q = vec2(c * p.x + s * p.y, -s * p.x + c * p.y);
    d = max(box(q - vec2(0.0, -0.1), vec2(0.3, 0.72)), (q.y - 0.3) + abs(q.x) * 1.8 - 0.55);
  }
  else {
    float c = cos(vRot), s = sin(vRot);
    vec2 q = vec2(c * p.x + s * p.y, -s * p.x + c * p.y);
    float body = box(q - vec2(0.0, 0.02), vec2(0.1, 0.84));
    float wing = box(vec2(q.x, q.y - 0.12 + abs(q.x) * 0.5), vec2(0.86, 0.09));
    float tail = box(vec2(q.x, q.y + 0.72 + abs(q.x) * 0.35), vec2(0.36, 0.065));
    d = min(body, min(wing, tail)) - 0.02;
  }
  float aa = fwidth(d) * 1.2 + 0.01;
  float fill = smoothstep(aa, -aa, d);
  float border = smoothstep(0.2 + aa, 0.07, d);
  vec3 col = mix(vec3(0.02, 0.03, 0.05), vColor, fill);
  col = mix(col, vec3(1.0), fill * smoothstep(0.24, 0.0, r) * 0.45 * step(shp, 1.5));
  float a = max(fill, border * 0.75);
  if (shp > 6.5 && shp < 7.5) {          // uydu: parlak çekirdek + hafif hale, yıldızlardan ayrılsın
    col = mix(col, vec3(1.0), fill * smoothstep(0.3, 0.0, r) * 0.7);
    float halo = exp(-r * r * 2.2) * 0.45;
    if (halo > a) { col = mix(vColor, col, a / max(halo, 0.001)); a = halo; }
  }
  if (ringF > 0.5) {
    float rr = length(p0), rg = smoothstep(0.07, 0.0, abs(rr - 0.86));
    if (rg > a * 0.6) { col = mix(col, vec3(1.0), rg); a = max(a, rg * 0.95); }
  }
  if (vPulse > 0.5) {
    float ph = fract(uTime * 0.5 + vSeed), rr = length(p0);
    float ring = smoothstep(0.045, 0.0, abs(rr - ph * 0.98)) * (1.0 - ph);
    if (ring > a) { col = vColor; a = ring * 0.95; }
  }
  if (vSel > 0.5) {
    float rr = length(p0);
    float sr = smoothstep(0.05, 0.0, abs(rr - 0.9)) + smoothstep(0.05, 0.0, abs(rr - 0.75 - 0.08 * sin(uTime * 4.0))) * 0.8;
    if (sr > a * 0.5) { col = vec3(1.0); a = max(a, sr); }
  }
  a *= 1.0 - vAge * 0.55 * (1.0 - vSel);   // eski sinyal: tahmini konum, soluk
  if (a < 0.02) discard;
  gl_FragColor = vec4(col, a);
}`;
const markU = { uTime: { value: 0 }, uNow: { value: 0 }, uPR: { value: renderer.getPixelRatio() }, uScale: { value: 1 }, uAspect: { value: innerWidth / innerHeight } };
const ATTRS = { position: 3, color: 3, size: 1, shape: 1, pulse: 1, heading: 1, speed: 1, t0: 1, p0: 3, tu: 1 };
function makeLayer(order) {
  const u = { ...markU, uSel: { value: -1 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: MARK_VERT, fragmentShader: MARK_FRAG, transparent: true, depthWrite: false, depthTest: false });
  const pts = new THREE.Points(new THREE.BufferGeometry(), mat);
  pts.frustumCulled = false; pts.renderOrder = order;
  scene.add(pts);
  return { pts, u, cap: 0, hi: 0, buf: {}, items: [] };
}
function allocLayer(L, cap) {
  const old = L.buf, g = new THREE.BufferGeometry();
  for (const [k, n] of Object.entries(ATTRS)) {
    const a = new Float32Array(cap * n);
    if (old[k]) a.set(old[k].subarray(0, Math.min(old[k].length, a.length)));
    L.buf[k] = a;
    const ba = new THREE.BufferAttribute(a, n); ba.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(k, ba);
  }
  L.pts.geometry.dispose(); L.pts.geometry = g; L.cap = cap;
}
function setXYZ(arr, o, lat, lon, alt) {
  const phi = (90 - lat) * D2R, th = (90 - lon) * D2R, r = GR * (1 + alt), sp = Math.sin(phi);
  arr[o] = r * sp * Math.cos(th); arr[o + 1] = r * Math.cos(phi); arr[o + 2] = r * sp * Math.sin(th);
}
const col3 = new THREE.Color();
function writeSlot(L, i, a) {
  const B = L.buf;
  setXYZ(B.position, i * 3, a.lat, a.lon, a.alt);
  col3.set(a.color); B.color[i * 3] = col3.r; B.color[i * 3 + 1] = col3.g; B.color[i * 3 + 2] = col3.b;
  B.size[i] = a.size; B.shape[i] = a.shape; B.pulse[i] = a.pulse ? 1 : 0; B.heading[i] = a.heading || 0; B.speed[i] = a.speed || 0; B.t0[i] = a.t0 || 0;
  B.p0[i * 3] = B.position[i * 3]; B.p0[i * 3 + 1] = B.position[i * 3 + 1]; B.p0[i * 3 + 2] = B.position[i * 3 + 2]; B.tu[i] = -1e6;
}
// slotun şu an ekranda çizildiği konum (GPU formülünün aynısı) → out[0..2]
function slotXYZ(L, i, now, out) {
  const B = L.buf, P = B.position;
  let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
  const R = Math.hypot(x, y, z);
  let nx = x / R, ny = y / R, nz = z / R;
  if (B.speed[i] > 2) {
    let ux = -nx * ny, uy = 1 - ny * ny, uz = -nz * ny; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const ex = uy * nz - uz * ny, ey = uz * nx - ux * nz, ez = ux * ny - uy * nx;
    const h = B.heading[i] * D2R, ang = B.speed[i] * .514444 * Math.min(1500, Math.max(0, now - B.t0[i])) / 6371000, c = Math.cos(ang), sn = Math.sin(ang);
    const dx = ux * Math.cos(h) + ex * Math.sin(h), dy = uy * Math.cos(h) + ey * Math.sin(h), dz = uz * Math.cos(h) + ez * Math.sin(h);
    nx = nx * c + dx * sn; ny = ny * c + dy * sn; nz = nz * c + dz * sn;
  }
  let bf = Math.min(1, Math.max(0, (now - B.tu[i]) / 1.8));
  if (bf < 1) {
    bf = bf * bf * (3 - 2 * bf);
    const q = B.p0, ql = Math.hypot(q[i * 3], q[i * 3 + 1], q[i * 3 + 2]);
    nx = q[i * 3] / ql * (1 - bf) + nx * bf; ny = q[i * 3 + 1] / ql * (1 - bf) + ny * bf; nz = q[i * 3 + 2] / ql * (1 - bf) + nz * bf;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
  }
  out[0] = nx * R; out[1] = ny * R; out[2] = nz * R;
  return out;
}
function flush(L) {
  if (!L.cap) return;
  const g = L.pts.geometry;
  for (const k in ATTRS) g.attributes[k].needsUpdate = true;
  g.setDrawRange(0, L.hi);
}
// ---------- olay katmanı (filtre değişince yeniden yazılır; birkaç bin öğe)
const evLayer = makeLayer(10), acLayer = makeLayer(9), shLayer = makeLayer(8);
allocLayer(evLayer, 2048); allocLayer(acLayer, 4096); allocLayer(shLayer, 4096);
const evSize = e => e.cat === 'deprem' ? 7 + Math.max(0, e.mag - 2.5) * 2.6 : (e.cat === 'haber' || e.cat === 'protesto') ? 7 : 8 + e.sev / 100 * 9;
const EV_ALT = .0006;
// aynı konumdaki olaylar tek işarette toplanır (rastgele kaydırma yok)
function clusters() {
  const m = new Map();
  for (const e of S.vis) {
    const k = e.lat.toFixed(2) + ',' + e.lon.toFixed(2);
    let c = m.get(k); if (!c) m.set(k, c = { lat: e.lat, lon: e.lon, items: [], lead: e });
    c.items.push(e); if (e.sev > c.lead.sev) c.lead = e;
  }
  return [...m.values()].sort((a, b) => a.lead.sev - b.lead.sev);
}
function drawMarkers() {
  const now = Date.now(), cl = S.clusters = clusters();
  if (cl.length > evLayer.cap) allocLayer(evLayer, Math.ceil(cl.length * 1.5) + 64);
  cl.forEach((c, i) => {
    const e = c.lead, n = c.items.length;
    writeSlot(evLayer, i, { lat: c.lat, lon: c.lon, alt: EV_ALT, color: cat(e).renk, size: evSize(e) + (n > 1 ? Math.min(9, Math.log2(n) * 3) : 0),
      shape: cat(e).shape + (n > 1 ? 10 : 0), pulse: e.sev >= 75 && now - e.t < 12 * HOUR });
  });
  evLayer.items = cl; evLayer.hi = cl.length;
  evLayer.u.uSel.value = S.sel ? cl.findIndex(c => c.items.includes(S.sel)) : -1;
  flush(evLayer);
  if (is2D) draw2DEvents();
}
// ---------- uçak ve gemi katmanları (kalıcı slotlar; sadece değişenler yazılır, yumuşak geçişle)
const AC_SLOT = new Map(), AC_FREE = [], SH_SLOT = new Map(), SH_FREE = [];
const acAlt = r => .0003 + Math.min(r[5], 14000) / 6371000;
const acAttr = r => ({
  lat: r[3], lon: r[4], alt: acAlt(r), color: AC[r[9]].renk, shape: 5, heading: r[7], pulse: r[9] === 2,
  size: !S.layers.flights || S.acOff.has(r[9]) ? 0 : r[9] === 0 ? 14 : r[9] === 1 ? 19 : 22, speed: r[6], t0: (r[14] - BASE_T) / 1000,
});
const shAttr = r => { const g = shipGroup(r[7]);
  return { lat: r[2], lon: r[3], alt: .00025, color: SHIP[g].renk, shape: 6, heading: r[6], pulse: false,
    size: !S.layers.ships || S.shOff.has(g) ? 0 : r[4] < .5 ? 8 : 12 + Math.min(6, (r[12] || 0) / 60), speed: r[4] >= .5 ? r[4] : 0, t0: (r[8] - BASE_T) / 1000 }; };
const tmp3 = [0, 0, 0];
function applyDelta(L, SLOT, FREE, map, rows, rm, full, attr) {
  const now = markU.uNow.value;
  if (full) { SLOT.clear(); FREE.length = 0; map.clear(); L.hi = 0; L.items = []; }
  for (const h of rm) {
    const i = SLOT.get(h); if (i == null) continue;
    L.buf.size[i] = 0; L.items[i] = null; SLOT.delete(h); FREE.push(i); map.delete(h);
  }
  for (const r of rows) {
    let i = SLOT.get(r[0]), had = i != null;
    if (had) slotXYZ(L, i, now, tmp3);
    else {
      i = FREE.length ? FREE.pop() : L.hi++;
      if (i >= L.cap) allocLayer(L, Math.max(4096, Math.ceil(L.hi * 1.5)));
      SLOT.set(r[0], i);
    }
    L.items[i] = r; map.set(r[0], r); writeSlot(L, i, attr(r));
    if (had && !full) { L.buf.p0.set(tmp3, i * 3); L.buf.tu[i] = now; }
  }
  flush(L);
}
function acApply(rows, rm, full) {
  applyDelta(acLayer, AC_SLOT, AC_FREE, S.acMap, rows, rm, full, acAttr);
  S.ac = [...S.acMap.values()];
  if (S.selAc) { S.selAc = S.acMap.get(S.selAc[0]) || S.selAc; acLayer.u.uSel.value = AC_SLOT.get(S.selAc[0]) ?? -1; }
}
function shApply(rows, rm, full) {
  applyDelta(shLayer, SH_SLOT, SH_FREE, S.shMap, rows, rm, full, shAttr);
  S.sh = [...S.shMap.values()];
  if (S.selSh) { S.selSh = S.shMap.get(S.selSh[0]) || S.selSh; shLayer.u.uSel.value = SH_SLOT.get(S.selSh[0]) ?? -1; }
}
function refreshAcSizes() { // katman / filtre değişince
  for (const [L, attr, sel, SLOT] of [[acLayer, acAttr, S.selAc, AC_SLOT], [shLayer, shAttr, S.selSh, SH_SLOT]]) {
    for (let i = 0; i < L.hi; i++) { const r = L.items[i]; L.buf.size[i] = r ? attr(r).size : 0; }
    L.u.uSel.value = sel ? SLOT.get(sel[0]) ?? -1 : -1;
    flush(L);
  }
}
// anlık konum (GPU ile aynı formül)
function acNow(p) {
  const sp = p[6]; if (sp < 2) return [p[3], p[4]];
  const dt = Math.min(1500, Math.max(0, (Date.now() - p[14]) / 1000)), d = sp * .514444 * dt / 6371000;
  const f1 = p[3] * D2R, l1 = p[4] * D2R, th = p[7] * D2R;
  const f2 = Math.asin(Math.sin(f1) * Math.cos(d) + Math.cos(f1) * Math.sin(d) * Math.cos(th));
  const l2 = l1 + Math.atan2(Math.sin(th) * Math.sin(d) * Math.cos(f1), Math.cos(d) - Math.sin(f1) * Math.sin(f2));
  return [f2 / D2R, ((l2 / D2R + 540) % 360) - 180];
}
// ---------- seçili uçağın izi
const trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#38e1ff', transparent: true, opacity: .85 }));
trail.renderOrder = 8; trail.frustumCulled = false; scene.add(trail);
let trailPts = [];
async function loadTrail() {
  if (!S.selAc) { trailPts = []; return; }
  try { trailPts = (await (await fetch('/api/track?hex=' + S.selAc[0])).json()).pts || []; } catch { trailPts = []; }
}
function drawTrail() {
  if (!S.selAc || !trailPts.length) { trail.visible = false; return; }
  const [la, lo] = acNow(S.selAc), pts = trailPts.concat([[la, lo, S.selAc[5]]]);
  const a = new Float32Array(pts.length * 3);
  pts.forEach((p, i) => setXYZ(a, i * 3, p[0], p[1], .0003 + Math.min(p[2], 14000) / 6371000));
  trail.geometry.dispose(); trail.geometry = new THREE.BufferGeometry(); trail.geometry.setAttribute('position', new THREE.BufferAttribute(a, 3));
  trail.visible = true;
}
let frameN = 0;
(function tick(t) {
  markU.uTime.value = t / 1000;
  markU.uNow.value = (Date.now() - BASE_T) / 1000;
  const alt = world.pointOfView().altitude;
  markU.uScale.value = Math.max(.8, Math.min(1.25, 1.35 - alt * .2));
  if (++frameN % 30 === 0) {
    if (S.selAc) drawTrail();
    if (S.follow && S.selAc) { const [la, lo] = acNow(S.selAc); if (is2D && map2d) map2d.easeTo({ center: [lo, la], duration: 450 }); else world.pointOfView({ lat: la, lng: lo, altitude: alt }, 450); }
  }
  requestAnimationFrame(tick);
})(0);

// ---------- seçme: imlece en yakın ikon (geniş tıklama alanı, sıfır bellek ayırma)
const v3 = new THREE.Vector3();
function pickEvents(mx, my, rect, cam, sc, L = evLayer, minR = 14) {
  const P = L.buf.position, Z = L.buf.size;
  let best = null, bd = Infinity;
  for (let i = L.hi - 1; i >= 0; i--) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    if (x * (cam.x - x) + y * (cam.y - y) + z * (cam.z - z) <= 0) continue;
    v3.set(x, y, z).project(camera);
    const dx = (v3.x + 1) / 2 * rect.width + rect.left - mx, dy = (1 - v3.y) / 2 * rect.height + rect.top - my;
    const rad = Math.max(minR, Z[i] * sc / 2 + 7), dd = dx * dx + dy * dy;
    if (dd < rad * rad && dd < bd) { bd = dd; best = L.items[i]; }
  }
  return best;
}
function pickMoving(L, mx, my, rect, cam, sc) {
  const Z = L.buf.size, now = markU.uNow.value;
  let best = null, bd = Infinity;
  for (let i = L.hi - 1; i >= 0; i--) {
    if (!Z[i]) continue;
    const [x, y, z] = slotXYZ(L, i, now, tmp3);
    if (x * (cam.x - x) + y * (cam.y - y) + z * (cam.z - z) <= 0) continue;
    v3.set(x, y, z).project(camera);
    const dx = (v3.x + 1) / 2 * rect.width + rect.left - mx, dy = (1 - v3.y) / 2 * rect.height + rect.top - my;
    const dd = dx * dx + dy * dy, rad = Math.max(12, Z[i] * sc / 2 + 5);
    if (dd < rad * rad && dd < bd) { bd = dd; best = L.items[i]; }
  }
  return best;
}
function pickAt(mx, my) {
  const rect = renderer.domElement.getBoundingClientRect(), cam = camera.position, sc = markU.uScale.value;
  const st = S.layers.sats && satLayer.hi && pickMoving(satLayer, mx, my, rect, cam, sc); if (st) return { sat: st };
  const e = pickEvents(mx, my, rect, cam, sc); if (e) return { e };
  const inf = infraLayer.hi && pickEvents(mx, my, rect, cam, sc, infraLayer, 12); if (inf) return { inf };
  const p = pickMoving(acLayer, mx, my, rect, cam, sc); if (p) return { p };
  const sh = pickMoving(shLayer, mx, my, rect, cam, sc); if (sh) return { sh };
  const fi = fireLayer.hi && pickEvents(mx, my, rect, cam, sc, fireLayer, 7); return fi ? { fire: fi.fire } : null;
}
function countryUnder(mx, my) {
  if (!COUNTRIES.length) return null;
  const r = renderer.domElement.getBoundingClientRect(), g = world.toGlobeCoords(mx - r.left, my - r.top);
  lastLL = g ? [g.lat, g.lng] : null;
  return g ? countryAt(g.lat, g.lng, false) : null;
}
const gEl = $('globe');
let mmT = 0, downXY = null, mmPending = null, lastLL = null;
gEl.addEventListener('pointermove', ev => { mmPending = ev; if (!mmT) mmT = requestAnimationFrame(hover); });
function hover() {
  const ev = mmPending; mmT = 0; if (!ev) return;
  const tip = $('tip');
  if (ev.buttons) { tip.style.display = 'none'; return; }
  const hit = pickAt(ev.clientX, ev.clientY);
  const c0 = !hit ? countryUnder(ev.clientX, ev.clientY) : null, c = S.layers.countries ? c0 : null;
  gEl.style.cursor = hit || c ? 'pointer' : '';
  showTip(hit, c, ev.clientX, ev.clientY);
}
function showTip(hit, c, x, y) {
  const tip = $('tip');
  let html = '';
  if (hit?.e && hit.e.items.length > 1) {
    const c = hit.e, e = c.lead;
    html = `<div class="h"><span>📍 ${esc(placeName(e) || 'Konum')}</span><span>${c.items.length} olay</span></div>${esc(T(e))}<span class="s">${Object.entries(c.items.reduce((m, x) => (m[cat(x).ad] = (m[cat(x).ad] || 0) + 1, m), {})).map(([k, n]) => k + ' ' + n).join(' · ')} · tıkla: listele</span>`;
  } else if (hit?.e) {
    const e = hit.e.lead, sv = sevOf(e.sev);
    html = `<div class="h"><span style="color:${cat(e).renk}">${cat(e).ad.toLocaleUpperCase('tr-TR')}</span><span style="color:${sv[2]}">${sv[1]} ${e.sev}</span></div>${esc(T(e))}<span class="s">${ago(e.t)} önce · ${esc(e.src)}${e.cname ? ' · ' + esc(e.cname) : ''}</span>`;
  } else if (hit?.p) {
    const p = hit.p;
    html = `<div class="h"><span style="color:${AC[p[9]].renk}">✈ ${esc(acName(p))}</span>${p[10] ? `<span>${esc(p[10])}</span>` : ''}${p[9] === 2 ? `<span style="color:#ffe14d">SQUAWK ${esc(p[8])}</span>` : p[9] === 1 ? '<span style="color:#ff4d6d">ASKERÎ</span>' : ''}</div>${esc(p[12] || p[2] || '')}<span class="s">${nf(p[5] * 3.281)} ft · ${p[6]} kt · ${p[7]}° · sinyal ${ago(p[14])} önce</span>`;
  } else if (hit?.sh) {
    const r = hit.sh, g = shipGroup(r[7]);
    html = `<div class="h"><span style="color:${SHIP[g].renk}">⛴ ${esc(r[1] || 'MMSI ' + r[0])}</span><span>${SHIP[g].ad}</span></div>${esc(r[10] ? '→ ' + r[10] : flagOf(r[13]))}<span class="s">${r[4]} kn · ${r[5]}° · sinyal ${ago(r[8])} önce</span>`;
  } else if (hit?.sat) {
    const s = hit.sat, g = SATG[s.grp];
    html = `<div class="h"><span style="color:${g.renk}">🛰 ${esc(s.name)}</span><span>${g.ad}</span></div>NORAD ${esc(s.norad)}<span class="s">${nf(s.p.h)} km · ${s.p.v.toFixed(2)} km/sn · tıkla: yörünge ve geçişler</span>`;
  } else if (hit?.inf) {
    const it = hit.inf, I = INFRA[it.kind];
    html = it.kind === 'nuclear' ? `<div class="h"><span style="color:${I.renk}">☢ ${esc(it.n[0])}</span><span>${esc(it.n[4])}</span></div><span class="s">${esc(it.n[5])} · ${it.n[6]} MW · ${esc(it.n[1])}</span>`
      : `<div class="h"><span style="color:${I.renk}">${I.ad.toLocaleUpperCase('tr-TR')}</span><span>${esc(it.x.t)}</span></div>${esc(it.x.n || 'İsimsiz')}<span class="s">${esc(it.x.op || 'OpenStreetMap')}</span>`;
  } else if (hit?.fire) {
    const f = hit.fire;
    html = `<div class="h"><span style="color:#ff7a1a">UYDU ISI NOKTASI</span><span>${f[2]} MW</span></div>NASA FIRMS (MODIS) · güven %${f[4]}<span class="s">${ago(f[3])} önce · yangın, patlama ya da sanayi ısısı olabilir</span>`;
  } else if (c) {
    const sc = S.scores.get(c.iso);
    html = `<div class="h"><span>${esc(c.name.toLocaleUpperCase('tr-TR'))}</span></div><span class="s" style="margin:0">${sc ? `${sc.n} olay · risk ${Math.round(sc.s)}` : 'görünür olay yok'} · tıkla: ülke dosyası</span>`;
  }
  const jc = !hit && lastLL ? jamAt(lastLL[0], lastLL[1]) : null;
  const mc = !hit && lastLL ? milAt(lastLL[0], lastLL[1]) : null;
  if (mc) html += `<div class="h" style="margin-top:${html ? 6 : 0}px"><span style="color:#c084fc">ASKERÎ UÇUŞ YOĞUNLUĞU</span></div><span class="s" style="margin:0">${MIL_D.since ? 'Arşivde' : ''} ${mc[2]} kayıt · ${mc[3]} farklı uçak${mc[4]?.length ? ' · ' + esc(mc[4].slice(0, 5).join(', ')) : ''}</span>`;
  if (jc) html += `<div class="h" style="margin-top:${html ? 6 : 0}px"><span style="color:${jamCol(jc[2])}">GPS KARIŞTIRMA</span></div><span class="s" style="margin:0">Son 1 saatte uçakların %${Math.round(jc[2] * 100)}'i düşük konum doğruluğu bildirdi (${jc[3]} uçak)</span>`;
  if (html) { tip.innerHTML = html; tip.style.display = 'block'; tip.style.left = Math.min(innerWidth - 330, x + 16) + 'px'; tip.style.top = (y + 16) + 'px'; }
  else tip.style.display = 'none';
}
gEl.addEventListener('pointerleave', () => { mmPending = null; $('tip').style.display = 'none'; });
gEl.addEventListener('pointerdown', ev => { downXY = [ev.clientX, ev.clientY]; if (S.follow) { S.follow = false; toast('Takip modu kapandı'); } });
gEl.addEventListener('pointerup', ev => {
  if (!downXY || Math.hypot(ev.clientX - downXY[0], ev.clientY - downXY[1]) > 6) return;
  const hit = pickAt(ev.clientX, ev.clientY);
  if (hit) return openHit(hit);
  const c = S.layers.countries && countryUnder(ev.clientX, ev.clientY);
  if (c) countryDossier(c.iso, false);
});

// ================================================================== ülkeler
let COUNTRIES = [], borders = null, choroKey = '';
const dn = (() => { try { return new Intl.DisplayNames(['tr'], { type: 'region' }); } catch { return null; } })();
async function initCountries() {
  const gj = await (await fetch('countries.geojson')).json();
  COUNTRIES = gj.features.map(f => {
    const p = f.properties;
    const iso = p.ISO_A2 && p.ISO_A2 !== '-99' ? p.ISO_A2 : ISO_FIX[p.ADMIN] || p.ADM0_A3 || p.ADMIN;
    let name = p.ADMIN; try { if (dn && iso.length === 2) name = dn.of(iso) || name; } catch { }
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    let bb = [180, 90, -180, -90], big = null, bigA = -1;
    for (const poly of polys) {
      let pb = [180, 90, -180, -90];
      for (const [x, y] of poly[0]) pb = [Math.min(pb[0], x), Math.min(pb[1], y), Math.max(pb[2], x), Math.max(pb[3], y)];
      bb = [Math.min(bb[0], pb[0]), Math.min(bb[1], pb[1]), Math.max(bb[2], pb[2]), Math.max(bb[3], pb[3])];
      const a = (pb[2] - pb[0]) * (pb[3] - pb[1]); if (a > bigA) { bigA = a; big = pb; }
    }
    f.__c = { iso, name, en: p.ADMIN, pop: p.POP_EST, polys, bb, lat: (big[1] + big[3]) / 2, lon: (big[0] + big[2]) / 2 };
    return f;
  });
  // sınırlar: tek LineSegments (tek draw call)
  const seg = [];
  for (const f of COUNTRIES) for (const poly of f.__c.polys) for (const ring of poly) for (let i = 0; i < ring.length - 1; i++) seg.push(ring[i], ring[i + 1]);
  const a = new Float32Array(seg.length * 3);
  seg.forEach((p, i) => setXYZ(a, i * 3, p[1], p[0], .0007));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  borders = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#b4d8ff', transparent: true, opacity: .22, depthWrite: false }));
  borders.renderOrder = 5; scene.add(borders);
  bootlog(`${COUNTRIES.length} ülke sınırı yüklendi`);
}
function inRing(x, y, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
function inCountry(c, lat, lon) {
  const b = c.bb; if (lon < b[0] || lon > b[2] || lat < b[1] || lat > b[3]) return false;
  return c.polys.some(p => inRing(lon, lat, p[0]) && !p.slice(1).some(h => inRing(lon, lat, h)));
}
function countryAt(lat, lon, near = true) {
  for (const f of COUNTRIES) if (inCountry(f.__c, lat, lon)) return f.__c;
  if (!near) return null;
  let best = null, bd = 450;
  for (const f of COUNTRIES) { const d = km(lat, lon, f.__c.lat, f.__c.lon); if (d < bd) { bd = d; best = f.__c; } }
  return best;
}
// risk boyaması: sadece olayı olan ülkeler + odaktaki ülke; anahtar değişmedikçe dokunulmaz (ağır işlem)
function refreshChoropleth(force) {
  const list = [], parts = [];
  if (S.layers.countries) for (const f of COUNTRIES) {
    const c = f.__c, sc = S.scores.get(c.iso), focus = c.iso === S.focus;
    if (!sc && !focus) continue;
    const a = sc ? Math.min(.32, sc.s / 3000) : 0;
    f.__cap = focus ? 'rgba(56,225,255,.16)' : `rgba(255,${Math.round(60 - a * 60)},${Math.round(80 - a * 50)},${a.toFixed(2)})`;
    f.__stroke = focus ? '#38e1ff' : null;
    f.__alt = focus ? .0016 : .001;
    list.push(f); parts.push(c.iso + f.__cap);
  }
  const key = parts.join('|');
  if (!force && key === choroKey) return;
  choroKey = key;
  world.polygonsData(list);
  if (map2dReady) draw2DCountries();
  if (borders) borders.visible = S.layers.countries;
  const byIso = new Map(COUNTRIES.map(f => [f.__c.iso, f.__c]));
  const top = [...S.scores.values()].sort((a, b) => b.s - a.s).slice(0, 7);
  world.htmlElementsData(S.layers.countries ? top.map(s => { const c = byIso.get(s.iso); return c && { lat: c.lat, lon: c.lon, name: c.name, s: s.s }; }).filter(Boolean) : []);
}

// ================================================================== filtre + çizim
function windowOk(e, now) { return S.hours ? e.t >= S.hours[0] && e.t < S.hours[1] : !S.span || now - e.t < S.span * HOUR; }
function visible() {
  const now = Date.now(), q = S.q;
  return S.ev.filter(e => !S.off.has(e.cat) && e.sev >= S.minSev && windowOk(e, now) && (!S.country || e.cc === S.country)
    && (!q || [e.title, e.orig, e.place, e.cname, e.src, e.info].join(' ').toLocaleLowerCase('tr-TR').includes(q)));
}
function draw() {
  const now = Date.now();
  S.vis = visible();
  S.scores = new Map();
  for (const e of S.ev) {
    if (!e.cc || S.off.has(e.cat) || e.sev < S.minSev || !windowOk(e, now)) continue;
    const sc = S.scores.get(e.cc) || { s: 0, n: 0, iso: e.cc, name: e.cname };
    sc.s += e.cat === 'haber' ? e.sev * .3 : e.sev; sc.n++; S.scores.set(e.cc, sc);
  }
  drawMarkers();
  const tracks = S.vis.filter(e => e.track && e.track.length > 1).concat((S.zones || []).map(z => ({ id: 'z' + z.id + z.r, kind: 'zone', track: circlePts(z) })));
  if (tracks.map(e => e.id).join() !== draw.tk) { draw.tk = tracks.map(e => e.id).join(); world.pathsData(tracks); }
  const heat = S.layers.heat ? S.vis.filter(e => e.cat !== 'ucak') : [];
  if (heat.length !== draw.hn) { draw.hn = heat.length; world.heatmapsData(heat.length ? [heat] : []); }
  refreshChoropleth();
  const top = [...S.scores.values()].sort((a, b) => b.s - a.s);
  drawLayers(); drawHot(top); drawList(); drawTimeline(); drawChips(); drawStats(); drawTicker(); drawKpi();
}

// ================================================================== sol panel
function drawKpi() {
  const now = Date.now(), d24 = S.ev.filter(e => now - e.t < 24 * HOUR);
  const conf = d24.filter(e => e.cat === 'catisma').length, crit = d24.filter(e => e.sev >= 80).length;
  const q = d24.filter(e => e.cat === 'deprem'), big = q.reduce((m, e) => e.mag > (m?.mag || 0) ? e : m, null);
  const f = S.ac, mil = f.filter(p => p[9] === 1).length, em = f.filter(p => p[9] === 2).length;
  $('kpitime').textContent = 'son 24 sa';
  $('kpi').innerHTML = [
    ['hot', conf, 'çatışma olayı'], ['hot', crit, 'kritik olay'],
    ['warn', big ? 'M' + big.mag.toFixed(1) : '–', 'en büyük deprem', big?.id],
    ['warn', S.ev.filter(e => ['yangin', 'firtina', 'sel', 'volkan', 'heyelan', 'kuraklik'].includes(e.cat)).length, 'aktif doğal afet'],
    ['air', f.length ? nf(f.length) : '–', 'takip edilen uçak'], ['air', f.length ? `${mil} / ${em}` : '–', 'askerî / acil uçak'], ['air', S.sh.length ? nf(S.sh.length) : '–', 'takip edilen gemi'], ['air', S.ev.filter(e => e.verify === 'doğrulanmış' && now - e.t < 24 * HOUR).length, 'doğrulanmış haber'],
  ].map(([c, v, l, id]) => `<button class="kp ${c}" ${id ? `data-id="${id}"` : 'disabled style="cursor:default"'}><b>${v}</b><span>${l}</span></button>`).join('');
}
function drawLayers() {
  const now = Date.now(), n = {};
  S.ev.forEach(e => { if (windowOk(e, now)) n[e.cat] = (n[e.cat] || 0) + 1; });
  const cats = Object.keys(CATS).filter(k => n[k] || k === 'catisma' || k === 'deprem');
  const f = S.ac, an = [0, 0, 0]; f.forEach(p => an[p[9]]++);
  const sw = () => '<i class="sw"></i>';
  $('layers').innerHTML =
    cats.map(k => `<button class="lay${S.off.has(k) ? '' : ' on'}" data-cat="${k}" style="--c:${CATS[k].renk}">${shapeSvg(CATS[k].shape, CATS[k].renk)}<span>${CATS[k].ad}</span><em>${n[k] || 0}</em>${sw()}</button>`).join('') +
    '<div style="height:6px;border-top:1px solid var(--line);margin:8px 0 6px"></div>' +
    `<button class="lay${S.layers.flights ? ' on' : ''}" data-layer="flights" style="--c:#8fb4d6">${shapeSvg(5, '#8fb4d6')}<span>Hava trafiği</span><em>${f.length ? nf(f.length) : ''}</em>${sw()}</button>` +
    (S.layers.flights ? AC.map((a, i) => `<button class="lay sub${S.acOff.has(i) ? '' : ' on'}" data-ac="${i}" style="--c:${a.renk};padding-left:26px">${shapeSvg(5, a.renk)}<span>${a.ad}</span><em>${an[i] ? nf(an[i]) : ''}</em>${sw()}</button>`).join('') : '') +
    `<button class="lay${S.layers.ships ? ' on' : ''}" data-layer="ships" style="--c:#22c55e">${shipSvg('#22c55e')}<span>Deniz trafiği (AIS)</span><em>${S.sh.length ? nf(S.sh.length) : S.shStatus && !S.shStatus.has_key ? 'anahtar yok' : ''}</em>${sw()}</button>` +
    (S.layers.ships && S.sh.length ? Object.entries(SHIP).map(([k, a]) => { const n = S.sh.filter(r => shipGroup(r[7]) === k).length; return n ? `<button class="lay sub${S.shOff.has(k) ? '' : ' on'}" data-sh="${k}" style="--c:${a.renk};padding-left:26px">${shipSvg(a.renk)}<span>${a.ad}</span><em>${nf(n)}</em>${sw()}</button>` : ''; }).join('') : '') +
    `<button class="lay${S.layers.sats ? ' on' : ''}" data-layer="sats" style="--c:#fde047">${shapeSvg(0, '#fde047')}<span>Uydular (canlı)</span><em>${satLayer.hi ? nf(satLayer.hi) : ''}</em>${sw()}</button>` +
    (S.layers.sats ? Object.entries(SATG).map(([k, a]) => `<button class="lay sub${S.satOn.has(k) ? ' on' : ''}" data-sat="${k}" style="--c:${a.renk};padding-left:26px">${shapeSvg(0, a.renk)}<span>${a.ad}</span><em ${SAT_ERR[k] ? `title="${esc(SAT_ERR[k])}" style="color:#ff5d73"` : ''}>${!S.satOn.has(k) ? '' : SAT_ERR[k] ? 'hata' : satLoaded.has(k) ? nf(satLayer.items.filter(s => s.grp === k).length) : '…'}</em>${sw()}</button>`).join('') : '') +
    '<div style="height:6px;border-top:1px solid var(--line);margin:8px 0 6px"></div>' +
    EXTRA_LAYERS.map(([k, ad, c]) => `<button class="lay sub${S.layers[k] ? ' on' : ''}" data-extra="${k}" style="--c:${c}"><span class="shape"><svg viewBox="0 0 14 14"><circle cx="7" cy="7" r="4" fill="${c}"/></svg></span><span>${ad}</span><em>${k === 'fires' && FIRES_D.length ? nf(FIRES_D.length) : k === 'jam' && JAM_D.length ? JAM_D.length : k === 'nuclear' && S.layers.nuclear ? NUC_D.length : k === 'bases' && S.layers.bases ? OSM_D.askeri.length : k === 'ports' && S.layers.ports ? OSM_D.liman.length : k === 'pipes' && S.layers.pipes ? OSM_D.boru.length : ''}</em>${sw()}</button>`).join('') +
    [['heat', 'Isı haritası', '#ff6a3d'], ['countries', 'Ülke risk haritası', '#38e1ff'], ['clouds', 'Bulutlar', '#cfe6ff']]
      .map(([k, ad, c]) => `<button class="lay sub${S.layers[k] ? ' on' : ''}" data-layer="${k}" style="--c:${c}"><span class="shape"></span><span>${ad}</span><em></em>${sw()}</button>`).join('');
}
function drawHot(top) {
  const max = top[0]?.s || 1;
  $('hot').innerHTML = top.slice(0, 8).map(s => `<button class="hot" data-iso="${esc(s.iso)}"><span>${esc(s.name)}</span><b>${s.n} · ${Math.round(s.s)}</b><i style="width:${Math.max(4, s.s / max * 100)}%"></i></button>`).join('') || '<div class="empty" style="padding:6px 0">Veri bekleniyor…</div>';
}

// ================================================================== sağ panel
function itemHTML(e) {
  const sv = sevOf(e.sev);
  const rd = S.read?.has(e.id), yeni = !rd && e.t > S.lastVisit;
  return `<button class="it${e === S.sel ? ' sel' : ''}${rd ? ' rd' : ''}" data-id="${e.id}">
    <span class="sv" style="color:${sv[2]};background:${rgba(sv[2], .12)};border:1px solid ${rgba(sv[2], .35)}">${sv[1]}<br><span style="opacity:.7">${e.sev}</span></span>
    <b>${esc(T(e))}</b>
    ${e.nsrc ? `<span class="bdg"><i style="color:${VERIFY[e.verify][1]};border-color:${rgba(VERIFY[e.verify][1], .5)}">${e.nsrc > 2 ? e.nsrc + ' KAYNAK · ' : ''}${VERIFY[e.verify][0]}</i><i style="color:${credCol(e.cred)};border-color:${rgba(credCol(e.cred), .5)}">GÜVEN ${e.cred}</i>${e.prec === 'ülke' ? '<i>ÜLKE GENELİ</i>' : ''}${e.celiski ? '<i style="color:#ff5d73;border-color:#ff5d73">ÇELİŞKİLİ</i>' : ''}${e.tg ? '<i style="color:#60a5fa;border-color:#60a5fa">TELEGRAM</i>' : ''}</span>` : e.agencies ? `<span class="bdg"><i style="color:${VERIFY[e.verify][1]};border-color:${rgba(VERIFY[e.verify][1], .5)}">${e.agencies.length} KURUM</i></span>` : ''}
    <span class="m">${yeni ? '<span class="yeni">YENİ</span>' : ''}${e.img ? '<span title="Görselli haber">▣ görsel</span>' : ''}<span>${shapeSvg(cat(e).shape, cat(e).renk).replace('class="shape"', 'class="shape" style="display:inline-grid;width:11px;height:11px;vertical-align:-2px;margin-right:4px"')}${cat(e).ad}</span>${e.cname ? `<span>${esc(e.cname)}</span>` : ''}<span>${ago(e.t)}</span><span>${esc(e.src)}</span></span></button>`;
}
function acItemHTML(p) {
  const c = AC[p[9]].renk;
  return `<button class="it${S.selAc && p[0] === S.selAc[0] ? ' sel' : ''}" data-ac="${esc(p[0])}"><span class="sv" style="color:${c};border:1px solid ${rgba(c, .5)};background:${rgba(c, .1)}">${p[9] === 2 ? 'ACİL<br>' + esc(p[8]) : 'ASK.<br>' + esc(p[10] || '?')}</span>
    <b>✈ ${esc(acName(p))}${p[12] ? ` <span style="color:var(--mut);font-weight:400">· ${esc(p[12])}</span>` : ''}</b>
    <span class="m">${p[2] ? `<span>${esc(p[2])}</span>` : ''}<span>${nf(p[5] * 3.281)} ft</span><span>${p[6]} kt</span>${p[11] ? `<span>${esc(p[11])}</span>` : ''}<span>${p[13] === 'tahmin' ? 'işaret: tahmin' : p[13] ? 'işaret: ADS-B DB' : ''}</span></span></button>`;
}
function drawList() {
  let html = '';
  if (S.tab === 'feed') {
    html = [...S.vis].sort((a, b) => b.t - a.t).slice(0, 500).map(itemHTML).join('') || '<div class="empty">Bu filtrelerle olay yok.</div>';
    $('shown').textContent = `${S.vis.length} / ${S.ev.length} olay`;
  } else if (S.tab === 'pins') {
    const arr = [...S.pins.values()].sort((a, b) => b.t - a.t);
    html = caseHTML() + (S.alerts.length ? `<div class="alog"><div class="k">🔔 Alarm geçmişi</div>${S.alerts.slice(0, 30).map((a, i) => `<button data-alert="${i}"><em>${ago(a.t)}</em>${esc(a.text)}</button>`).join('')}</div>` : '') +
      (arr.map(itemHTML).join('') || '<div class="empty">Takip listen boş.<br>Bir olayın detayında ☆ Takip et\'e bas.</div>');
    $('shown').textContent = `${arr.length} takip edilen olay`;
  } else if (S.tab === 'sea') {
    if (!S.shStatus?.has_key) html = `<div class="empty">Canlı gemi verisi için ücretsiz aisstream.io anahtarı gerekiyor.<br><br>1) aisstream.io → GitHub ile giriş → <b>API Keys</b> → anahtar oluştur<br>2) Program klasöründeki <b>ayarlar.json</b> dosyasında <b>aisstream_api_key</b> alanına yapıştır<br>3) server.py'yi yeniden başlat</div>`;
    else if (!S.sh.length) html = `<div class="empty">AIS akışına bağlanılıyor…${S.shStatus?.err ? '<br><br>' + esc(S.shStatus.err) : ''}</div>`;
    else {
      let rows = S.sh.filter(r => !S.shOff.has(shipGroup(r[7])));
      if (S.country) rows = rows.filter(r => countryAt(r[2], r[3], false)?.iso === S.country);
      if (S.q) rows = rows.filter(r => r.join(' ').toLocaleLowerCase('tr-TR').includes(S.q));
      const pri = r => ({ askeri: 0, tanker: 1, yolcu: 2, kargo: 3 }[shipGroup(r[7])] ?? 4);
      rows.sort((a, b) => pri(a) - pri(b) || b[12] - a[12]);
      html = rows.slice(0, 500).map(r => { const g = shipGroup(r[7]), c = SHIP[g].renk; return `<button class="it${S.selSh && S.selSh[0] === r[0] ? ' sel' : ''}" data-sh="${esc(r[0])}"><span class="sv" style="color:${c};border:1px solid ${rgba(c, .5)};background:${rgba(c, .1)}">${esc(SHIP[g].ad.split(' ')[0].toLocaleUpperCase('tr-TR'))}</span><b>⛴ ${esc(r[1] || 'MMSI ' + r[0])}${r[10] ? ` <span style="color:var(--mut);font-weight:400">→ ${esc(r[10])}</span>` : ''}</b><span class="m"><span>${esc(flagOf(r[13]))}</span><span>${r[4]} kn</span>${r[12] ? `<span>${r[12]} m</span>` : ''}<span>${ago(r[8])}</span></span></button>`; }).join('') || '<div class="empty">Filtreye uyan gemi yok.</div>';
      $('shown').textContent = `${nf(S.sh.length)} gemi · ${rows.length} gösteriliyor`;
    }
  } else {
    if (!S.layers.flights) html = '<div class="empty">Hava trafiği katmanı kapalı.</div>';
    else if (!hasAc()) html = '<div class="empty">Uçak verisi yükleniyor… (ilk sorgu 10-30 sn sürebilir)</div>';
    else {
      let rows = S.ac.filter(p => p[9] > 0);
      if (S.country) rows = rows.filter(p => countryAt(p[3], p[4], false)?.iso === S.country);
      if (S.q) rows = rows.filter(p => p.join(' ').toLocaleLowerCase('tr-TR').includes(S.q));
      rows.sort((a, b) => b[9] - a[9] || (a[10] || 'zz').localeCompare(b[10] || 'zz'));
      html = rows.slice(0, 600).map(acItemHTML).join('') || '<div class="empty">İşaretli (askerî / acil) uçak yok.</div>';
      $('shown').textContent = `${nf(S.ac.length)} uçak havada · ${rows.length} işaretli`;
    }
  }
  const L = $('list');
  if (L.__h !== html) { const st = L.scrollTop; L.innerHTML = html; L.__h = html; L.scrollTop = st; }
  $('nfeed').textContent = S.vis.length; $('npins').textContent = S.pins.size || '';
  $('nair').textContent = hasAc() ? S.ac.filter(p => p[9] > 0).length : '';
  $('nsea').textContent = S.sh.length ? nf(S.sh.length) : '';
}
function drawChips() {
  const c = [];
  if (S.country) { const f = COUNTRIES.find(f => f.__c.iso === S.country); c.push(['country', 'Ülke: ' + (f ? f.__c.name : S.country)]); }
  if (S.hours) c.push(['hours', `${utcStr(S.hours[0]).slice(5)} → ${utcStr(S.hours[1]).slice(11)}`]);
  if (S.minSev) c.push(['sev', `Şiddet ≥ ${S.minSev}`]);
  $('chips').innerHTML = c.map(([k, t]) => `<span class="chip">${esc(t)}<button data-clear="${k}" aria-label="Kaldır">×</button></span>`).join('');
}

// ================================================================== üst bar
function drawStats() {
  const now = Date.now();
  const s24 = S.ev.filter(e => now - e.t < 24 * HOUR && !['haber', 'protesto', 'gerilim'].includes(e.cat) && e.sev >= 55).reduce((a, e) => a + e.sev, 0);
  const g = Math.round(100 * (1 - Math.exp(-s24 / 12000)));
  const lvl = g >= 75 ? SEV[0] : g >= 50 ? SEV[1] : g >= 25 ? SEV[2] : SEV[3];
  $('gbar').style.width = g + '%'; $('gval').textContent = g;
  const gl = $('glbl'); gl.textContent = lvl[1]; gl.style.color = lvl[2]; gl.style.background = rgba(lvl[2], .14);
  const all = Object.entries(S.status).concat(S.layers.flights ? Object.entries(S.flStatus).filter(([n]) => !n.startsWith('↳')) : []);
  const bad = all.filter(([, s]) => s.ok === false).length, wait = all.filter(([, s]) => s.ok == null).length;
  $('leds').innerHTML = `<button id="srcbtn" class="srcbtn${bad ? ' err' : ''}" title="Kaynak durumu">${all.map(([, s]) => `<i class="${s.ok === false ? 'e' : s.ok == null || s.busy ? 'w' : ''}"></i>`).join('')}<span>${all.length - bad - wait}/${all.length} kaynak</span></button>`;
  if (!$('srcpop').hidden) drawSources();
}
function drawSources() {
  const now = Date.now() / 1000;
  const age = t => t ? (now - t < 90 ? Math.round(now - t) + ' sn' : Math.round((now - t) / 60) + ' dk') + ' önce' : '—';
  const row = ([n, s]) => `<tr class="${s.ok === false ? 'e' : ''}"><td><i class="${s.ok === false ? 'e' : s.ok == null || s.busy ? 'w' : ''}"></i>${esc(n)}</td><td>${s.n != null ? nf(s.n) : '—'}</td><td>${s.busy ? 'çevriliyor · ' + s.pending + ' kaldı' : age(s.last_ok)}</td><td>${s.every ? (s.every >= 60 ? s.every / 60 + ' dk' : s.every + ' sn') : s.backoff ? 'bekleme ' + s.backoff + ' sn' : ''}</td></tr>${s.ok === false && s.err ? `<tr class="e"><td colspan="4" class="er">${esc(s.err)}</td></tr>` : s.via ? `<tr><td colspan="4" class="vi">via ${esc(s.via)}</td></tr>` : ''}`;
  const cov = flCov ? `<p>Canlı tarama: ${flCov.fresh}/${flCov.tiles} bölge taze${flCov.avg_age != null ? ` · ort. ${flCov.avg_age} sn` : ''}</p>` : '';
  $('srcpop').innerHTML = `<h4>Olay kaynakları</h4><table><tr><th>Kaynak</th><th>Kayıt</th><th>Son başarı</th><th>Yenileme</th></tr>${Object.entries(S.status).map(row).join('')}</table>
    ${S.shStatus ? `<h4>Deniz trafiği</h4><table>${row(['aisstream.io (AIS)', { ok: S.shStatus.ok, n: S.shStatus.n, err: S.shStatus.err, via: S.shStatus.msgs ? nf(S.shStatus.msgs) + ' mesaj alındı' : '' }])}</table>` : ''}
    ${S.layers.flights ? `<h4>Hava trafiği</h4><table>${Object.entries(S.flStatus).map(row).join('')}</table>${cov}` : ''}
    <p class="hint">OpenSky kotası için ayarlar.json'a ücretsiz hesap bilgisi eklenebilir.</p>`;
}
function drawTicker() {
  const now = Date.now();
  const hi = S.ev.filter(e => e.sev >= 55 && e.cat !== 'ucak' && now - e.t < 12 * HOUR).sort((a, b) => b.t - a.t).slice(0, 18);
  const html = hi.map(e => `<a data-id="${e.id}"><i style="color:${sevOf(e.sev)[2]}">■ ${cat(e).ad.toLocaleUpperCase('tr-TR')}</i>${esc(T(e))} <span style="color:var(--mut)">· ${ago(e.t)}</span></a>`).join('') || '<a>Son 12 saatte yüksek şiddetli olay yok.</a>';
  if ($('tick').dataset.h !== html) { $('tick').innerHTML = html; $('tick').dataset.h = html; }
}
function tickClock() {
  const d = new Date();
  $('utc').textContent = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
  $('loc').textContent = d.toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul' });
}
function hud(pov = view()) {
  const live = (S.layers.flights && flCov && flCov.fresh ? ` · CANLI ADS-B ${flCov.fresh} bölge${flCov.avg_age != null ? ' · ' + flCov.avg_age + ' sn' : ''}` : '') + (S.sh.length ? ` · AIS ${nf(S.sh.length)} gemi` : '') + (is2D ? ' · 2D' : S.fps ? ` · ${S.fps} FPS` : '');
  $('hudpos').textContent = `MERKEZ ${fmtLL(pov.lat, pov.lng)} · İRTİFA ${nf(pov.altitude * 6371)} km · ${MODES.find(m => m[0] === S.mode)[1].toLocaleUpperCase('tr-TR')}${hd ? ' · HD' : ''}${live}`;
}

// ================================================================== zaman çizelgesi
let TL_H = 72;
let tlBins = [];
function drawTimeline() {
  TL_H = S.span === 168 ? 168 : 72;
  const cv = $('tl'), r = cv.getBoundingClientRect(), dpr = devicePixelRatio || 1;
  if (!r.width) return;
  cv.width = r.width * dpr; cv.height = r.height * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const end = Math.ceil(Date.now() / HOUR) * HOUR, start = end - TL_H * HOUR, keys = Object.keys(CATS);
  tlBins = Array.from({ length: TL_H }, (_, i) => ({ t0: start + i * HOUR, n: {}, tot: 0 }));
  for (const e of S.ev) {
    if (S.off.has(e.cat) || e.t < start || e.t >= end || e.sev < S.minSev || (S.country && e.cc !== S.country)) continue;
    const b = tlBins[Math.floor((e.t - start) / HOUR)]; b.n[e.cat] = (b.n[e.cat] || 0) + 1; b.tot++;
  }
  const W = r.width, H = r.height - 14, bw = W / TL_H, max = Math.max(4, ...tlBins.map(b => b.tot));
  g.clearRect(0, 0, W, r.height);
  g.strokeStyle = 'rgba(120,190,255,.07)';
  for (let k = 1; k <= 3; k++) { g.beginPath(); g.moveTo(0, H - H * k / 4); g.lineTo(W, H - H * k / 4); g.stroke(); }
  tlBins.forEach((b, i) => {
    const x = i * bw, sel = S.hours && b.t0 >= S.hours[0] && b.t0 < S.hours[1];
    if (sel) { g.fillStyle = 'rgba(56,225,255,.12)'; g.fillRect(x, 0, bw, H); }
    let y = H;
    for (const k of keys) {
      const n = b.n[k]; if (!n) continue;
      const h = n / max * (H - 4); g.fillStyle = CATS[k].renk; g.globalAlpha = S.hours && !sel ? .3 : .85;
      g.fillRect(x + 1, y - h, Math.max(1, bw - 2), h); y -= h;
    }
    g.globalAlpha = 1;
  });
  g.fillStyle = '#4b5a6f'; g.font = '9.5px JetBrains Mono, monospace'; g.textBaseline = 'top';
  for (let i = 0; i <= TL_H; i += TL_H > 72 ? 24 : 12) { g.fillRect(i * bw, H, 1, 4); g.fillText(i === TL_H ? 'şimdi' : `-${TL_H - i}s`, Math.min(W - 30, i * bw) + 2, H + 3); }
  if (!playT) $('tlsel').textContent = S.hours ? 'seçimi temizle ×' : '';
}
const tlIndex = ev => { const r = $('tl').getBoundingClientRect(); return Math.max(0, Math.min(TL_H - 1, Math.floor((ev.clientX - r.left) / r.width * TL_H))); };

// ================================================================== detay panelleri
function osintLinks(lat, lon, t) {
  const date = new Date(t || Date.now()).toISOString().slice(0, 10);
  return [
    ['Google Uydu', `https://www.google.com/maps/@${lat},${lon},14z/data=!3m1!1e3`],
    ['Sentinel-2', `https://apps.sentinel-hub.com/eo-browser/?zoom=11&lat=${lat}&lng=${lon}&datasetId=S2L2A&toTime=${date}`],
    ['NASA Worldview', `https://worldview.earthdata.nasa.gov/?v=${lon - 3},${lat - 2},${+lon + 3},${+lat + 2}&t=${date}`],
    ['NASA FIRMS', `https://firms.modaps.eosdis.nasa.gov/map/#d:24hrs;@${lon},${lat},9.0z`],
    ['Zoom Earth', `https://zoom.earth/maps/satellite/#view=${lat},${lon},9z`],
    ['OpenStreetMap', `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=11/${lat}/${lon}`],
    ['ADS-B bölge', `https://globe.adsbexchange.com/?lat=${lat}&lon=${lon}&zoom=8`],
    ['MarineTraffic', `https://www.marinetraffic.com/en/ais/home/centerx:${lon}/centery:${lat}/zoom:9`],
  ];
}
function openDetail(html) { $('dbody').innerHTML = html; $('detail').hidden = false; $('detail').scrollTop = 0; }
function select(e, fly) {
  if (isNews(e)) { openCard(e); setTimeout(() => detailCover(e), 0); } else markRead(e);
  if (satSel) { satSel = null; drawOrbit(null); drawSats(); }
  S.sel = e; S.selAc = null; S.selSh = null; S.follow = false; trail.visible = false; acLayer.u.uSel.value = -1; shLayer.u.uSel.value = -1;
  if (fly) flyTo(e.lat, e.lon, Math.min(view().altitude, .9), 1100);
  const sv = sevOf(e.sev), c = cat(e), pinned = S.pins.has(e.id);
  const near = S.ev.filter(x => x !== e && Math.abs(x.lat - e.lat) < 4 && Math.abs(x.lon - e.lon) < 5)
    .map(x => [x, km(e.lat, e.lon, x.lat, x.lon)]).filter(([, d]) => d < 350).sort((a, b) => b[0].sev - a[0].sev || a[1] - b[1]).slice(0, 7);
  const nearAc = S.ac.filter(p => p[9] > 0 && km(e.lat, e.lon, p[3], p[4]) < 300);
  const q = encodeURIComponent((e.orig || e.title).replace(/^M\d\.\d · /, ''));
  const showOrig = S.lang === 'tr' && e.orig;
  openDetail(`
    <div class="k"><span style="color:${c.renk}">● ${c.ad}</span> · ${esc(e.src)}</div>
    <h2>${esc(T(e))}</h2>
    ${showOrig ? `<div class="orig">Orijinal: ${esc(e.orig)}</div>` : ''}
    <div class="row"><span class="badge" style="color:${sv[2]};background:${rgba(sv[2], .14)};border:1px solid ${rgba(sv[2], .4)}">${sv[1]} · ${e.sev}/100</span>${e.cname ? `<span class="badge" style="border:1px solid var(--line2)">${esc(e.cname)}</span>` : ''}</div>
    ${INFO(e) ? `<p>${esc(INFO(e))}</p>` : ''}
    ${e.celiski ? `<p class="warn" style="color:#ff5d73!important">⚠ ÇELİŞKİ: ${esc(e.celiski)}</p>` : ''}
    ${e.tg ? '<p class="warn">⚠ Bu bilgi yalnızca Telegram kanalından geliyor; ana akım bir yayıncı doğrulamadı.</p>' : ''}
    ${e.agencies ? `<div class="k" style="margin-bottom:6px">Kurumlar arası doğrulama</div><div class="row">${e.agencies.map(a => `<a href="${esc(a.u || '#')}" target="_blank" rel="noopener">${esc(a.s)} · M${(+a.m).toFixed(1)} ↗</a>`).join('')}</div>` : ''}
    <div class="dg">
      <span>ZAMAN</span><b>${utcStr(e.t)} · ${ago(e.t)} önce</b>
      <span>KOORD.</span><b>${e.lat.toFixed(4)}, ${e.lon.toFixed(4)}</b>
      <span>DMS</span><b>${dms(e.lat, 'K', 'G')} ${dms(e.lon, 'D', 'B')}</b>
      ${e.depth != null ? `<span>DERİNLİK</span><b>${e.depth} km</b>` : ''}
      ${e.place ? `<span>KONUM</span><b>${esc(e.place)}${e.prec ? ` · hassasiyet: ${esc(e.prec)}${e.prec === 'ülke' ? ' (metinde şehir geçmiyor)' : ''}` : ''}</b>` : ''}
      ${nearAc.length ? `<span>HAVA</span><b>300 km içinde ${nearAc.length} askerî/acil uçak</b>` : ''}
    </div>
    <div class="row">
      ${e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener">Kaynak ↗</a>` : ''}
      <a href="https://news.google.com/search?q=${q}&hl=tr" target="_blank" rel="noopener">Google Haberler ↗</a>
      <a href="https://x.com/search?q=${q}&f=live" target="_blank" rel="noopener">X canlı ↗</a>
      <button data-act="pin" class="${pinned ? 'on' : ''}">${pinned ? '★ Takipte' : '☆ Takip et'}</button>
      <button data-act="copy">Koordinat kopyala</button>
      <button data-act="case">📁 Vakaya ekle</button>${isNews(e) ? '<button data-act="card">📰 Haber kartı</button>' : ''}
    </div>
    ${e.srcs ? `<div class="k" style="margin-bottom:6px">Doğrulama · <span style="color:${VERIFY[e.verify][1]}">${VERIFY[e.verify][0]}</span> · ${e.nsrc} bağımsız yayıncı · güven ${e.cred}/100</div>
      <div class="srcs">${e.srcs.map(x => `<a href="${esc(x.u)}" target="_blank" rel="noopener"><b>${esc(x.o)}</b><i style="background:${credCol(x.c)};width:${x.c}%"></i><em>${x.c}</em><span>${esc(trText(x.t))}</span></a>`).join('')}</div>
      ${e.nsrc === 1 ? '<p class="warn">⚠ Bu haber şimdilik tek kaynaktan geliyor; başka bir yayıncı doğrulayana kadar temkinli yaklaş.</p>' : ''}` : ''}
    ${e.urls && e.urls.length > 1 ? `<div class="k" style="margin-bottom:6px">Diğer kaynaklar (${e.urls.length - 1})</div><div class="row">${e.urls.slice(1).map(u => { let h = u; try { h = new URL(u).hostname.replace('www.', ''); } catch { } return `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(h)} ↗</a>`; }).join('')}</div>` : ''}
    <div class="k" style="margin-bottom:6px">Uydu & harita doğrulama</div>
    <div class="row">${osintLinks(e.lat.toFixed(4), e.lon.toFixed(4), e.t).map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n} ↗</a>`).join('')}</div>
    ${near.length ? `<div class="near"><div class="k" style="margin-bottom:4px">350 km içinde · ${near.length} olay</div>${near.map(([x, d]) => `<button data-id="${x.id}"><i style="background:${cat(x).renk}"></i><span>${esc(T(x))}</span><em>${Math.round(d)} km · ${ago(x.t)}</em></button>`).join('')}</div>` : ''}`);
  draw();
}
function showFlight(p, fly) {
  if (satSel) { satSel = null; drawOrbit(null); drawSats(); }
  S.selAc = p; S.sel = null; S.selSh = null; ctl.autoRotate = false; evLayer.u.uSel.value = -1; shLayer.u.uSel.value = -1; acLayer.u.uSel.value = AC_SLOT.get(p[0]) ?? -1;
  if (fly !== false || !trailPts.length) loadTrail().then(drawTrail);
  const [icao, cs, country, , , alt, kt, trk, sq, flag, type, reg, desc, src, pt] = p;
  const [lat, lon] = acNow(p);
  if (fly) flyTo(lat, lon, Math.min(view().altitude, .6), 900);
  const c = AC[flag].renk;
  const tag = flag === 2 ? `ACİL DURUM · SQUAWK ${esc(sq)}` : flag === 1 ? `ASKERÎ · ${src === 'tahmin' ? 'çağrı kodu tahmini' : 'ADS-B veritabanı'}` : 'SİVİL / BİLİNMİYOR';
  const over = countryAt(lat, lon, false);
  const nearEv = S.ev.filter(e => e.cat !== 'haber' && km(lat, lon, e.lat, e.lon) < 300).sort((a, b) => b.sev - a.sev).slice(0, 5);
  openDetail(`
    <div class="k" style="color:${c}">✈ Hava trafiği</div>
    <h2>${esc(acName(p))}${desc ? ` <span style="color:var(--mut);font-weight:400;font-size:14px">· ${esc(desc)}</span>` : ''}</h2>
    <div class="row"><span class="badge" style="color:${c};border:1px solid ${c};background:${rgba(c, .1)}">${tag}</span></div>
    <div class="dg">
      <span>ICAO24</span><b>${esc(icao.toUpperCase())}</b>
      ${type ? `<span>TİP</span><b>${esc(type)}</b>` : ''}
      ${reg ? `<span>TESCİL</span><b>${esc(reg)}</b>` : ''}
      ${country ? `<span>KAYIT ÜLKESİ</span><b>${esc(country)}</b>` : ''}
      <span>ÜZERİNDE</span><b>${over ? esc(over.name) : 'Uluslararası sular / hava sahası'}</b>
      <span>İRTİFA</span><b>${nf(alt * 3.281)} ft (${nf(alt)} m)</b>
      <span>HIZ</span><b>${kt} kt (${Math.round(kt * 1.852)} km/sa)</b>
      <span>ROTA</span><b>${trk}°</b>
      <span>SQUAWK</span><b>${esc(sq || '—')}</b>
      <span>KOORD.</span><b>${lat.toFixed(3)}, ${lon.toFixed(3)}</b>
      <span>SON SİNYAL</span><b>${ago(pt)} önce${(Date.now() - pt) > 20000 ? ' · konum tahmini ilerletiliyor' : ''}</b>
    </div>
    <div class="row">
      <a href="https://globe.adsbexchange.com/?icao=${esc(icao)}" target="_blank" rel="noopener">ADS-B Exchange ↗</a>
      <a href="https://globe.adsb.lol/?icao=${esc(icao)}" target="_blank" rel="noopener">adsb.lol ↗</a>
      ${cs ? `<a href="https://www.flightradar24.com/${encodeURIComponent(cs)}" target="_blank" rel="noopener">Flightradar24 ↗</a>` : ''}
      ${reg ? `<a href="https://www.google.com/search?q=${encodeURIComponent(reg + ' ' + (type || 'aircraft'))}" target="_blank" rel="noopener">Tescil ara ↗</a>` : ''}
      <button data-act="copyll" data-ll="${lat.toFixed(4)}, ${lon.toFixed(4)}">Koordinat kopyala</button>
      <button data-act="follow" class="${S.follow ? 'on' : ''}">${S.follow ? '◉ Takip ediliyor (F)' : '◎ Kamerayla takip et (F)'}</button>
      <button data-act="case">📁 Vakaya ekle</button>
    </div>
    ${nearEv.length ? `<div class="near"><div class="k" style="margin-bottom:4px">300 km içindeki olaylar</div>${nearEv.map(e => `<button data-id="${e.id}"><i style="background:${cat(e).renk}"></i><span>${esc(T(e))}</span><em>${ago(e.t)}</em></button>`).join('')}</div>` : ''}
    ${flag === 1 && src === 'tahmin' ? '<p style="color:var(--mut);font-size:11.5px;margin-top:10px">Bu uçak çağrı kodu / ICAO bloğuna göre askerî olarak tahmin edildi; doğrulamadan sonuç çıkarma.</p>' : ''}`);
  if (S.tab === 'air') drawList();
}
function countryDossier(iso, fly) {
  setTimeout(() => trendSVG(iso).then(h => { const el = $('trendbox'); if (el && S.focus === iso) el.innerHTML = h; }), 0);
  const f = COUNTRIES.find(f => f.__c.iso === iso); if (!f) return;
  const c = f.__c, now = Date.now();
  S.focus = iso; refreshChoropleth();
  if (fly) flyTo(c.lat, c.lon, Math.max(.45, Math.min(1.4, (c.bb[2] - c.bb[0]) / 25)), 1000);
  const evs = S.ev.filter(e => e.cc === iso && windowOk(e, now) && !S.off.has(e.cat));
  const by = {}; evs.forEach(e => { by[e.cat] = (by[e.cat] || 0) + 1; });
  const max = Math.max(1, ...Object.values(by));
  const sc = S.scores.get(iso), rank = [...S.scores.values()].sort((a, b) => b.s - a.s).findIndex(s => s.iso === iso) + 1;
  const ac = S.ac.filter(p => { const [la, lo] = acNow(p); return inCountry(c, la, lo); });
  const mil = ac.filter(p => p[9] === 1), em = ac.filter(p => p[9] === 2);
  const types = {}; mil.forEach(p => { const t = p[10] || '?'; types[t] = (types[t] || 0) + 1; });
  const top = evs.sort((a, b) => b.sev - a.sev || b.t - a.t).slice(0, 10);
  S.sel = null; S.selAc = null;
  openDetail(`
    <div class="k">Ülke dosyası · ${esc(c.iso)}</div>
    <h2>${esc(c.name)}</h2>
    <div class="dg">
      <span>RİSK PUANI</span><b>${sc ? Math.round(sc.s) : 0}${rank ? ` · dünya sıralaması #${rank}` : ''}</b>
      <span>OLAY</span><b>${evs.length} (${S.hours ? 'seçili saatler' : S.span ? 'son ' + S.span + ' sa' : 'tümü'})</b>
      <span>NÜFUS</span><b>${c.pop ? nf(c.pop) : '—'}</b>
      ${hasAc() ? `<span>HAVA SAHASI</span><b>${nf(ac.length)} uçak · ${mil.length} askerî · ${em.length} acil</b>` : ''}
    </div>
    ${Object.keys(by).length ? `<div class="bars">${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<span>${CATS[k].ad}</span><i style="background:${CATS[k].renk};width:${n / max * 100}%"></i><em>${n}</em>`).join('')}</div>` : ''}
    ${mil.length ? `<div class="k" style="margin-bottom:6px">Askerî uçak tipleri</div><div class="row">${Object.entries(types).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([t, n]) => `<span class="badge" style="border:1px solid rgba(255,77,109,.5);color:#ff8fa3">${esc(t)} × ${n}</span>`).join('')}</div>` : ''}
    <div id="trendbox"></div>
    <div class="row"><button data-act="report" data-iso="${esc(iso)}">⎙ PDF rapor</button><button data-act="filter" data-iso="${esc(iso)}" class="${S.country === iso ? 'on' : ''}">${S.country === iso ? '✓ Akış bu ülkeye filtreli' : '⛃ Akışı bu ülkeye filtrele'}</button>${ac.length ? `<button data-act="zoomc" data-iso="${esc(iso)}">Ülkeye yakınlaş</button>` : ''}</div>
    <div class="row">
      <a href="https://news.google.com/search?q=${encodeURIComponent(c.en)}&hl=tr" target="_blank" rel="noopener">Google Haberler ↗</a>
      <a href="https://reliefweb.int/updates?search=${encodeURIComponent(c.en)}" target="_blank" rel="noopener">ReliefWeb ↗</a>
      <a href="https://acleddata.com/?s=${encodeURIComponent(c.en)}" target="_blank" rel="noopener">ACLED ↗</a>
      <a href="https://www.crisisgroup.org/crisiswatch" target="_blank" rel="noopener">CrisisWatch ↗</a>
    </div>
    ${top.length ? `<div class="k" style="margin:4px 0 2px">En yüksek şiddetli olaylar</div><div class="mini">${top.map(e => `<button data-id="${e.id}"><i style="background:${cat(e).renk}"></i><span>${esc(T(e))}</span><em>${e.sev} · ${ago(e.t)}</em></button>`).join('')}</div>` : '<p style="color:var(--mut)">Bu filtrelerle olay yok.</p>'}`);
}
function openHit(hit) {
  if (hit.e) return hit.e.items.length > 1 ? showCluster(hit.e) : select(hit.e.items[0], true);
  if (hit.p) return showFlight(hit.p, true);
  if (hit.sh) return showShip(hit.sh, true);
  if (hit.inf) return showInfra(hit.inf);
  if (hit.fire) return showFire(hit.fire);
  if (hit.sat) return showSat(hit.sat);
}
function showInfra(it) {
  const I = INFRA[it.kind], la = it.lat.toFixed(4), lo = it.lon.toFixed(4);
  const near = S.ev.filter(e => e.cat !== 'haber' && km(it.lat, it.lon, e.lat, e.lon) < 100).sort((a, b) => b.sev - a.sev).slice(0, 6);
  openDetail(`<div class="k" style="color:${I.renk}">${I.ad}</div>
    <h2>${esc(it.kind === 'nuclear' ? it.n[0] : it.x.n || 'İsimsiz ' + I.ad.toLocaleLowerCase('tr-TR'))}</h2>
    <div class="dg">${it.kind === 'nuclear' ? `<span>DURUM</span><b>${esc(it.n[4])}</b><span>REAKTÖR</span><b>${esc(it.n[5] || '—')}</b><span>KAPASİTE</span><b>${it.n[6]} MW</b><span>ÜLKE</span><b>${esc(it.n[1])}</b>`
      : `<span>TÜR</span><b>${esc(it.x.t)}</b>${it.x.op ? `<span>İŞLETEN</span><b>${esc(it.x.op)}</b>` : ''}`}<span>KOORD.</span><b>${la}, ${lo}</b></div>
    <div class="row">${it.x?.u ? `<a href="${esc(it.x.u)}" target="_blank" rel="noopener">OpenStreetMap ↗</a>` : ''}${osintLinks(la, lo).slice(0, 4).map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n} ↗</a>`).join('')}</div>
    ${near.length ? `<div class="near"><div class="k" style="margin-bottom:4px">100 km içindeki olaylar</div>${near.map(e => `<button data-id="${e.id}"><i style="background:${cat(e).renk}"></i><span>${esc(T(e))}</span><em>${ago(e.t)}</em></button>`).join('')}</div>` : ''}`);
}
function showFire(f) {
  const la = f[0].toFixed(4), lo = f[1].toFixed(4), c = countryAt(f[0], f[1]);
  const near = S.ev.filter(e => (e.cat === 'catisma' || e.cat === 'yangin') && km(f[0], f[1], e.lat, e.lon) < 60).slice(0, 5);
  openDetail(`<div class="k" style="color:#ff7a1a">Uydu ısı noktası · NASA FIRMS</div><h2>${f[2]} MW ısıl güç${c ? ' · ' + esc(c.name) : ''}</h2>
    <div class="dg"><span>ZAMAN</span><b>${utcStr(f[3])} · ${ago(f[3])} önce</b><span>GÜVEN</span><b>%${f[4]}</b><span>KOORD.</span><b>${la}, ${lo}</b></div>
    <p>${near.length ? '⚠ Yakınında çatışma/yangın kaydı var: bombardıman, patlama ya da yangın izi olabilir.' : 'Orman/tarım yangını, sanayi tesisi veya gaz alevi olabilir.'}</p>
    <div class="row">${osintLinks(la, lo, f[3]).slice(0, 4).map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n} ↗</a>`).join('')}</div>
    ${near.length ? `<div class="near">${near.map(e => `<button data-id="${e.id}"><i style="background:${cat(e).renk}"></i><span>${esc(T(e))}</span><em>${Math.round(km(f[0], f[1], e.lat, e.lon))} km</em></button>`).join('')}</div>` : ''}`);
}
function showCluster(c) {
  const by = {}; c.items.forEach(x => { by[x.cat] = (by[x.cat] || 0) + 1; });
  const max = Math.max(...Object.values(by));
  const items = [...c.items].sort((a, b) => b.sev - a.sev || b.t - a.t);
  S.sel = null; draw();
  openDetail(`<div class="k">📍 Konum kümesi · ${c.lat.toFixed(3)}, ${c.lon.toFixed(3)}</div>
    <h2>${esc(placeName(c.lead) || 'Bu konum')} · ${c.items.length} olay</h2>
    <div class="bars">${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<span>${CATS[k].ad}</span><i style="background:${CATS[k].renk};width:${n / max * 100}%"></i><em>${n}</em>`).join('')}</div>
    <div class="row"><button data-act="zoomll" data-ll="${c.lat},${c.lon}">Yakınlaş</button></div>
    <div class="mini">${items.slice(0, 60).map(e => `<button data-id="${e.id}"><i style="background:${cat(e).renk}"></i><span>${esc(T(e))}${e.nsrc > 1 ? ` <small style="color:var(--mut)">· ${e.nsrc} kaynak</small>` : ''}</span><em>${e.sev} · ${ago(e.t)}</em></button>`).join('')}</div>`);
}
function showShip(r, fly) {
  if (satSel) { satSel = null; drawOrbit(null); drawSats(); }
  S.selSh = r; S.sel = null; S.selAc = null; S.follow = false; trail.visible = false;
  acLayer.u.uSel.value = -1; evLayer.u.uSel.value = -1; shLayer.u.uSel.value = SH_SLOT.get(r[0]) ?? -1;
  const [mmsi, name, , , sog, cog, hdg, type, t, nav, dest, call, len, mid] = r;
  const g = shipGroup(type), c = SHIP[g].renk;
  const [lat, lon] = shipNow(r);
  if (fly) flyTo(lat, lon, Math.min(view().altitude, .5), 900);
  const NAV = ['Seyirde (makine)', 'Demirli', 'Komuta dışı', 'Manevra kısıtlı', 'Draftı kısıtlı', 'Bağlı (limanda)', 'Karaya oturmuş', 'Balık avında', 'Seyirde (yelken)'];
  const over = countryAt(lat, lon, false);
  openDetail(`<div class="k" style="color:${c}">⛴ Deniz trafiği · AIS</div>
    <h2>${esc(name || 'İsimsiz gemi')}</h2>
    <div class="row"><span class="badge" style="color:${c};border:1px solid ${c};background:${rgba(c, .1)}">${SHIP[g].ad.toLocaleUpperCase('tr-TR')}${type ? ' · tip ' + type : ''}</span><span class="badge" style="border:1px solid var(--line2)">${esc(flagOf(mid))} bayraklı</span></div>
    <div class="dg">
      <span>MMSI</span><b>${esc(mmsi)}</b>
      ${call ? `<span>ÇAĞRI İŞARETİ</span><b>${esc(call)}</b>` : ''}
      ${dest ? `<span>VARIŞ</span><b>${esc(dest)}</b>` : ''}
      <span>DURUM</span><b>${NAV[nav] || '—'}</b>
      <span>HIZ</span><b>${sog} knot (${Math.round(sog * 1.852)} km/sa)</b>
      <span>ROTA / PRUVA</span><b>${cog}° / ${hdg}°</b>
      ${len ? `<span>BOY</span><b>${len} m</b>` : ''}
      <span>KONUM</span><b>${over ? esc(over.name) + ' karasuları / kıyısı' : 'Açık deniz'}</b>
      <span>KOORD.</span><b>${lat.toFixed(4)}, ${lon.toFixed(4)}</b>
      <span>SON SİNYAL</span><b>${ago(t)} önce</b>
    </div>
    <div class="row">
      <a href="https://www.marinetraffic.com/en/ais/details/ships/mmsi:${esc(mmsi)}" target="_blank" rel="noopener">MarineTraffic ↗</a>
      <a href="https://www.vesselfinder.com/vessels/details/${esc(mmsi)}" target="_blank" rel="noopener">VesselFinder ↗</a>
      <a href="https://www.myshiptracking.com/?mmsi=${esc(mmsi)}" target="_blank" rel="noopener">MyShipTracking ↗</a>
      <button data-act="copyll" data-ll="${lat.toFixed(4)}, ${lon.toFixed(4)}">Koordinat kopyala</button>
      <button data-act="case">📁 Vakaya ekle</button>
    </div>`);
  if (is2D) draw2DMoving();
}
function shipNow(r) { return acNow([0, 0, 0, r[2], r[3], 0, r[4] >= .5 ? r[4] : 0, r[6], 0, 0, 0, 0, 0, 0, r[8]]); }
function closeDetail() { if (satSel) { satSel = null; drawOrbit(null); drawSats(); } $('detail').hidden = true; S.sel = null; S.selAc = null; S.selSh = null; shLayer.u.uSel.value = -1; S.focus = null; S.follow = false; trailPts = []; trail.visible = false; acLayer.u.uSel.value = -1; draw(); }
function setCountry(iso) { // sadece akış filtresi
  S.country = iso; draw();
  if (S.focus && !$('detail').hidden) countryDossier(S.focus, false);
}

// ================================================================== veri
let firstLoad = true;
async function loadEvents(force) {
  clearTimeout(evTimer);
  try {
    if (firstLoad) bootlog('kaynaklar sorgulanıyor: USGS · Kandilli · NASA EONET · GDACS · GDELT · 8 haber ajansı');
    const d = await (await fetch('/api/events?v=' + (force || firstLoad ? '' : evVer))).json();
    if (!d.same) {
      evVer = d.v;
      const prevSel = S.sel?.id;
      S.ev = d.events.map(e => { const c = (e.ccx && COUNTRIES.find(f => f.__c.iso === e.ccx)?.__c) || countryAt(e.lat, e.lon); return Object.assign(e, c ? { cc: c.iso, cname: c.name } : {}); });
      S.status = d.status; S.updated = d.now;
      for (const [id] of S.pins) { const fresh = S.ev.find(e => e.id === id); if (fresh) S.pins.set(id, fresh); }
      S.sel = prevSel ? S.ev.find(e => e.id === prevSel) || null : null;
      if (firstLoad) {
        const waiting = Object.entries(d.status).filter(([, s]) => s.ok == null).map(([n]) => n);
        bootlog(`${S.ev.length} olay hazır` + (waiting.length ? ` · gelmeye devam ediyor: ${waiting.join(', ')}` : ''));
      }
      draw(); checkEvents();
    }
    const pending = Object.values(S.status).some(s => s.ok == null) || d.translating;
    evTimer = setTimeout(loadEvents, pending ? 4000 : 20000);
  } catch (err) {
    console.error(err); toast('Sunucuya ulaşılamadı — server.py açık mı?');
    if (firstLoad) bootlog('HATA: sunucuya ulaşılamadı');
    evTimer = setTimeout(loadEvents, 8000);
  }
  if (firstLoad) { firstLoad = false; setTimeout(() => $('boot').classList.add('done'), 400); }
}
// ---------- hava trafiği: 2 sn'de bir sadece değişen uçaklar (delta)
let airListT = 0;
async function loadFlights() {
  clearTimeout(flTimer);
  if (!S.layers.flights) return;
  if (!flLoading) {
    flLoading = true;
    try {
      const pov = view();
      const d = await (await fetch(`/api/flights?since=${flVer}&lat=${pov.lat.toFixed(2)}&lon=${pov.lng.toFixed(2)}&alt=${pov.altitude.toFixed(2)}`)).json();
      flVer = d.v; flCov = d.cov; S.flStatus = d.status || {};
      if (d.full || d.ac.length || d.rm.length) { acApply(d.ac, d.rm, d.full); checkWatchAc(d.ac); }
      if (is2D) draw2DMoving();
      const now = performance.now();
      if (now - airListT > 4000) {
        airListT = now; drawStats(); drawKpi(); drawLayers(); hud();
        if (S.tab === 'air') { if (!$('list').matches(':hover')) drawList(); } else $('nair').textContent = S.ac.filter(p => p[9] > 0).length || '';
      }
    } catch { }
    flLoading = false;
  }
  flTimer = setTimeout(loadFlights, document.hidden ? 10000 : 2000);
}
async function loadShips() {
  clearTimeout(shTimer);
  try {
    const d = await (await fetch('/api/ships?since=' + shVer)).json();
    shVer = d.v; S.shStatus = d.status;
    if (S.layers.ships && (d.full || d.s.length || d.rm.length)) { shApply(d.s, d.rm, d.full); checkWatchShips(d.s); if (is2D) draw2DMoving(); }
    if (S.tab === 'sea' && !$('list').matches(':hover')) drawList(); else $('nsea').textContent = S.sh.length ? nf(S.sh.length) : '';
  } catch { }
  shTimer = setTimeout(loadShips, !S.layers.ships ? 15000 : document.hidden ? 15000 : 3000);
}
function setShips(on) {
  S.layers.ships = on; lsSet('layers', S.layers);
  if (on) { shVer = 0; loadShips(); }
  refreshAcSizes(); drawLayers(); drawList(); if (is2D) draw2DMoving();
}
function setFlights(on) {
  S.layers.flights = on; lsSet('layers', S.layers);
  clearTimeout(flTimer);
  if (on) { flVer = 0; loadFlights(); toast('Hava trafiği yükleniyor…'); }
  refreshAcSizes(); drawLayers(); drawStats(); drawList(); hud();
}

// ================================================================== dışa aktarma
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function exportRows() {
  if (S.tab === 'air') return S.ac.filter(p => p[9] > 0).map(p => ({ icao: p[0], cagri: p[1], ulke: p[2], enlem: p[3], boylam: p[4], irtifa_m: p[5], hiz_kt: p[6], rota: p[7], squawk: p[8], durum: AC[p[9]].ad, tip: p[10], tescil: p[11], aciklama: p[12] }));
  const arr = S.tab === 'pins' ? [...S.pins.values()] : S.vis;
  return arr.map(e => ({ id: e.id, zaman_utc: new Date(e.t).toISOString(), kategori: cat(e).ad, siddet: e.sev, baslik: e.title, baslik_orijinal: e.orig || '', ulke: e.cname || '', konum: e.place || '', enlem: e.lat, boylam: e.lon, kaynak: e.src, link: e.url || '', bilgi: e.info || '' }));
}
const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');

// ================================================================== 2D harita (MapLibre) – zayıf bilgisayarlar için hafif mod
const ML = window.maplibregl;
const PLANE_PATH = 'M7 1 8 5.5 13 7.5 13 8.6 8 7.6 7.9 11 9.6 12.2 9.6 13 7 12.4 4.4 13 4.4 12.2 6.1 11 6 7.6 1 8.6 1 7.5 6 5.5Z';
const SHIP_PATH = 'M7 1 10 5V12.5H4V5Z';
function iconImage(path) {
  const c = document.createElement('canvas'); c.width = c.height = 56;
  const g = c.getContext('2d'); g.scale(4, 4); g.fillStyle = '#fff'; g.fill(new Path2D(path));
  return g.getImageData(0, 0, 56, 56);
}
const FC = features => ({ type: 'FeatureCollection', features });
const pt = (lon, lat, properties) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties });
function init2D() {
  if (!ML) { toast('2D harita motoru yüklenemedi'); return false; }
  const v = world.pointOfView();
  map2d = new ML.Map({
    container: 'map2d', attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, maxPitch: 0,
    center: [v.lng, v.lat], zoom: altToZoom(v.altitude), renderWorldCopies: true, fadeDuration: 0, canvasContextAttributes: { preserveDrawingBuffer: true }, preserveDrawingBuffer: true,
    style: {
      version: 8, glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
      sources: Object.fromEntries([['dark', 'Canvas/World_Dark_Gray_Base'], ['darkref', 'Canvas/World_Dark_Gray_Reference'], ['sat', 'World_Imagery'],
        ['satref', 'Reference/World_Boundaries_and_Places'], ['topo', 'World_Topo_Map']].map(([k, n]) => [k, { type: 'raster', tiles: [ESRI(n)], tileSize: 256, maxzoom: k === 'dark' || k === 'darkref' ? 16 : 19, attribution: '© Esri' }])),
      layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#05080f' } },
        ...['dark', 'sat', 'topo'].map(id => ({ id, type: 'raster', source: id, layout: { visibility: id === 'dark' ? 'visible' : 'none' } })),
        ...['darkref', 'satref'].map(id => ({ id, type: 'raster', source: id, layout: { visibility: id === 'darkref' ? 'visible' : 'none' } }))],
    },
  });
  let setup2D = false;
  const onReady = () => {
    if (setup2D) return; setup2D = true;
    map2d.addImage('plane', iconImage(PLANE_PATH), { sdf: true });
    map2d.addImage('ship', iconImage(SHIP_PATH), { sdf: true });
    for (const id of ['countries', 'ev', 'ac', 'sh', 'trail', 'sel']) map2d.addSource(id, { type: 'geojson', data: FC([]) });
    const sym = (id, img) => ({ id, type: 'symbol', source: id, layout: { 'icon-image': img, 'icon-size': ['get', 'z'], 'icon-rotate': ['get', 'h'], 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true }, paint: { 'icon-color': ['get', 'c'], 'icon-halo-color': '#02050a', 'icon-halo-width': 1.5, 'icon-opacity': ['get', 'o'] } });
    map2d.addLayer({ id: 'c-fill', type: 'fill', source: 'countries', paint: { 'fill-color': ['get', 'col'], 'fill-opacity': ['get', 'a'] } }, 'darkref');
    map2d.addLayer({ id: 'c-line', type: 'line', source: 'countries', paint: { 'line-color': ['get', 'line'], 'line-width': ['get', 'lw'] } }, 'darkref');
    init2DExtra();
    map2d.addLayer({ id: 'trail', type: 'line', source: 'trail', paint: { 'line-color': '#38e1ff', 'line-width': 2, 'line-opacity': .9 } });
    map2d.addLayer(sym('sh', 'ship'));
    map2d.addLayer(sym('ac', 'plane'));
    map2d.addLayer({ id: 'ev', type: 'circle', source: 'ev', paint: { 'circle-radius': ['get', 'r'], 'circle-color': ['get', 'c'], 'circle-stroke-color': ['case', ['get', 'cl'], '#ffffff', '#02050a'], 'circle-stroke-width': ['case', ['get', 'cl'], 2, 1.3] } });
    map2d.addLayer({ id: 'ev-n', type: 'symbol', source: 'ev', filter: ['>', ['get', 'n'], 1], layout: { 'text-field': ['to-string', ['get', 'n']], 'text-size': 10, 'text-font': ['Open Sans Semibold'], 'text-allow-overlap': true, 'text-ignore-placement': true }, paint: { 'text-color': '#fff', 'text-halo-color': '#000', 'text-halo-width': 1.2 } });
    map2d.addLayer({ id: 'sel', type: 'circle', source: 'sel', paint: { 'circle-radius': 16, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2 } });
    map2dReady = true;
    apply2DMode(); draw2DCountries(); draw2DEvents(); draw2DMoving();
  };
  map2d.on('load', onReady); map2d.once('style.load', () => setTimeout(onReady, 0));   // karolar yüklenemese de (ağ engeli) katmanlar kurulur
  const hitAt = (x, y) => {
    const fs = map2d.queryRenderedFeatures([[x - 9, y - 9], [x + 9, y + 9]], { layers: ['ev', 'ac', 'sh', 'infra', 'fires', 'sats'].filter(l => map2d.getLayer(l)) });
    const f = fs.find(f => f.layer.id === 'ev') || fs.find(f => f.layer.id === 'infra') || fs.find(f => f.layer.id === 'ac') || fs.find(f => f.layer.id === 'sh') || fs[0];
    if (!f) return null;
    if (f.layer.id === 'infra') return infraLayer.items[f.properties.i] ? { inf: infraLayer.items[f.properties.i] } : null;
    if (f.layer.id === 'sats') return satLayer.items[f.properties.i] ? { sat: satLayer.items[f.properties.i] } : null;
    if (f.layer.id === 'fires') return FIRES_D[f.properties.i] ? { fire: FIRES_D[f.properties.i] } : null;
    if (f.layer.id === 'ev') return S.clusters[f.properties.i] ? { e: S.clusters[f.properties.i] } : null;
    if (f.layer.id === 'ac') { const r = S.acMap.get(f.properties.k); return r ? { p: r } : null; }
    const r = S.shMap.get(f.properties.k); return r ? { sh: r } : null;
  };
  let mm = 0;
  map2d.on('mousemove', e => {
    if (performance.now() - mm < 40) return; mm = performance.now();
    const hit = hitAt(e.point.x, e.point.y), c = !hit && S.layers.countries ? countryAt(e.lngLat.lat, e.lngLat.lng, false) : null;
    lastLL = [e.lngLat.lat, e.lngLat.lng];
    map2d.getCanvas().style.cursor = hit || c ? 'pointer' : '';
    const r = map2d.getContainer().getBoundingClientRect();
    showTip(hit, c, e.point.x + r.left, e.point.y + r.top);
  });
  map2d.on('mouseout', () => { $('tip').style.display = 'none'; });
  map2d.on('click', e => {
    const hit = hitAt(e.point.x, e.point.y);
    if (hit) return openHit(hit);
    const c = S.layers.countries && countryAt(e.lngLat.lat, e.lngLat.lng, false);
    if (c) countryDossier(c.iso, false);
  });
  map2d.on('dragstart', () => { if (S.follow) { S.follow = false; toast('Takip modu kapandı'); } });
  map2d.on('move', () => hud());
  map2d.on('moveend', () => osmSoon());
  return true;
}
function apply2DMode() {
  if (!map2dReady) return;
  const base = S.mode === 'sat' ? 'sat' : S.mode === 'topo' ? 'topo' : 'dark';
  for (const id of ['dark', 'sat', 'topo']) map2d.setLayoutProperty(id, 'visibility', id === base ? 'visible' : 'none');
  map2d.setLayoutProperty('darkref', 'visibility', base === 'dark' ? 'visible' : 'none');
  map2d.setLayoutProperty('satref', 'visibility', base === 'sat' ? 'visible' : 'none');
}
function draw2DCountries() {
  if (!map2dReady) return;
  map2d.getSource('countries').setData(FC(S.layers.countries ? COUNTRIES.map(f => {
    const c = f.__c, sc = S.scores.get(c.iso), focus = c.iso === S.focus;
    return { type: 'Feature', geometry: f.geometry, properties: { iso: c.iso, col: focus ? '#38e1ff' : '#ff2d55', a: focus ? .14 : sc ? Math.min(.3, sc.s / 3000) : 0, line: focus ? '#38e1ff' : 'rgba(150,205,255,.28)', lw: focus ? 2 : .6 } };
  }) : []));
}
function draw2DEvents() {
  if (!map2dReady) return;
  map2d.getSource('ev').setData(FC((S.clusters || []).map((c, i) => {
    const n = c.items.length, e = c.lead;
    return pt(c.lon, c.lat, { i, n, cl: n > 1, c: cat(e).renk, r: Math.max(4, evSize(e) / 2.2) + (n > 1 ? Math.min(7, Math.log2(n) * 2.2) : 0) });
  })));
  const s = S.sel ? S.clusters.find(c => c.items.includes(S.sel)) : null;
  map2d.getSource('sel').setData(FC(s ? [pt(s.lon, s.lat, {})] : S.selAc ? [pt(acNow(S.selAc)[1], acNow(S.selAc)[0], {})] : S.selSh ? [pt(shipNow(S.selSh)[1], shipNow(S.selSh)[0], {})] : []));
}
function draw2DMoving() {
  if (!map2dReady) return;
  const b = map2d.getBounds(), padLon = (b.getEast() - b.getWest()) * .15, padLat = (b.getNorth() - b.getSouth()) * .15;
  const W = b.getWest() - padLon, E = b.getEast() + padLon, Sth = b.getSouth() - padLat, N = b.getNorth() + padLat;
  const inside = (la, lo) => la > Sth && la < N && (E - W >= 360 || (lo > W && lo < E) || (lo + 360 > W && lo + 360 < E) || (lo - 360 > W && lo - 360 < E));
  const now = Date.now(), z = map2d.getZoom(), k = Math.max(.55, Math.min(1, .45 + z * .08));
  const ac = [];
  if (S.layers.flights) for (const r of S.ac) {
    if (S.acOff.has(r[9])) continue;
    const [la, lo] = acNow(r);
    if (!inside(la, lo)) continue;
    const age = (now - r[14]) / 1000;
    ac.push(pt(lo, la, { k: r[0], c: AC[r[9]].renk, h: r[7], z: (r[9] === 0 ? .5 : r[9] === 1 ? .62 : .7) * k, o: age > 180 ? .55 : 1 }));
    if (ac.length > 9000) break;
  }
  map2d.getSource('ac').setData(FC(ac));
  const sh = [];
  if (S.layers.ships) for (const r of S.sh) {
    const g = shipGroup(r[7]); if (S.shOff.has(g)) continue;
    const [la, lo] = shipNow(r);
    if (!inside(la, lo)) continue;
    sh.push(pt(lo, la, { k: r[0], c: SHIP[g].renk, h: r[6], z: (r[4] < .5 ? .26 : .36) * k, o: 1 }));
    if (sh.length > 12000) break;
  }
  map2d.getSource('sh').setData(FC(sh));
  map2d.getSource('trail').setData(FC(S.selAc && trailPts.length ? [{ type: 'Feature', geometry: { type: 'LineString', coordinates: trailPts.map(p => [p[1], p[0]]).concat([[acNow(S.selAc)[1], acNow(S.selAc)[0]]]) }, properties: {} }] : []));
  if (S.selAc || S.selSh) draw2DEvents();
}
setInterval(() => { if (is2D && map2dReady && !document.hidden) draw2DMoving(); }, 700);
function set2D(on, boot) {
  if (on && !map2d && !init2D()) return;
  is2D = on; lsSet('view', on ? '2d' : '3d');
  $('map2d').hidden = !on; $('globe').style.visibility = on ? 'hidden' : ''; $('reticle').style.display = on ? 'none' : '';
  $('vignette').style.display = on ? 'none' : '';
  if (on) {
    world.pauseAnimation();
    const v = world.pointOfView();
    if (!boot && map2d) map2d.jumpTo({ center: [v.lng, v.lat], zoom: altToZoom(v.altitude) });
    map2d.resize();
    if (map2dReady) { apply2DMode(); draw2DCountries(); draw2DEvents(); draw2DMoving(); }
  } else {
    if (map2d) { const c = map2d.getCenter(); world.pointOfView({ lat: c.lat, lng: c.lng, altitude: zoomToAlt(map2d.getZoom()) }, 0); }
    world.resumeAnimation();
  }
  $('viewbtn').innerHTML = on ? '<b>2D</b> / 3D' : '2D / <b>3D</b>';
  $('perf').hidden = true;
  hud();
}
// ---------- performans izleme: 3D yavaşsa 2D öner
function startFpsWatch() {
  let frames = 0, slow = 0, t0 = performance.now();
  (function f() {
    frames++;
    const now = performance.now();
    if (now - t0 > 4000) {
      const fps = frames * 1000 / (now - t0); frames = 0; t0 = now;
      S.fps = Math.round(fps);
      if (!is2D && !document.hidden && fps < 24) slow++; else slow = 0;
      if (slow >= 2 && !ls('perfAsked', false)) { $('perfmsg').textContent = `3D küre bu bilgisayarda yavaş çalışıyor (~${S.fps} FPS).`; $('perf').hidden = false; lsSet('perfAsked', true); }
    }
    requestAnimationFrame(f);
  })();
}

// ================================================================== ek katmanlar: uydu yangınları, GPS karıştırma, altyapı, radar
const fireLayer = makeLayer(6), infraLayer = makeLayer(7);
allocLayer(fireLayer, 4096); allocLayer(infraLayer, 1024);
S.layers = Object.assign({ fires: false, jam: true, nuclear: false, cables: false, bases: false, ports: false, pipes: false, radar: false }, S.layers);
let FIRES_D = [], JAM_D = [], NUC_D = [], CABLES_D = null, OSM_D = { askeri: [], liman: [], boru: [] }, RADAR_D = null;
let cableMesh = null, pipeMesh = null, jamMeshObj = null, osmTimer = null;
const INFRA = {
  nuclear: { ad: 'Nükleer santral', renk: '#facc15', shape: 4 },
  askeri: { ad: 'Askerî alan', renk: '#f43f5e', shape: 1 },
  liman: { ad: 'Liman', renk: '#38bdf8', shape: 0 },
};
const EXTRA_LAYERS = [
  ['fires', 'Uydu ısı noktaları (NASA FIRMS)', '#ff7a1a'], ['jam', 'GPS karıştırma', '#ef4444'],
  ['nuclear', 'Nükleer santraller', '#facc15'], ['cables', 'Denizaltı kabloları', '#22d3ee'],
  ['bases', 'Askerî alanlar (OSM · yakınlaşınca)', '#f43f5e'], ['ports', 'Limanlar (OSM · yakınlaşınca)', '#38bdf8'],
  ['pipes', 'Boru hatları (OSM · yakınlaşınca)', '#f97316'], ['radar', 'Yağış radarı (2D)', '#60a5fa'], ['milheat', 'Askerî uçuş yoğunluğu (30 gün)', '#c084fc'],
];

function drawFires() {
  const items = S.layers.fires ? FIRES_D : [];
  if (items.length > fireLayer.cap) allocLayer(fireLayer, items.length + 512);
  items.forEach((f, i) => writeSlot(fireLayer, i, { lat: f[0], lon: f[1], alt: .0004, color: f[2] > 100 ? '#ff2d1f' : f[2] > 30 ? '#ff7a1a' : '#ffb347', size: 4 + Math.min(7, Math.log2(1 + f[2])), shape: 0 }));
  fireLayer.items = items.map(f => ({ fire: f })); fireLayer.hi = items.length; flush(fireLayer);
  if (map2dReady) map2d.getSource('fires').setData(FC(items.map((f, i) => pt(f[1], f[0], { i, frp: f[2], c: f[2] > 100 ? '#ff2d1f' : f[2] > 30 ? '#ff7a1a' : '#ffb347' }))));
}
function drawInfra() {
  const items = [];
  if (S.layers.nuclear) NUC_D.forEach(n => items.push({ kind: 'nuclear', lat: n[2], lon: n[3], n }));
  if (S.layers.bases) OSM_D.askeri.forEach(x => items.push({ kind: 'askeri', lat: x.lat, lon: x.lon, x }));
  if (S.layers.ports) OSM_D.liman.forEach(x => items.push({ kind: 'liman', lat: x.lat, lon: x.lon, x }));
  if (items.length > infraLayer.cap) allocLayer(infraLayer, items.length + 256);
  items.forEach((it, i) => writeSlot(infraLayer, i, { lat: it.lat, lon: it.lon, alt: .0005, color: INFRA[it.kind].renk, size: it.kind === 'nuclear' ? 11 : 9, shape: INFRA[it.kind].shape }));
  infraLayer.items = items; infraLayer.hi = items.length; flush(infraLayer);
  if (map2dReady) map2d.getSource('infra').setData(FC(items.map((it, i) => pt(it.lon, it.lat, { i, c: INFRA[it.kind].renk }))));
}
function lineMesh(old, lines, alt, opacity) {
  if (old) { scene.remove(old); old.geometry.dispose(); }
  if (!lines.length) return null;
  const pos = [], col = [];
  for (const l of lines) {
    col3.set(l.c);
    for (let i = 0; i < l.pts.length - 1; i++) {
      const a = l.pts[i], b = l.pts[i + 1];
      if (Math.abs(a[0] - b[0]) > 180) continue;    // 180° meridyenini kesen parçalar
      for (const p of [a, b]) { const o = pos.length; pos.push(0, 0, 0); setXYZ(pos, o, p[1], p[0], alt); col.push(col3.r, col3.g, col3.b); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity, depthWrite: false }));
  m.renderOrder = 4; scene.add(m); return m;
}
function drawLines() {
  const cl = S.layers.cables && CABLES_D ? CABLES_D.flatMap(c => c.l.map(pts => ({ pts, c: c.c || '#22d3ee' }))) : [];
  cableMesh = lineMesh(cableMesh, cl, .0006, .7);
  const pl = S.layers.pipes ? OSM_D.boru.map(p => ({ pts: p.l, c: /gas/.test(p.s) ? '#facc15' : '#f97316' })) : [];
  pipeMesh = lineMesh(pipeMesh, pl, .0006, .9);
  if (map2dReady) {
    map2d.getSource('cables').setData(FC(cl.map(l => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: l.pts }, properties: { c: l.c } }))));
    map2d.getSource('pipes').setData(FC(pl.map(l => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: l.pts }, properties: { c: l.c } }))));
  }
}
const jamCol = r => r >= .5 ? '#ef4444' : r >= .25 ? '#fb923c' : '#facc15';
function drawJam() {
  if (jamMeshObj) { scene.remove(jamMeshObj); jamMeshObj.geometry.dispose(); jamMeshObj = null; }
  const cells = S.layers.jam ? JAM_D : [];
  if (cells.length) {
    const pos = [], col = [];
    for (const [la, lo, r] of cells) {
      col3.set(jamCol(r));
      const q = [[la, lo], [la + 1, lo], [la + 1, lo + 1], [la, lo], [la + 1, lo + 1], [la, lo + 1]];
      for (const [a, b] of q) { const o = pos.length; pos.push(0, 0, 0); setXYZ(pos, o, a, b, .0007); col.push(col3.r, col3.g, col3.b); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    jamMeshObj = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .38, depthWrite: false, side: THREE.DoubleSide }));
    jamMeshObj.renderOrder = 3; scene.add(jamMeshObj);
  }
  if (map2dReady) map2d.getSource('jam').setData(FC(cells.map(([la, lo, r, n]) => ({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[lo, la], [lo + 1, la], [lo + 1, la + 1], [lo, la + 1], [lo, la]]] }, properties: { c: jamCol(r), r, n } }))));
}
function jamAt(lat, lon) { return S.layers.jam ? JAM_D.find(([la, lo]) => lat >= la && lat < la + 1 && lon >= lo && lon < lo + 1) : null; }
async function loadFires() {
  try { const d = await (await fetch('/api/fires')).json(); if (d.ok) { FIRES_D = d.data; if (S.layers.fires) drawFires(); } } catch { }
  setTimeout(loadFires, 15 * 60e3);
}
async function loadJam() {
  try { JAM_D = (await (await fetch('/api/jam')).json()).cells || []; drawJam(); checkZones('jam', JAM_D); } catch { }
  setTimeout(loadJam, 60e3);
}
async function loadStatic(kind) {
  try {
    const d = await (await fetch('/api/layer?kind=' + kind)).json();
    if (d.error) throw new Error(d.error);
    if (kind === 'nuclear') { NUC_D = d.data; drawInfra(); } else { CABLES_D = d.data; drawLines(); }
  } catch (e) { toast((kind === 'nuclear' ? 'Nükleer' : 'Kablo') + ' verisi alınamadı: ' + e.message); }
}
function osmSoon() { clearTimeout(osmTimer); osmTimer = setTimeout(loadOSM, 1200); }
async function loadOSM() {
  const kinds = [['askeri', 'bases'], ['liman', 'ports'], ['boru', 'pipes']].filter(([, l]) => S.layers[l]);
  if (!kinds.length) return;
  const v = view(); if (v.altitude > .45) return;
  const span = Math.min(7, Math.max(1.5, v.altitude * 16)), cos = Math.max(.3, Math.cos(v.lat * D2R));
  const s = v.lat - span / 2, n = v.lat + span / 2, w = v.lng - span / 2 / cos, e = v.lng + span / 2 / cos;
  for (const [k] of kinds) {
    try {
      const d = await (await fetch(`/api/layer?kind=${k}&s=${s.toFixed(2)}&w=${w.toFixed(2)}&n=${n.toFixed(2)}&e=${e.toFixed(2)}`)).json();
      if (d.error) throw new Error(d.error);
      const key = x => x.u || x.n + x.l?.[0];
      const m = new Map(OSM_D[k].map(x => [key(x), x])); d.data.forEach(x => m.set(key(x), x));
      OSM_D[k] = [...m.values()].slice(-4000);
    } catch (e) {
      if (Date.now() - (loadOSM.warned || 0) > 120e3) { loadOSM.warned = Date.now(); toast('OSM: ' + e.message); }
      clearTimeout(loadOSM.retry); loadOSM.retry = setTimeout(loadOSM, 180e3); break;
    }
  }
  drawInfra(); drawLines();
}
async function setRadar(on) {
  if (!map2dReady) { if (on) toast('Yağış radarı 2D haritada görünür (V ile geç)'); return; }
  if (map2d.getLayer('radar')) map2d.removeLayer('radar');
  if (map2d.getSource('radar')) map2d.removeSource('radar');
  if (!on) return;
  try {
    const d = await (await fetch('/api/radar')).json();
    const fr = d.data?.frames?.filter(f => f.t <= Date.now()).pop();
    if (!d.ok || !fr) throw new Error(d.err || 'kare yok');
    map2d.addSource('radar', { type: 'raster', tiles: [`${d.data.host}${fr.path}/256/{z}/{x}/{y}/2/1_1.png`], tileSize: 256, maxzoom: 7, attribution: 'RainViewer' });
    map2d.addLayer({ id: 'radar', type: 'raster', source: 'radar', paint: { 'raster-opacity': .65 } }, 'c-fill');
    toast('Radar: ' + new Date(fr.t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }));
  } catch (e) { toast('Radar alınamadı: ' + e.message); }
}
function toggleExtra(k) {
  S.layers[k] = !S.layers[k]; lsSet('layers', S.layers);
  if (k === 'fires') drawFires();
  if (k === 'jam') drawJam();
  if (k === 'nuclear') { if (S.layers.nuclear && !NUC_D.length) loadStatic('nuclear'); else drawInfra(); }
  if (k === 'cables') { if (S.layers.cables && !CABLES_D) loadStatic('cables'); else drawLines(); }
  if (['bases', 'ports', 'pipes'].includes(k)) {
    if (S.layers[k]) { if (view().altitude > .45) toast('OSM katmanı için bölgeye yakınlaş (irtifa < 2.800 km)'); loadOSM(); }
    drawInfra(); drawLines();
  }
  if (k === 'radar') setRadar(S.layers.radar);
  if (k === 'milheat') { if (S.layers.milheat) loadMilHeat(); else drawMilHeat(); }
  drawLayers();
}
function init2DExtra() {
  for (const id of ['fires', 'infra', 'jam', 'cables', 'pipes', 'zones', 'sats', 'orbit', 'milheat']) map2d.addSource(id, { type: 'geojson', data: FC([]) });
  map2d.addLayer({ id: 'milheat', type: 'fill', source: 'milheat', paint: { 'fill-color': ['get', 'c'], 'fill-opacity': .4 } }, 'darkref');
  map2d.addLayer({ id: 'orbit', type: 'line', source: 'orbit', paint: { 'line-color': ['get', 'c'], 'line-width': 1.5, 'line-opacity': .8, 'line-dasharray': [2, 1] } });
  map2d.addLayer({ id: 'sats', type: 'circle', source: 'sats', paint: { 'circle-radius': ['get', 'r'], 'circle-color': ['get', 'c'], 'circle-stroke-color': '#02050a', 'circle-stroke-width': .8 } });
  map2d.addLayer({ id: 'jam', type: 'fill', source: 'jam', paint: { 'fill-color': ['get', 'c'], 'fill-opacity': .35 } }, 'darkref');
  map2d.addLayer({ id: 'cables', type: 'line', source: 'cables', paint: { 'line-color': ['get', 'c'], 'line-width': 1.2, 'line-opacity': .75 } });
  map2d.addLayer({ id: 'pipes', type: 'line', source: 'pipes', paint: { 'line-color': ['get', 'c'], 'line-width': 2, 'line-dasharray': [2, 1] } });
  map2d.addLayer({ id: 'zones', type: 'line', source: 'zones', paint: { 'line-color': '#ffd60a', 'line-width': 1.5, 'line-dasharray': [3, 2] } });
  map2d.addLayer({ id: 'fires', type: 'circle', source: 'fires', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 1.5, 8, 4], 'circle-color': ['get', 'c'], 'circle-opacity': .85 } });
  map2d.addLayer({ id: 'infra', type: 'circle', source: 'infra', paint: { 'circle-radius': 5, 'circle-color': ['get', 'c'], 'circle-stroke-color': '#02050a', 'circle-stroke-width': 1.3 } });
  setTimeout(() => { drawFires(); drawInfra(); drawLines(); drawJam(); drawZones(); drawSats(); drawMilHeat(); if (satSel) drawOrbit(satSel); if (S.layers.radar) setRadar(true); }, 50);
}

// ================================================================== izleme listesi + bölge alarmları + bildirimler
S.watch = ls('watch', []); S.zones = ls('zones', []); S.alerts = ls('alerts', []);
const fired = new Map();
const ZONE_C = { mil: 'Askerî uçak girerse', emerg: 'Acil durum uçağı', quake: 'Deprem ≥ M4.5', conflict: 'Çatışma olayı', sea: 'Deniz anomalisi', jam: 'GPS karıştırma' };
function beep() {
  try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain();
    o.frequency.value = 880; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(.15, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + .5); o.start(); o.stop(a.currentTime + .5); } catch { }
}
function alarm(key, text, lat, lon, ref) {
  if (Date.now() - (fired.get(key) || 0) < 30 * 60e3) return;
  fired.set(key, Date.now());
  S.alerts.unshift({ t: Date.now(), text, lat, lon, ref }); S.alerts = S.alerts.slice(0, 100); lsSet('alerts', S.alerts);
  const now = Date.now(); alarm.ts = (alarm.ts || []).filter(t => now - t < 15000);
  if (alarm.ts.length < 3) {        // bildirim yağmurunu önle: 15 sn'de en fazla 3 bildirim, gerisi sadece geçmişe yazılır
    alarm.ts.push(now); toast('🔔 ' + text); beep();
    try { if (window.Notification && Notification.permission === 'granted') new Notification('Dünya Nabzı · Alarm', { body: text, tag: key, icon: 'img/icon-192.png' }); } catch { }
  }
  $('nalert').textContent = S.alerts.filter(a => Date.now() - a.t < 3600e3).length || '';
  if (S.tab === 'pins') drawList();
}
const inZone = (z, la, lo) => km(z.lat, z.lon, la, lo) <= z.r;
function checkWatchAc(rows) {
  const w = S.watch.filter(x => x.k === 'ac'); if (!w.length && !S.zones.length) return;
  for (const r of rows) {
    for (const x of w) {
      const q = x.q.toUpperCase();
      if ((r[1] && r[1].toUpperCase().startsWith(q)) || (r[11] && r[11].toUpperCase() === q) || r[0].toUpperCase() === q || (r[10] && r[10].toUpperCase() === q))
        alarm('w-ac-' + r[0], `İzlenen uçak görüldü: ${acName(r)} ${r[10] || ''} (${x.q})`, r[3], r[4], { ac: r[0] });
    }
    if (r[9] > 0) for (const z of S.zones) if (((r[9] === 1 && z.c.mil) || (r[9] === 2 && z.c.emerg)) && inZone(z, r[3], r[4]))
      alarm(`z-${z.id}-${r[0]}`, `${z.name}: ${r[9] === 2 ? 'acil durum uçağı' : 'askerî uçak'} ${acName(r)} ${r[10] || ''}`, r[3], r[4], { ac: r[0] });
  }
}
function checkWatchShips(rows) {
  const w = S.watch.filter(x => x.k === 'ship'); if (!w.length) return;
  for (const r of rows) for (const x of w) {
    const q = x.q.toUpperCase();
    if (r[0] === x.q || (r[1] && r[1].toUpperCase().includes(q))) alarm('w-sh-' + r[0], `İzlenen gemi: ${r[1] || r[0]} (${x.q})`, r[2], r[3], { sh: r[0] });
  }
}
function checkEvents() {
  const now = Date.now(), recent = S.ev.filter(e => now - e.t < 3 * 3600e3);
  for (const x of S.watch.filter(x => x.k === 'news')) {
    const q = x.q.toLocaleLowerCase('tr-TR');
    for (const e of recent) if ((e.title + ' ' + (e.orig || '')).toLocaleLowerCase('tr-TR').includes(q)) alarm('w-n-' + x.id + e.id, `"${x.q}": ${T(e)}`, e.lat, e.lon, { ev: e.id });
  }
  for (const z of S.zones) for (const e of recent) {
    if (!inZone(z, e.lat, e.lon)) continue;
    const hit = (z.c.quake && e.cat === 'deprem' && e.mag >= 4.5) || (z.c.conflict && e.cat === 'catisma' && e.sev >= 60) || (z.c.sea && e.cat === 'deniz') || (z.c.emerg && e.cat === 'ucak');
    if (hit) alarm(`z-${z.id}-${e.id}`, `${z.name}: ${T(e)}`, e.lat, e.lon, { ev: e.id });
  }
}
function checkZones(kind, cells) {
  for (const z of S.zones) if (z.c.jam) for (const [la, lo, r] of cells)
    if (inZone(z, la + .5, lo + .5) && r >= .25) alarm(`z-${z.id}-jam-${la}-${lo}`, `${z.name}: GPS karıştırma (%${Math.round(r * 100)} uçak etkilenmiş)`, la + .5, lo + .5, {});
}
function circlePts(z) {
  const pts = [], R = z.r / 6371;
  for (let i = 0; i <= 72; i++) {
    const th = i * 5 * D2R, f1 = z.lat * D2R, l1 = z.lon * D2R;
    const f2 = Math.asin(Math.sin(f1) * Math.cos(R) + Math.cos(f1) * Math.sin(R) * Math.cos(th));
    const l2 = l1 + Math.atan2(Math.sin(th) * Math.sin(R) * Math.cos(f1), Math.cos(R) - Math.sin(f1) * Math.sin(f2));
    pts.push([f2 / D2R, ((l2 / D2R + 540) % 360) - 180]);
  }
  return pts;
}
function drawZones() {
  draw.tk = null; draw();
  if (map2dReady) map2d.getSource('zones').setData(FC(S.zones.map(z => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: circlePts(z).map(p => [p[1], p[0]]) }, properties: {} }))));
}
function drawWatch() {
  $('watchlist').innerHTML =
    S.watch.map(x => `<div class="wl"><i>${{ ac: '✈', ship: '⛴', news: '📰' }[x.k]}</i><span>${esc(x.q)}</span><button data-wdel="${x.id}" aria-label="Sil">×</button></div>`).join('') +
    S.zones.map(z => `<div class="wl zone"><i>◎</i><span>${esc(z.name)} · ${z.r} km<small>${Object.entries(z.c).filter(([, v]) => v).map(([k]) => ZONE_C[k]).join(', ')}</small></span><button data-zgo="${z.id}" aria-label="Git">↗</button><button data-zdel="${z.id}" aria-label="Sil">×</button></div>`).join('') ||
    '<div class="empty" style="padding:4px 0;text-align:left">Henüz izleme yok.</div>';
  $('notifbtn').hidden = !window.Notification || Notification.permission === 'granted';
}
function addWatch() {
  const q = $('wq').value.trim(); if (!q) return;
  S.watch.push({ id: Date.now().toString(36), k: $('wk').value, q }); lsSet('watch', S.watch);
  $('wq').value = ''; drawWatch(); askNotif();
  checkWatchAc(S.ac); checkWatchShips(S.sh); checkEvents();
}
function addZone() {
  const v = view(), c = countryAt(v.lat, v.lng, false);
  const r = Math.round(Math.max(50, Math.min(800, v.altitude * 900)) / 10) * 10;
  S.zones.push({ id: Date.now().toString(36), name: c ? c.name : fmtLL(v.lat, v.lng), lat: +v.lat.toFixed(3), lon: +v.lng.toFixed(3), r, c: { mil: true, emerg: true, quake: true, conflict: true, sea: true, jam: true } });
  lsSet('zones', S.zones); drawWatch(); drawZones(); askNotif();
  toast(`Alarm bölgesi kuruldu: ekran merkezi, ${r} km yarıçap`);
}
function askNotif() { try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission().then(drawWatch); } catch { } }

// ================================================================== brifing
let BRIEF_D = null;
const mdHTML = t => esc(t).split('\n').map(l => l.startsWith('## ') ? `<h3>${l.slice(3)}</h3>` : l.startsWith('- ') ? `<li>${l.slice(2)}</li>` : l.trim() ? `<p>${l}</p>` : '').join('').replace(/(<li>.*?<\/li>)+/g, m => `<ul>${m}</ul>`).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
async function loadBrief() {
  try {
    BRIEF_D = await (await fetch('/api/brief')).json();
    const first = (BRIEF_D.text || '').split('\n').find(l => l.trim() && !l.startsWith('#')) || '';
    if (!BRIEF_D.t) { clearTimeout(loadBrief.h); loadBrief.h = setTimeout(loadBrief, 20e3); }
    $('brief').innerHTML = `<p>${esc(first.replace(/^- /, ''))}</p><button id="briefopen">${BRIEF_D.ai ? 'Yapay zekâ brifingi' : 'Tam brifing'} · ${BRIEF_D.t ? ago(BRIEF_D.t) + ' önce' : 'hazırlanıyor'} →</button>`;
  } catch { }
  clearTimeout(loadBrief.t); loadBrief.t = setTimeout(loadBrief, 5 * 60e3);
}
function showBrief() {
  if (!BRIEF_D) return;
  openDetail(`<div class="k">Durum brifingi · ${BRIEF_D.ai ? 'yapay zekâ (Claude)' : 'otomatik kurallı özet'} · ${BRIEF_D.t ? utcStr(BRIEF_D.t) : ''}</div>
    <h2>Dünyada son 24 saat</h2>${BRIEF_D.note ? `<p class="warn">${esc(BRIEF_D.note)}</p>` : ''}<div class="md">${mdHTML(BRIEF_D.text || '')}</div>
    ${BRIEF_D.ai ? '' : '<p class="hint" style="color:var(--dim);font-size:11.5px">ayarlar.json\'a anthropic_api_key eklenirse brifing yapay zekâ ile yazılır.</p>'}`);
}

// ================================================================== ülke trendi + PDF rapor
async function trendSVG(iso) {
  try {
    const d = await (await fetch('/api/trend?cc=' + iso)).json();
    const days = 30, end = Math.floor(Date.now() / 864e5) * 864e5, start = end - (days - 1) * 864e5;
    const bins = Array.from({ length: days }, () => ({}));
    for (const r of d.days) { const i = Math.round((r.d - start) / 864e5); if (i >= 0 && i < days) bins[i][r.cat] = (bins[i][r.cat] || 0) + r.n; }
    const max = Math.max(1, ...bins.map(b => Object.values(b).reduce((a, x) => a + x, 0)));
    const W = 340, H = 70, bw = W / days;
    let bars = '';
    bins.forEach((b, i) => { let y = H; for (const [k, n] of Object.entries(b)) { const h = n / max * (H - 4); y -= h; bars += `<rect x="${(i * bw + 1).toFixed(1)}" y="${y.toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${h.toFixed(1)}" fill="${(CATS[k] || CATS.diger).renk}"/>`; } });
    const since = d.arsiv?.since ? Math.round((Date.now() - d.arsiv.since) / 864e5) : 0;
    return `<div class="k" style="margin:4px 0 6px">Son 30 gün · günlük olay (arşiv ${since < 1 ? 'bugün başladı' : since + ' günlük'})</div><svg viewBox="0 0 ${W} ${H + 12}" class="trend">${bars}<text x="0" y="${H + 10}">-30 g</text><text x="${W - 26}" y="${H + 10}">bugün</text></svg>`;
  } catch { return ''; }
}
function snapshot() {
  try {
    if (is2D && map2d) return map2d.getCanvas().toDataURL('image/jpeg', .85);
    renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', .85);
  } catch { return ''; }
}
async function report(iso) {
  const f = COUNTRIES.find(f => f.__c.iso === iso); if (!f) return;
  const c = f.__c, now = Date.now(), win = S.ev.filter(e => e.cc === iso && now - e.t < 72 * 3600e3);
  const top = [...win].sort((a, b) => b.sev - a.sev || b.t - a.t).slice(0, 40);
  const by = {}; win.forEach(e => { by[e.cat] = (by[e.cat] || 0) + 1; });
  const ac = S.ac.filter(p => inCountry(c, ...acNow(p)));
  const w = window.open('', '_blank'); if (!w) return toast('Açılır pencere engellendi');
  const img = snapshot(), tr = await trendSVG(iso);
  w.document.write(`<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>${esc(c.name)} · Durum raporu</title><style>
    body{font:12px/1.5 Inter,Arial,sans-serif;color:#111;margin:28px}h1{margin:0;font-size:24px}h2{font-size:14px;margin:18px 0 6px;border-bottom:2px solid #111;padding-bottom:3px}
    .m{color:#555}table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #ddd;padding:4px;text-align:left;vertical-align:top}th{background:#f2f2f2}
    .k{display:flex;gap:18px;flex-wrap:wrap}.k div{border:1px solid #ccc;padding:6px 10px}.k b{font-size:18px;display:block}img{width:100%;max-height:330px;object-fit:cover;border:1px solid #ccc}
    .trend rect{}.trend text{font-size:8px;fill:#555}svg{width:100%;height:auto}@page{margin:14mm}</style></head><body>
    <h1>${esc(c.name)} · Durum raporu</h1><div class="m">Dünya Nabzı OSINT · ${new Date().toLocaleString('tr-TR')} · son 72 saat · açık kaynaklardan otomatik derlenmiştir</div>
    ${img ? `<h2>Harita</h2><img src="${img}">` : ''}
    <h2>Özet</h2><div class="k"><div><b>${win.length}</b>olay</div><div><b>${win.filter(e => e.cat === 'catisma').length}</b>çatışma</div><div><b>${win.filter(e => e.verify === 'doğrulanmış').length}</b>doğrulanmış haber</div><div><b>${Math.round(S.scores.get(iso)?.s || 0)}</b>risk puanı</div><div><b>${ac.length}</b>hava sahasında uçak (${ac.filter(p => p[9] === 1).length} askerî)</div></div>
    <p>${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${(CATS[k] || CATS.diger).ad}: ${n}`).join(' · ')}</p>
    ${tr ? `<h2>30 günlük eğilim</h2>${tr}` : ''}
    <h2>Öne çıkan olaylar</h2><table><tr><th>Zaman (UTC)</th><th>Olay</th><th>Konum</th><th>Doğrulama</th><th>Kaynak</th></tr>
    ${top.map(e => `<tr><td>${utcStr(e.t)}</td><td>${esc(T(e))}${e.celiski ? `<br><i style="color:#b00">${esc(e.celiski)}</i>` : ''}</td><td>${esc(e.place || '')}</td><td>${esc(e.verify || '—')}${e.nsrc ? ' (' + e.nsrc + ')' : ''}</td><td>${esc(e.src)}</td></tr>`).join('')}</table>
    <p class="m" style="margin-top:16px">Not: Tek kaynaklı ve Telegram kaynaklı iddialar doğrulanmamıştır. Konumlar metinden çıkarılmış olabilir (hassasiyet: şehir/ülke).</p>
    <script>setTimeout(()=>print(),600)<\/script></body></html>`);
  w.document.close();
}

// ================================================================== zaman makinesi
let playT = null, histLoaded = false;
async function ensureHistory() {
  if (histLoaded) return; histLoaded = true;
  const now = Date.now();
  try {
    const d = await (await fetch(`/api/history?from=${now - 7 * 864e5}&to=${now - 70 * 3600e3}`)).json();
    const have = new Set(S.ev.map(e => e.id));
    const old = d.events.filter(e => !have.has(e.id)).map(e => { const c = countryAt(e.lat, e.lon); return Object.assign(e, { arch: true }, c ? { cc: c.iso, cname: c.name } : {}); });
    S.ev = S.ev.concat(old); toast(`Arşivden ${old.length} eski olay yüklendi`); draw();
  } catch { toast('Arşiv okunamadı'); }
}
function togglePlay() {
  if (playT) { clearInterval(playT); playT = null; $('tlplay').textContent = '▶ Oynat'; $('tlsel').textContent = S.hours ? 'seçimi temizle ×' : ''; return; }
  const H = TL_H, end = Math.ceil(Date.now() / HOUR) * HOUR, win = H > 72 ? 12 : 6;
  let t = end - H * HOUR;
  $('tlplay').textContent = '❚❚ Durdur'; ctl.autoRotate = false;
  playT = setInterval(() => {
    S.hours = [t, t + win * HOUR]; draw();
    $('tlsel').textContent = `▶ ${new Date(t).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} → +${win} sa · durdurmak için tıkla`;
    t += HOUR;
    if (t + win * HOUR > end) { togglePlay(); S.hours = null; draw(); }
  }, 450);
}

// ================================================================== PWA
try { if ('serviceWorker' in navigator && (location.hostname === 'localhost' || location.protocol === 'https:')) navigator.serviceWorker.register('sw.js'); } catch { }

// ================================================================== arayüz olayları
$('viewbtn').addEventListener('click', () => set2D(!is2D));
$('wadd').addEventListener('click', addWatch);
$('wq').addEventListener('keydown', ev => { if (ev.key === 'Enter') addWatch(); });
$('zadd').addEventListener('click', addZone);
$('notifbtn').addEventListener('click', askNotif);
$('watchlist').addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.wdel) { S.watch = S.watch.filter(x => x.id !== b.dataset.wdel); lsSet('watch', S.watch); }
  if (b.dataset.zdel) { S.zones = S.zones.filter(x => x.id !== b.dataset.zdel); lsSet('zones', S.zones); drawZones(); }
  if (b.dataset.zgo) { const z = S.zones.find(x => x.id === b.dataset.zgo); if (z) flyTo(z.lat, z.lon, Math.max(.15, z.r / 900)); }
  drawWatch();
});
$('brief').addEventListener('click', ev => { if (ev.target.closest('#briefopen')) showBrief(); });
$('perfyes').addEventListener('click', () => set2D(true));
$('perfno').addEventListener('click', () => { $('perf').hidden = true; });
$('modes').innerHTML = MODES.map(([k, ad]) => `<button data-m="${k}">${ad}</button>`).join('');
$('spans').innerHTML = SPANS.map(([h, ad]) => `<button data-h="${h}" class="${S.span === h ? 'on' : ''}">${ad}</button>`).join('');
$('regions').innerHTML = REGIONS.map(([ad], i) => `<button data-r="${i}">${ad}</button>`).join('');
$('lang').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.l === S.lang));

$('layers').addEventListener('click', ev => {
  const b = ev.target.closest('.lay'); if (!b) return;
  if (b.dataset.cat) { const k = b.dataset.cat; S.off.has(k) ? S.off.delete(k) : S.off.add(k); lsSet('off', [...S.off]); return draw(); }
  if (b.dataset.extra) return toggleExtra(b.dataset.extra);
  if (b.dataset.sh) { const k = b.dataset.sh; S.shOff.has(k) ? S.shOff.delete(k) : S.shOff.add(k); lsSet('shOff', [...S.shOff]); refreshAcSizes(); if (is2D) draw2DMoving(); return drawLayers(); }
  if (b.dataset.ac) { const k = +b.dataset.ac; S.acOff.has(k) ? S.acOff.delete(k) : S.acOff.add(k); lsSet('acOff', [...S.acOff]); refreshAcSizes(); return drawLayers(); }
  const k = b.dataset.layer;
  if (k === 'flights') return setFlights(!S.layers.flights);
  if (k === 'ships') return setShips(!S.layers.ships);
  if (b.dataset.sat) { const g = b.dataset.sat; S.satOn.has(g) ? S.satOn.delete(g) : S.satOn.add(g); lsSet('satOn', [...S.satOn]); if (g === 'starlink' && S.satOn.has(g)) toast('Starlink ~7000 uydu: zayıf bilgisayarda kasabilir'); loadSats(); return drawLayers(); }
  if (k === 'sats') { S.layers.sats = !S.layers.sats; lsSet('layers', S.layers); if (!S.layers.sats) { satSel = null; drawOrbit(null); } loadSats(); return drawLayers(); }
  S.layers[k] = !S.layers[k]; lsSet('layers', S.layers);
  if (k === 'countries') refreshChoropleth(true);
  if (k === 'clouds') applyMode();
  draw();
});
$('kpi').addEventListener('click', ev => { const b = ev.target.closest('[data-id]'); if (b) { const e = S.ev.find(x => x.id === b.dataset.id); if (e) select(e, true); } });
$('modes').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; S.mode = b.dataset.m; lsSet('mode', S.mode); applyMode(); hud(); draw(); });
$('spans').addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  S.span = +b.dataset.h; S.hours = null; lsSet('span', S.span);
  if (S.span === 168 || S.span === 0) ensureHistory();
  $('spans').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); draw();
});
$('lang').addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  S.lang = b.dataset.l; lsSet('lang', S.lang);
  $('lang').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  draw(); if (S.sel) select(S.sel, false);
});
$('minsev').addEventListener('input', ev => { S.minSev = +ev.target.value; $('minsevv').textContent = S.minSev; draw(); });
$('hot').addEventListener('click', ev => { const b = ev.target.closest('.hot'); if (b) countryDossier(b.dataset.iso, true); });
$('regions').addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  const [, lat, lng, altitude] = REGIONS[+b.dataset.r]; ctl.autoRotate = false;
  flyTo(lat, lng, altitude, 1300);
});
$('tabs').addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  S.tab = b.dataset.tab; $('tabs').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  drawList();
});
$('list').addEventListener('click', ev => {
  if (ev.target.closest('.cases')) { if (ev.target.closest('.cn,#casesel,.cren')) return; caseClick(ev); return; }
  const al = ev.target.closest('[data-alert]');
  if (al) { const a = S.alerts[+al.dataset.alert]; if (!a) return; const r = a.ref || {};
    if (r.ac && S.acMap.get(r.ac)) return showFlight(S.acMap.get(r.ac), true);
    if (r.sh && S.shMap.get(r.sh)) return showShip(S.shMap.get(r.sh), true);
    const e = r.ev && S.ev.find(x => x.id === r.ev); if (e) return select(e, true);
    return flyTo(a.lat, a.lon, .4); }
  const b = ev.target.closest('.it'); if (!b) return;
  if (b.dataset.ac) { const p = S.acMap.get(b.dataset.ac); if (p) showFlight(p, true); return; }
  if (b.dataset.sh) { const r = S.shMap.get(b.dataset.sh); if (r) showShip(r, true); return; }
  const e = S.ev.find(x => x.id === b.dataset.id) || S.pins.get(b.dataset.id); if (e) select(e, true);
});
$('list').addEventListener('change', ev => { if (ev.target.id === 'casesel') { S.caseId = ev.target.value; saveCases(); drawList(); } });
$('list').addEventListener('input', ev => { const n = ev.target.closest('.cn'); const c = activeCase(); if (n && c && c.items[+n.dataset.i]) { c.items[+n.dataset.i].note = n.textContent; saveCases(); } });
$('q').addEventListener('input', ev => { S.q = ev.target.value.trim().toLocaleLowerCase('tr-TR'); draw(); });
$('chips').addEventListener('click', ev => {
  const k = ev.target.dataset.clear; if (!k) return;
  if (k === 'country') return setCountry(null);
  if (k === 'hours') S.hours = null;
  if (k === 'sev') { S.minSev = 0; $('minsev').value = 0; $('minsevv').textContent = 0; }
  draw();
});
$('dclose').addEventListener('click', closeDetail);
$('detail').addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.id) { const e = S.ev.find(x => x.id === b.dataset.id); if (e) select(e, true); return; }
  if (b.dataset.act === 'filter') { setCountry(S.country === b.dataset.iso ? null : b.dataset.iso); return countryDossier(b.dataset.iso, false); }
  if (b.dataset.act === 'zoomc') return countryDossier(b.dataset.iso, true);
  if (b.dataset.act === 'report') return report(b.dataset.iso);
  if (b.dataset.act === 'case') {
    if (satSel) return addToCase({ k: 'note', id: 'sat' + satSel.norad, title: '🛰 ' + satSel.name + ' · NORAD ' + satSel.norad, lat: satSel.p?.lat, lon: satSel.p?.lon, t: Date.now() });
    if (S.selAc) { const p = S.selAc, [la, lo] = acNow(p); return addToCase({ k: 'ac', id: p[0], title: acName(p) + (p[10] ? ' · ' + p[10] : ''), lat: la, lon: lo, t: Date.now() }); }
    if (S.selSh) { const r = S.selSh; return addToCase({ k: 'sh', id: r[0], title: (r[1] || 'MMSI ' + r[0]), lat: r[2], lon: r[3], t: Date.now() }); }
    if (S.sel) return addToCase({ k: 'ev', id: S.sel.id, title: T(S.sel), lat: S.sel.lat, lon: S.sel.lon, t: S.sel.t, url: S.sel.url });
  }
  if (b.dataset.act === 'satcase') { const s = satSel; if (s) addToCase({ k: 'note', id: 'sat' + s.norad, title: '🛰 ' + s.name + ' · NORAD ' + s.norad, lat: s.p?.lat, lon: s.p?.lon, t: Date.now() }); return; }
  if (b.dataset.act === 'satfollow' && satSel) { const p = satPos(satSel); return flyTo(p.lat, p.lon, Math.max(.6, satAlt(p.h) + .5), 1000); }
  if (b.dataset.act === 'card' && S.sel) return openCard(S.sel);
  if (b.dataset.act === 'zoomll') { const [la, lo] = b.dataset.ll.split(',').map(Number); return flyTo(la, lo, .12, 1000); }
  if (b.dataset.act === 'follow' && S.selAc) { S.follow = !S.follow; toast(S.follow ? 'Kamera uçağı takip ediyor (sürükleyince durur)' : 'Takip kapandı'); return showFlight(S.selAc, false); }
  if (b.dataset.act === 'pin' && S.sel) {
    S.pins.has(S.sel.id) ? S.pins.delete(S.sel.id) : S.pins.set(S.sel.id, S.sel); savePins();
    toast(S.pins.has(S.sel.id) ? 'Takip listesine eklendi' : 'Takipten çıkarıldı'); select(S.sel, false);
  }
  const ll = b.dataset.act === 'copy' && S.sel ? `${S.sel.lat}, ${S.sel.lon}` : b.dataset.act === 'copyll' ? b.dataset.ll : null;
  if (ll) navigator.clipboard?.writeText(ll).then(() => toast('Kopyalandı: ' + ll), () => toast(ll));
});
$('leds').addEventListener('click', ev => { if (!ev.target.closest('#srcbtn')) return; const p = $('srcpop'); p.hidden = !p.hidden; if (!p.hidden) drawSources(); });
addEventListener('pointerdown', ev => { if (!ev.target.closest('#srcpop,#leds')) $('srcpop').hidden = true; });
$('tick').addEventListener('click', ev => { const a = ev.target.closest('a[data-id]'); if (a) { const e = S.ev.find(x => x.id === a.dataset.id); if (e) select(e, true); } });
$('refresh').addEventListener('click', () => { loadEvents(true); flVer = 0; loadFlights(); toast('Yenileniyor…'); });
$('csv').addEventListener('click', () => {
  const rows = exportRows(); if (!rows.length) return toast('Dışa aktarılacak kayıt yok');
  const cols = Object.keys(rows[0]);
  const csv = '\ufeff' + [cols.join(';')].concat(rows.map(r => cols.map(c => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(';'))).join('\n');
  download(`dunya-nabzi-${S.tab}-${stamp()}.csv`, csv, 'text/csv;charset=utf-8'); toast(`${rows.length} kayıt CSV olarak indirildi`);
});
$('json').addEventListener('click', () => {
  const rows = exportRows(); download(`dunya-nabzi-${S.tab}-${stamp()}.json`, JSON.stringify(rows, null, 2), 'application/json'); toast(`${rows.length} kayıt JSON olarak indirildi`);
});
$('tl').addEventListener('mousemove', ev => {
  const b = tlBins[tlIndex(ev)]; if (!b) return;
  const tip = $('tltip'), parts = Object.entries(b.n).sort((a, c) => c[1] - a[1]).map(([k, n]) => `<span style="color:${CATS[k].renk}">■</span> ${CATS[k].ad} ${n}`).join('<br>');
  tip.innerHTML = `<b>${utcStr(b.t0).slice(5)} · ${b.tot} olay</b>${parts ? '<br>' + parts : ''}`;
  tip.style.display = 'block'; tip.style.left = Math.min(innerWidth - 190, ev.clientX + 12) + 'px'; tip.style.top = (ev.clientY - 20 - tip.offsetHeight) + 'px';
});
$('tl').addEventListener('mouseleave', () => { $('tltip').style.display = 'none'; });
let drag = null;
$('tl').addEventListener('mousedown', ev => { drag = tlIndex(ev); });
addEventListener('mouseup', ev => {
  if (drag == null) return;
  if (ev.target === $('tl')) {
    const a = Math.min(drag, tlIndex(ev)), b = Math.max(drag, tlIndex(ev));
    const t0 = tlBins[a].t0, t1 = tlBins[b].t0 + HOUR;
    S.hours = S.hours && S.hours[0] === t0 && S.hours[1] === t1 ? null : [t0, t1]; draw();
  }
  drag = null;
});
$('tlsel').addEventListener('click', () => { if (playT) togglePlay(); S.hours = null; draw(); });
$('tlplay').addEventListener('click', togglePlay);
addEventListener('keydown', ev => {
  if (ev.target.tagName === 'INPUT') { if (ev.key === 'Escape') ev.target.blur(); return; }
  if (ev.key === '/') { ev.preventDefault(); $('q').focus(); }
  else if (ev.key === 'Escape') closeDetail();
  else if (ev.key === 'r' || ev.key === 'R') { loadEvents(true); flVer = 0; loadFlights(); }
  else if (ev.key === 'v' || ev.key === 'V') set2D(!is2D);
  else if ((ev.key === 'f' || ev.key === 'F') && S.selAc) { S.follow = !S.follow; showFlight(S.selAc, false); }
  else if (ev.key === ' ') { ev.preventDefault(); ctl.autoRotate = !ctl.autoRotate; }
  else if ('12345'.includes(ev.key) && !ev.altKey && !ev.shiftKey && !ev.ctrlKey) { S.mode = MODES[+ev.key - 1][0]; lsSet('mode', S.mode); applyMode(); hud(); draw(); }
});
addEventListener('resize', () => drawTimeline());

// ================================================================== haber kartı (sol üst)
const IMG = u => u ? '/api/img?u=' + encodeURIComponent(u) : '';
// sağ paneldeki haber detayına kapak fotoğrafı (kartla aynı veriden)
async function detailCover(e) {
  const tries = [e.img, ...(e.srcs || []).map(x => x.i)].filter(Boolean);
  let u = tries[0];
  if (!u) for (const link of [e.url, ...(e.srcs || []).map(x => x.u)].filter(Boolean).slice(0, 3)) { const m = await getMeta(link); if (m?.ok && m.img) { u = m.img; break; } }
  if (!u || S.sel !== e || $('detail').hidden) return;
  const body = $('dbody'); body.querySelector('.dcover')?.remove();
  const fig = document.createElement('div'); fig.className = 'dcover';
  const im = document.createElement('img'); im.referrerPolicy = 'no-referrer'; im.alt = '';
  im.onerror = () => { if (!im.dataset.p) { im.dataset.p = 1; im.src = IMG(u); } else fig.remove(); };
  im.onload = () => { if (im.naturalWidth < 120) fig.remove(); };
  im.src = u; fig.append(im); fig.onclick = () => window.open(e.url, '_blank', 'noopener');
  body.prepend(fig);
}
const metaCache = new Map();
async function getMeta(url) {
  if (!url) return null;
  if (!metaCache.has(url)) metaCache.set(url, fetch('/api/meta?u=' + encodeURIComponent(url)).then(r => r.json()).then(m => { if (!m?.ok) setTimeout(() => metaCache.delete(url), 60e3); return m; }).catch(() => { metaCache.delete(url); return null; }));
  return metaCache.get(url);
}
async function trList(texts) {
  try { return (await (await fetch('/api/translate', { method: 'POST', body: JSON.stringify({ texts }) })).json()).tr || texts; } catch { return texts; }
}
const isNews = e => !!(e && e.url && (e.nsrc || e.tg || /^GDELT/.test(e.src) || e.cat === 'haber' || e.cat === 'catisma'));
let speaking = null;
function stopSpeak() { try { speechSynthesis.cancel(); } catch { } speaking = null; }

function openCard(e) {
  const box = $('ncards');
  let card = [...box.children].find(c => !c.classList.contains('pinned'));
  if (!card) {
    if (box.children.length >= 3) box.lastElementChild.remove();
    card = document.createElement('div'); card.className = 'nc'; box.prepend(card);
  }
  stopSpeak();
  card.dataset.id = e.id;
  const sv = sevOf(e.sev), c = cat(e);
  const imgs = [...new Set([e.img, ...(e.srcs || []).map(x => x.i)].filter(Boolean))];
  card.innerHTML = `
    <div class="nc-img loading"><img alt=""><div class="nc-ph">Görsel aranıyor…</div>
      <div class="nc-tools"><button data-a="pin" title="Sabitle (başka habere tıklayınca kapanmaz)">📌</button><button data-a="close" title="Kapat">×</button></div>
      <div class="nc-gal"></div></div>
    <div class="nc-b">
      <div class="k"><span style="color:${c.renk}">● ${c.ad}</span> · ${esc(e.src)} · ${ago(e.t)} önce${e.place ? ' · ' + esc(e.place) : ''}</div>
      <h3>${esc(T(e))}</h3>
      <div class="row" style="margin-bottom:6px"><span class="badge" style="color:${sv[2]};border:1px solid ${rgba(sv[2], .4)}">${sv[1]} ${e.sev}</span>${e.verify ? `<span class="badge" style="color:${VERIFY[e.verify][1]};border:1px solid ${rgba(VERIFY[e.verify][1], .4)}">${VERIFY[e.verify][0]}${e.nsrc > 1 ? ' · ' + e.nsrc : ''}</span>` : ''}${e.cred ? `<span class="badge" style="color:${credCol(e.cred)};border:1px solid ${rgba(credCol(e.cred), .4)}">GÜVEN ${e.cred}</span>` : ''}${e.celiski ? '<span class="badge" style="color:#ff5d73;border:1px solid #ff5d73">ÇELİŞKİLİ</span>' : ''}</div>
      <p class="nc-sum">${esc(INFO(e) || '')}</p>
      <div class="nc-vid"></div>
      <div class="nc-full" hidden></div>
      <div class="nc-act">
        ${e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener">Habere git ↗</a>` : ''}
        <button data-a="full">📖 Devamını oku</button><button data-a="tts">🔊 Dinle</button>
        <button data-a="rev">🔍 Görseli doğrula</button><button data-a="sat">🛰 Önce / sonra</button>
        <button data-a="soc">💬 Sosyal medya</button><button data-a="case">📁 Vakaya ekle</button>
      </div>
      <div class="nc-x"></div>
    </div>`;
  card.__e = e; card.__imgs = imgs; card.__bad = new Set();
  const ibox = card.querySelector('.nc-img'), im = ibox.querySelector('img');
  im.referrerPolicy = 'no-referrer'; im.decoding = 'async';
  const fail = () => { clearTimeout(im.__to); card.__bad.add(im.dataset.u); drawGallery(card); showNext(); };
  const tryLoad = (u, viaProxy) => {
    clearTimeout(im.__to); im.dataset.p = viaProxy ? 1 : 0;
    im.src = viaProxy ? IMG(u) : u;
    im.__to = setTimeout(() => viaProxy ? fail() : tryLoad(u, true), viaProxy ? 12000 : 7000);   // asılı kalmasın
  };
  const showNext = () => {
    const u = card.__imgs.find(x => !card.__bad.has(x));
    if (u) { if (im.dataset.u !== u) { ibox.classList.remove('empty'); ibox.classList.add('loading'); im.dataset.u = u; tryLoad(u, false); } }
    else if (card.__done) { clearTimeout(im.__to); ibox.className = 'nc-img empty'; im.removeAttribute('src'); delete im.dataset.u; }
  };
  card.__show = showNext;
  im.onload = () => {
    clearTimeout(im.__to);
    if (im.naturalWidth < 120 || im.naturalHeight < 80) return fail();   // ikon / boş piksel
    ibox.classList.remove('empty', 'loading');
  };
  im.onerror = () => { if (im.dataset.p === '0') tryLoad(im.dataset.u, true); else fail(); };
  drawGallery(card);
  if (imgs.length) showNext(); else ibox.classList.add('loading');
  // sayfadan kapak, galeri, video — başarısız olursa kümedeki diğer kaynakları dene
  (async () => {
    const urls = [...new Set([e.url, ...(e.srcs || []).map(x => x.u)].filter(Boolean))].slice(0, 4);
    let first = null;
    for (const u of urls) {
      const m = await getMeta(u);
      if (card.__e !== e) return;
      if (!m || !m.ok) continue;
      first = first || m;
      const add = [m.img, ...(m.imgs || [])].filter(x => x && !card.__imgs.includes(x));
      card.__imgs = card.__imgs.concat(add);
      drawGallery(card); showNext();
      if (card.__imgs.some(x => !card.__bad.has(x)) && first) break;
    }
    card.__done = true; showNext();
    card.__meta = first;
    if (!first) { card.querySelector('.nc-ph').textContent = 'Görsel bulunamadı'; return; }
    if (first.video?.yt) card.querySelector('.nc-vid').innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${esc(first.video.yt)}" allow="encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe>`;
    else if (first.video?.src) card.querySelector('.nc-vid').innerHTML = `<video src="${esc(first.video.src)}" controls preload="none"></video>`;
    const sum = card.querySelector('.nc-sum');
    if (!sum.textContent.trim() && first.desc) { const [t] = S.lang === 'tr' ? await trList([first.desc]) : [first.desc]; if (card.__e === e) sum.textContent = t; }
    const go = card.querySelector('.nc-act a'); if (go && first.url && !/news\.google\./.test(first.url)) go.href = first.url;
  })();
  markRead(e);
}
function drawGallery(card) {
  const g = card.querySelector('.nc-gal'), ok = card.__imgs.filter(u => !card.__bad?.has(u));
  g.innerHTML = ok.length > 1 ? ok.slice(0, 8).map(u => `<img data-u="${esc(u)}" src="${esc(u)}" referrerpolicy="no-referrer" alt="">`).join('') : '';
  g.querySelectorAll('img').forEach(x => {
    x.onerror = () => { if (!x.dataset.p) { x.dataset.p = 1; x.src = IMG(x.dataset.u); } else x.remove(); };
    x.onload = () => { if (x.naturalWidth < 120) x.remove(); };
  });
}
function revLinks(u) {
  const q = encodeURIComponent(u);
  return [['Google Lens', `https://lens.google.com/uploadbyurl?url=${q}`], ['Yandex', `https://yandex.com/images/search?rpt=imageview&url=${q}`],
    ['TinEye', `https://tineye.com/search?url=${q}`], ['Bing', `https://www.bing.com/images/search?view=detailv2&iss=sbi&q=imgurl:${q}`]];
}
function socialQuery(e) {
  const t = (e.orig || e.title).replace(/^M\d\.\d · /, '');
  const words = t.split(/[\s,:;.!?"'’()]+/).filter(w => w.length > 3 && /^[A-ZÇĞİÖŞÜ]/.test(w)).slice(0, 3);
  return [...new Set([e.place && e.prec !== 'ülke' ? e.place : '', ...words])].filter(Boolean).join(' ') || t.slice(0, 60);
}
async function cardAction(card, a, btn) {
  const e = card.__e, x = card.querySelector('.nc-x');
  if (a === 'close') { stopSpeak(); card.remove(); return; }
  if (a === 'pin') { card.classList.toggle('pinned'); btn.classList.toggle('on'); toast(card.classList.contains('pinned') ? 'Kart sabitlendi' : 'Sabitleme kaldırıldı'); return; }
  if (a === 'full') {
    const f = card.querySelector('.nc-full');
    if (!f.hidden) { f.hidden = true; btn.textContent = '📖 Devamını oku'; return; }
    f.hidden = false; f.innerHTML = '<p class="dim">Metin alınıyor…</p>'; btn.textContent = '📖 Gizle';
    const m = card.__meta || await getMeta(e.url);
    if (m && !m.ok) { f.innerHTML = `<p class="dim">Haber sayfası açılamadı (${esc(m.err || '')}). "Habere git" ile aç.</p>`; return; }
    if (!m?.paras?.length) { f.innerHTML = '<p class="dim">Bu sitenin metni otomatik alınamadı (ücretli içerik veya korumalı sayfa). "Habere git" ile aç.</p>'; return; }
    const tr = S.lang === 'tr' ? await trList(m.paras) : m.paras;
    f.innerHTML = tr.map(p => `<p>${esc(p)}</p>`).join('') + `<p class="dim">Kaynak: ${esc(m.site || new URL(m.url).hostname)}${S.lang === 'tr' ? ' · otomatik çeviri' : ''}</p>`;
    return;
  }
  if (a === 'tts') {
    if (speaking === card) { stopSpeak(); btn.textContent = '🔊 Dinle'; return; }
    stopSpeak();
    const full = card.querySelector('.nc-full'), text = T(e) + '. ' + card.querySelector('.nc-sum').textContent + ' ' + (full.hidden ? '' : full.textContent);
    try {
      const u = new SpeechSynthesisUtterance(text.slice(0, 4000)); u.lang = S.lang === 'tr' ? 'tr-TR' : 'en-US'; u.rate = 1.02;
      const v = speechSynthesis.getVoices().find(v => v.lang.startsWith(u.lang.slice(0, 2))); if (v) u.voice = v;
      u.onend = () => { if (speaking === card) { speaking = null; btn.textContent = '🔊 Dinle'; } };
      speechSynthesis.speak(u); speaking = card; btn.textContent = '⏹ Durdur';
    } catch { toast('Tarayıcı sesli okumayı desteklemiyor'); }
    return;
  }
  if (a === 'rev') {
    const im = card.__imgs.filter(u => !card.__bad?.has(u));
    x.innerHTML = im.length ? `<div class="k">Tersine görsel arama · fotoğraf daha önce yayınlanmış mı?</div>${im.slice(0, 4).map(u => `<div class="rv"><img src="${IMG(u)}" alt=""><div>${revLinks(u).map(([n, l]) => `<a href="${l}" target="_blank" rel="noopener">${n} ↗</a>`).join('')}</div></div>`).join('')}
      <p class="dim">İpucu: En eski sonuç olaydan önceyse fotoğraf eski bir olaya ait olabilir.</p>` : '<p class="dim">Bu haberde doğrulanacak görsel bulunamadı.</p>';
    return;
  }
  if (a === 'sat') { x.innerHTML = satCompareHTML(e.lat, e.lon, e.t); initSat(x); return; }
  if (a === 'soc') { loadSocial(x, socialQuery(e)); return; }
  if (a === 'case') { addToCase({ k: 'ev', id: e.id, title: T(e), lat: e.lat, lon: e.lon, t: e.t, url: e.url }); return; }
}
async function loadSocial(x, q) {
  x.innerHTML = `<div class="k">Bluesky · "${esc(q)}" · son paylaşımlar</div><p class="dim">Aranıyor…</p>`;
  try {
    const d = await (await fetch('/api/social?q=' + encodeURIComponent(q))).json();
    if (d.error) throw new Error(d.error);
    const posts = d.posts || [];
    const tr = S.lang === 'tr' && posts.length ? await trList(posts.map(p => p.x)) : posts.map(p => p.x);
    x.innerHTML = `<div class="k">Bluesky · "${esc(q)}" · ${posts.length} paylaşım</div>` + (posts.map((p, i) => `<a class="sp" href="${esc(p.u)}" target="_blank" rel="noopener">
      <b>${esc(p.n)}</b> <em>@${esc(p.h)} · ${p.t ? ago(Date.parse(p.t)) : ''}</em><span>${esc(tr[i])}</span>
      ${p.img?.length ? `<div class="spi">${p.img.map(u => `<img src="${esc(u)}" alt="" loading="lazy">`).join('')}</div>` : ''}<em>♥ ${p.likes} · ⟲ ${p.rp}</em></a>`).join('') || '<p class="dim">Paylaşım bulunamadı.</p>') +
      `<div class="row" style="margin-top:6px"><a href="https://x.com/search?q=${encodeURIComponent(q)}&f=live" target="_blank" rel="noopener">X'te ara ↗</a><a href="https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&sp=CAI%253D" target="_blank" rel="noopener">YouTube ↗</a><a href="https://www.reddit.com/search/?q=${encodeURIComponent(q)}&sort=new" target="_blank" rel="noopener">Reddit ↗</a></div>
      <p class="dim">Sosyal medya doğrulanmamış bilgidir.</p>`;
  } catch (err) { x.innerHTML = `<p class="dim">Bluesky'a ulaşılamadı. <a href="https://x.com/search?q=${encodeURIComponent(q)}&f=live" target="_blank" rel="noopener">X'te ara ↗</a></p>`; }
}
$('ncards').addEventListener('click', ev => {
  const card = ev.target.closest('.nc'); if (!card) return;
  const g = ev.target.closest('.nc-gal img');
  if (g) { const im = card.querySelector('.nc-img img'); clearTimeout(im.__to); im.dataset.u = g.dataset.u; im.dataset.p = g.dataset.p ? 1 : 0; im.src = g.src; return; }
  const b = ev.target.closest('[data-a]'); if (b) return cardAction(card, b.dataset.a, b);
  if (ev.target.closest('.nc-img img') && card.__e.url) window.open(card.__e.url, '_blank', 'noopener');
});

// ================================================================== uydu önce / sonra
const SAT = {
  daily: { ad: 'Günlük · NASA VIIRS (375 m)', z: 8, tpl: (d, z, x, y) => `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/${d}/GoogleMapsCompatible_Level9/${z}/${y}/${x}.jpg` },
  hires: { ad: 'Yüksek çözünürlük · Sentinel-2 2023 ↔ Esri güncel', z: 15 },
};
const dstr = t => new Date(t).toISOString().slice(0, 10);
function mosaic(tpl, lat, lon, z, W = 340, H = 220) {
  const n = 2 ** z, fx = (lon + 180) / 360 * n, s = Math.sin(lat * D2R), fy = (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n;
  const tx = Math.floor(fx), ty = Math.floor(fy), ox = W / 2 - (fx - tx) * 256, oy = H / 2 - (fy - ty) * 256, out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = ((tx + dx) % n + n) % n, y = ty + dy; if (y < 0 || y >= n) continue;
    out.push(`<img src="${tpl(z, x, y)}" style="left:${ox + dx * 256}px;top:${oy + dy * 256}px" alt="">`);
  }
  return out.join('');
}
function satCompareHTML(lat, lon, t) {
  return `<div class="k">Uydu karşılaştırması · ${lat.toFixed(3)}, ${lon.toFixed(3)}</div>
    <div class="seg sm" data-sat><button data-m="daily" class="on">Günlük (tarihli)</button><button data-m="hires">Yüksek çözünürlük</button></div>
    <div class="satdates"><label>Önce <input type="date" data-d="a" value="${dstr(t - 2 * 864e5)}"></label><label>Sonra <input type="date" data-d="b" value="${dstr(Math.min(Date.now() - 864e5 / 2, t + 864e5))}"></label></div>
    <div class="satbox" data-lat="${lat}" data-lon="${lon}"><div class="sa"></div><div class="sb"></div><i class="cross"></i><input type="range" min="0" max="100" value="50" aria-label="Karşılaştır"><span class="la">ÖNCE</span><span class="lb">SONRA</span></div>
    <p class="dim">Kaydırıcıyla karşılaştır. Günlük görüntü bulutlu olabilir; duman, yanık alan ve büyük hasar için uygundur. Yüksek çözünürlükte tarih sabittir (2023 mozaiği ↔ Esri'nin en güncel görüntüsü).</p>`;
}
function initSat(root) {
  const box = root.querySelector('.satbox'), lat = +box.dataset.lat, lon = +box.dataset.lon;
  let mode = 'daily';
  const render = () => {
    const a = root.querySelector('[data-d=a]').value, b = root.querySelector('[data-d=b]').value;
    root.querySelector('.satdates').style.display = mode === 'daily' ? '' : 'none';
    if (mode === 'daily') {
      box.querySelector('.sa').innerHTML = mosaic((z, x, y) => SAT.daily.tpl(a, z, x, y), lat, lon, 8);
      box.querySelector('.sb').innerHTML = mosaic((z, x, y) => SAT.daily.tpl(b, z, x, y), lat, lon, 8);
      box.querySelector('.la').textContent = 'ÖNCE ' + a; box.querySelector('.lb').textContent = 'SONRA ' + b;
    } else {
      box.querySelector('.sa').innerHTML = mosaic((z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2023_3857/default/g/${z}/${y}/${x}.jpg`, lat, lon, 14);
      box.querySelector('.sb').innerHTML = mosaic((z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`, lat, lon, 15);
      box.querySelector('.la').textContent = 'SENTINEL-2 · 2023'; box.querySelector('.lb').textContent = 'ESRI · GÜNCEL';
    }
  };
  const clip = () => { box.querySelector('.sb').style.clipPath = `inset(0 0 0 ${box.querySelector('input').value}%)`; };
  root.querySelector('[data-sat]').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; mode = b.dataset.m; root.querySelectorAll('[data-sat] button').forEach(x => x.classList.toggle('on', x === b)); render(); };
  root.querySelectorAll('[data-d]').forEach(i => i.onchange = render);
  box.querySelector('input').oninput = clip;
  render(); clip();
}

// ================================================================== okunma durumu + YENİ
S.read = new Set(ls('read', []));
S.lastVisit = ls('lastVisit', Date.now() - 3 * 3600e3);
function markRead(e) {
  if (!e || S.read.has(e.id)) return;
  S.read.add(e.id); if (S.read.size > 4000) S.read = new Set([...S.read].slice(-3000));
  lsSet('read', [...S.read]);
  const el = document.querySelector(`.it[data-id="${e.id}"]`); if (el) { el.classList.add('rd'); el.querySelector('.yeni')?.remove(); }
}
const saveVisit = () => lsSet('lastVisit', Date.now());
addEventListener('beforeunload', saveVisit);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveVisit(); });

// ================================================================== vaka dosyaları
S.cases = ls('cases', []); S.caseId = ls('caseId', S.cases[0]?.id || null);
const saveCases = () => { lsSet('cases', S.cases); lsSet('caseId', S.caseId); };
const activeCase = () => S.cases.find(c => c.id === S.caseId);
function newCase(name) {
  const c = { id: Date.now().toString(36), name: name || `Vaka ${S.cases.length + 1}`, created: Date.now(), items: [] };
  S.cases.unshift(c); S.caseId = c.id; saveCases(); return c;
}
function addToCase(item) {
  const c = activeCase() || newCase();
  if (c.items.some(x => x.k === item.k && x.id === item.id)) return toast(`Zaten "${c.name}" dosyasında`);
  c.items.unshift({ ...item, note: '', added: Date.now() }); saveCases();
  toast(`📁 "${c.name}" dosyasına eklendi (${c.items.length})`);
  if (S.tab === 'pins') drawList();
}
function caseHTML() {
  const c = activeCase();
  return `<div class="cases"><div class="k">📁 Vaka dosyaları</div>
    <div class="crow"><select id="casesel">${S.cases.map(x => `<option value="${x.id}" ${x.id === S.caseId ? 'selected' : ''}>${esc(x.name)} (${x.items.length})</option>`).join('') || '<option>— dosya yok —</option>'}</select>
      <button data-c="new" title="Yeni dosya">＋</button><button data-c="ren" title="Yeniden adlandır">✎</button><button data-c="note" title="Not ekle">🗒</button><button data-c="rep" title="Rapor">⎙</button><button data-c="json" title="JSON indir">⤓</button><button data-c="del" title="Dosyayı sil">🗑</button></div>
    ${c ? (c.items.map((x, i) => `<div class="ci"><button data-c="go" data-i="${i}"><i>${{ ev: '●', ac: '✈', sh: '⛴', note: '🗒' }[x.k]}</i><span>${esc(x.title)}</span><em>${x.t ? ago(x.t) : ''}</em></button>
        <div class="cn" contenteditable="true" data-i="${i}" data-ph="not ekle…">${esc(x.note || '')}</div><button class="cx" data-c="rm" data-i="${i}">×</button></div>`).join('') || '<p class="dim">Haber kartında, uçak veya gemi detayında 📁 ile ekle.</p>') : '<p class="dim">Bir olay/uçak/gemi ekleyince ilk dosya otomatik açılır.</p>'}</div>`;
}
function caseReport(c) {
  const w = window.open('', '_blank'); if (!w) return toast('Açılır pencere engellendi');
  const img = snapshot();
  w.document.write(`<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>${esc(c.name)}</title><style>body{font:12px/1.5 Inter,Arial,sans-serif;margin:28px;color:#111}h1{margin:0}td,th{border-bottom:1px solid #ddd;padding:5px;text-align:left;vertical-align:top}table{width:100%;border-collapse:collapse}th{background:#f2f2f2}img{width:100%;max-height:300px;object-fit:cover}.m{color:#555}</style></head><body>
    <h1>📁 ${esc(c.name)}</h1><div class="m">Dünya Nabzı OSINT · oluşturma ${new Date(c.created).toLocaleString('tr-TR')} · rapor ${new Date().toLocaleString('tr-TR')} · ${c.items.length} kayıt</div>
    ${img ? `<h3>Harita</h3><img src="${img}">` : ''}<h3>Kayıtlar</h3><table><tr><th>Tür</th><th>Kayıt</th><th>Zaman</th><th>Konum</th><th>Not</th></tr>
    ${c.items.map(x => `<tr><td>${{ ev: 'Olay', ac: 'Uçak', sh: 'Gemi', note: 'Not' }[x.k]}</td><td>${esc(x.title)}${x.url ? `<br><span class="m">${esc(x.url)}</span>` : ''}</td><td>${x.t ? new Date(x.t).toLocaleString('tr-TR') : ''}</td><td>${x.lat != null ? x.lat.toFixed(4) + ', ' + x.lon.toFixed(4) : ''}</td><td>${esc(x.note || '')}</td></tr>`).join('')}</table>
    <script>setTimeout(()=>print(),500)<\/script></body></html>`);
  w.document.close();
}
function caseClick(ev) {
  const b = ev.target.closest('[data-c]'); if (!b) return false;
  const c = activeCase(), i = +b.dataset.i, a = b.dataset.c;
  if (a === 'new') { newCase(); drawList(); }
  if (a === 'ren' && c) { const el = document.createElement('input'); el.value = c.name; el.className = 'cren'; b.closest('.crow').replaceWith(el); el.focus(); el.select(); el.onblur = el.onkeydown = e2 => { if (e2.type === 'keydown' && e2.key !== 'Enter') return; c.name = el.value.trim() || c.name; saveCases(); drawList(); }; }
  if (a === 'note') { const v = view(); addToCase({ k: 'note', id: Date.now().toString(36), title: 'Not · ' + fmtLL(v.lat, v.lng), lat: v.lat, lon: v.lng, t: Date.now() }); }
  if (a === 'rep' && c) caseReport(c);
  if (a === 'json' && c) download(`vaka-${c.name.replace(/\W+/g, '_')}.json`, JSON.stringify(c, null, 2), 'application/json');
  if (a === 'del' && c) { if (b.dataset.sure) { S.cases = S.cases.filter(x => x !== c); S.caseId = S.cases[0]?.id || null; saveCases(); drawList(); } else { b.dataset.sure = 1; b.textContent = 'Emin misin?'; } }
  if (a === 'rm' && c) { c.items.splice(i, 1); saveCases(); drawList(); }
  if (a === 'go' && c) {
    const x = c.items[i];
    if (x.k === 'ev') { const e = S.ev.find(z => z.id === x.id); if (e) select(e, true); else flyTo(x.lat, x.lon, .3); }
    else if (x.k === 'ac' && S.acMap.get(x.id)) showFlight(S.acMap.get(x.id), true);
    else if (x.k === 'sh' && S.shMap.get(x.id)) showShip(S.shMap.get(x.id), true);
    else if (x.lat != null) flyTo(x.lat, x.lon, .3);
  }
  return true;
}

// ================================================================== askerî uçuş yoğunluğu (arşiv)
let MIL_D = null, milMesh = null;
async function loadMilHeat() {
  try { MIL_D = await (await fetch('/api/milheat?days=30')).json(); drawMilHeat(); if (!MIL_D.n) toast('Askerî uçuş arşivi yeni başladı; yoğunluk zamanla dolacak (2 dk\'da bir kayıt)'); } catch { toast('Askerî uçuş arşivi okunamadı'); }
}
function drawMilHeat() {
  if (milMesh) { scene.remove(milMesh); milMesh.geometry.dispose(); milMesh = null; }
  const cells = S.layers.milheat && MIL_D ? MIL_D.cells : [], cs = MIL_D?.cell || .5;
  const max = Math.max(1, ...cells.map(c => c[2]));
  const colOf = n => { const t = Math.log(1 + n) / Math.log(1 + max); return t > .66 ? '#f0abfc' : t > .33 ? '#c084fc' : '#7c3aed'; };
  if (cells.length) {
    const pos = [], col = [];
    for (const [la, lo, n] of cells) {
      col3.set(colOf(n));
      for (const [a, b] of [[la, lo], [la + cs, lo], [la + cs, lo + cs], [la, lo], [la + cs, lo + cs], [la, lo + cs]]) { const o = pos.length; pos.push(0, 0, 0); setXYZ(pos, o, a, b, .0008); col.push(col3.r, col3.g, col3.b); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    milMesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide }));
    milMesh.renderOrder = 3; scene.add(milMesh);
  }
  if (map2dReady && map2d.getSource('milheat')) map2d.getSource('milheat').setData(FC(cells.map(([la, lo, n, h, ty]) => ({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[lo, la], [lo + cs, la], [lo + cs, la + cs], [lo, la + cs], [lo, la]]] }, properties: { c: colOf(n), n, h, ty } }))));
}
function milAt(lat, lon) { if (!S.layers.milheat || !MIL_D) return null; const cs = MIL_D.cell; return MIL_D.cells.find(([la, lo]) => lat >= la && lat < la + cs && lon >= lo && lon < lo + cs); }

// ================================================================== canlı uydu takibi (CelesTrak + SGP4)
// Konumlar ayrı bir iş parçacığında (satworker.js) hesaplanır; aradaki hareketi ekran kartı akıcı çizer.
const SATG = {
  stations: { ad: 'Uzay istasyonları', renk: '#ffe14d', on: true, size: 24 },
  military: { ad: 'Askerî', renk: '#ff5c7a', on: true, size: 17 },
  resource: { ad: 'Yer gözlem / keşif', renk: '#3ef0a5', on: true, size: 16 },
  gnss: { ad: 'Navigasyon (GPS vb.)', renk: '#5cb8ff', on: false, size: 15 },
  weather: { ad: 'Meteoroloji', renk: '#b9a3ff', on: false, size: 15 },
  starlink: { ad: 'Starlink (~7000)', renk: '#e2e8f0', on: false, size: 8 },
};
S.layers = Object.assign({ sats: true }, S.layers);
S.satOn = new Set(ls('satOn', Object.keys(SATG).filter(k => SATG[k].on)));
const satLayer = makeLayer(11); allocLayer(satLayer, 2048);
const SAT_ERR = {}, SAT_BY_ID = [];
let SATS = [], satLoaded = new Set(), satLoading = new Set(), satSel = null, orbitLine = null, groundLine = null;
const satAlt = h => h < 2000 ? h / 6371 : .31 + Math.log10(h / 2000) * .4;      // yüksek yörüngeler sıkıştırılarak çizilir
const satWorker = new Worker(new URL('./satworker.js', import.meta.url), { type: 'module' });
function satPos(s, d = new Date()) {
  try {
    const pv = SG.propagate(s.rec, d); if (!pv || !pv.position) return null;
    const g = SG.eciToGeodetic(pv.position, SG.gstime(d)), v = pv.velocity;
    return { lat: SG.degreesLat(g.latitude), lon: SG.degreesLong(g.longitude), h: g.height, v: Math.hypot(v.x, v.y, v.z), eci: pv.position };
  } catch { return null; }
}
function newSat(name, grp, l1, l2) {
  return { name, grp, norad: l1.slice(2, 7).trim(), l1, l2, get rec() { return this._r || (this._r = SG.twoline2satrec(this.l1, this.l2)); } };
}
async function loadSats() {
  const want = [...S.satOn].filter(g => !satLoaded.has(g) && !satLoading.has(g));
  if (!want.length) return satTick();
  want.forEach(g => satLoading.add(g)); drawLayers();
  // grupları ayrı ayrı iste: büyük Starlink listesi küçükleri bekletmesin
  await Promise.all(want.map(async g => {
    try {
      const d = await (await fetch('/api/sats?g=' + g)).json();
      const list = d.groups?.[g] || [];
      if (d.errors?.[g] || !list.length) throw new Error(d.errors?.[g] || 'liste boş');
      const objs = list.map(([n, l1, l2]) => newSat(n, g, l1, l2));
      SATS.push(...objs); satWorker.__pending = (satWorker.__pending || new Map()).set(g, objs);
      satWorker.postMessage({ type: 'add', grp: g, list });
      delete SAT_ERR[g];
    } catch (err) {
      SAT_ERR[g] = err.message; satLoading.delete(g);
      toast(`Uydu verisi alınamadı: ${SATG[g].ad} (${err.message})`);
      clearTimeout(loadSats.r); loadSats.r = setTimeout(loadSats, 120e3);
    }
  }));
  drawLayers();
}
satWorker.onmessage = ({ data: m }) => {
  if (m.type === 'added') {
    const objs = satWorker.__pending.get(m.grp) || [];
    m.ids.forEach((id, i) => { if (id >= 0) SAT_BY_ID[id] = objs[i]; });
    satWorker.__pending.delete(m.grp);
    satLoading.delete(m.grp); satLoaded.add(m.grp);
    satTick(); drawLayers();
  } else if (m.type === 'pos') applySatPos(m);
};
let satBusy = false;
function satTick() {
  if (satBusy) return;
  const groups = S.layers.sats ? [...S.satOn].filter(g => satLoaded.has(g)) : [];
  if (!groups.length) { satLayer.items = []; satLayer.hi = 0; flush(satLayer); draw2DSats(); return; }
  satBusy = true; satWorker.postMessage({ type: 'tick', groups, t: Date.now() });
}
function applySatPos({ t, idx, buf }) {
  satBusy = false;
  const n = idx.length;
  if (n > satLayer.cap) allocLayer(satLayer, n + 1024);
  const t0 = (t - BASE_T) / 1000, live = new Array(n);
  for (let k = 0; k < n; k++) {
    const s = SAT_BY_ID[idx[k]], o = k * 5, lat = buf[o], lon = buf[o + 1], h = buf[o + 2], v = buf[o + 3];
    s.p = { lat, lon, h, v }; live[k] = s;
    const g = SATG[s.grp];
    writeSlot(satLayer, k, { lat, lon, alt: satAlt(h), color: g.renk, size: g.size, shape: 7, pulse: s === satSel,
      speed: v * 6371 / (6371 + h) * 1943.84, heading: buf[o + 4], t0 });
  }
  satLayer.items = live; satLayer.hi = n;
  satLayer.u.uSel.value = satSel ? live.indexOf(satSel) : -1;
  flush(satLayer);
  if (is2D) draw2DSats();
  const em = document.querySelector('[data-layer=sats] em'); if (em) em.textContent = n ? nf(n) : '';
}
function draw2DSats() {
  if (!(map2dReady && map2d.getSource('sats'))) return;
  const items = S.layers.sats ? satLayer.items : [];
  map2d.getSource('sats').setData(FC(items.map((s, i) => pt(s.p.lon, s.p.lat, { i, c: SATG[s.grp].renk, r: s.grp === 'stations' ? 6 : s.grp === 'starlink' ? 1.6 : 3.5 }))));
}
// 3D'de ekran kartı uyduları akıcı ilerletir; konum 5 sn'de bir düzeltilir. 2D'de (akıcı çizim yok) 2 sn'de bir.
setInterval(() => { if (S.layers.sats && satLoaded.size && !document.hidden) { satTick(); if (satSel) drawOrbit(satSel, false); } }, 5000);
setInterval(() => { if (is2D && S.layers.sats && satLoaded.size && !document.hidden) satTick(); }, 2000);
function drawSats() { satTick(); }

function orbitPts(s, ground) {
  const per = 2 * Math.PI / s.rec.no, now = Date.now(), pts = [];       // no: rad/dk
  const span = Math.min(per, 200) * 60e3, steps = 180;
  for (let i = 0; i <= steps; i++) { const p = satPos(s, new Date(now - span * .15 + span * i / steps)); if (p) pts.push([p.lat, p.lon, ground ? .0006 : satAlt(p.h)]); }
  return pts;
}
function lineObj(old, pts, color, opacity) {
  if (old) { scene.remove(old); old.geometry.dispose(); }
  if (!pts) return null;
  const a = [];
  for (let i = 0; i < pts.length - 1; i++) {
    if (Math.abs(pts[i][1] - pts[i + 1][1]) > 180) continue;
    for (const p of [pts[i], pts[i + 1]]) { const o = a.length; a.push(0, 0, 0); setXYZ(a, o, p[0], p[1], p[2]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
  const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  m.renderOrder = 9; scene.add(m); return m;
}
function drawOrbit(s, full = true) {
  if (!full && Date.now() - (drawOrbit.t || 0) < 20000) return;
  drawOrbit.t = Date.now();
  const op = s ? orbitPts(s, false) : null, gp = s ? orbitPts(s, true) : null;
  orbitLine = lineObj(orbitLine, op, SATG[s?.grp]?.renk || '#fff', .8);
  groundLine = lineObj(groundLine, gp, '#ffffff', .35);
  if (map2dReady && map2d.getSource('orbit')) map2d.getSource('orbit').setData(FC(gp ? [{ type: 'Feature', geometry: { type: 'MultiLineString', coordinates: splitDateline(gp.map(p => [p[1], p[0]])) }, properties: { c: SATG[s.grp].renk } }] : []));
}
function splitDateline(c) {
  const out = [[]];
  for (let i = 0; i < c.length; i++) { if (i && Math.abs(c[i][0] - c[i - 1][0]) > 180) out.push([]); out[out.length - 1].push(c[i]); }
  return out.filter(l => l.length > 1);
}
function passes(s, lat, lon, hours = 24) {
  const obs = { latitude: lat * D2R, longitude: lon * D2R, height: 0 }, out = [];
  let cur = null, t = Date.now();
  for (let i = 0; i < hours * 180; i++, t += 20000) {
    const d = new Date(t), pv = SG.propagate(s.rec, d); if (!pv?.position) continue;
    const la = SG.ecfToLookAngles(obs, SG.eciToEcf(pv.position, SG.gstime(d))), el = la.elevation / D2R;
    if (el > 10) { if (!cur) cur = { start: t, max: el, tmax: t }; if (el > cur.max) { cur.max = el; cur.tmax = t; } }
    else if (cur) { cur.end = t; out.push(cur); cur = null; if (out.length >= 6) break; }
  }
  return out;
}
function showSat(s) {
  satSel = s; S.sel = null; S.selAc = null; S.selSh = null;
  drawSats(); drawOrbit(s);
  const p = s.p || satPos(s), v = view(), per = 2 * Math.PI / s.rec.no;
  const ps = passes(s, v.lat, v.lng), place = countryAt(v.lat, v.lng, false)?.name || fmtLL(v.lat, v.lng);
  const hm = t => new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  openDetail(`<div class="k" style="color:${SATG[s.grp].renk}">🛰 Uydu · ${SATG[s.grp].ad}</div>
    <h2>${esc(s.name)}</h2>
    <div class="dg"><span>NORAD</span><b>${esc(s.norad)}</b><span>İRTİFA</span><b>${nf(p.h)} km${p.h > 2000 ? ' (haritada sıkıştırılmış)' : ''}</b><span>HIZ</span><b>${p.v.toFixed(2)} km/sn (${nf(p.v * 3600)} km/sa)</b>
      <span>EĞİM</span><b>${(s.rec.inclo / D2R).toFixed(1)}°</b><span>PERİYOT</span><b>${per.toFixed(1)} dk${per > 1400 ? ' (yer eşzamanlı)' : ''}</b><span>ALT NOKTA</span><b>${p.lat.toFixed(2)}, ${p.lon.toFixed(2)}${countryAt(p.lat, p.lon, false) ? ' · ' + esc(countryAt(p.lat, p.lon, false).name) : ''}</b></div>
    <div class="k" style="margin-bottom:6px">Ekran merkezinin (${esc(place)}) üzerinden sonraki geçişler · 24 sa · yükseklik > 10°</div>
    ${ps.length ? `<div class="mini">${ps.map(x => `<button><i style="background:${SATG[s.grp].renk}"></i><span>${hm(x.start)} → ${hm(x.end)} · en yüksek ${x.max.toFixed(0)}° (${hm(x.tmax)})</span><em>${x.start <= Date.now() + 60e3 ? 'ŞU AN geçiyor' : Math.round((x.start - Date.now()) / 60e3) + ' dk sonra'}</em></button>`).join('')}</div>` : `<p class="dim">${per > 1400 ? 'Yer eşzamanlı uydu: hep aynı bölgenin üzerinde durur.' : 'Önümüzdeki 24 saatte bu noktanın üzerinden görünür geçiş yok.'}</p>`}
    <div class="row" style="margin-top:8px"><a href="https://www.n2yo.com/satellite/?s=${esc(s.norad)}" target="_blank" rel="noopener">N2YO ↗</a><a href="https://celestrak.org/satcat/table-satcat.php?CATNR=${esc(s.norad)}" target="_blank" rel="noopener">CelesTrak katalog ↗</a>
      <button data-act="satfollow">◎ Uyduya git</button><button data-act="satcase">📁 Vakaya ekle</button></div>
    <p class="dim">Yörünge (renkli) ve yer izi (beyaz) gösteriliyor. Konum, tarayıcıda ayrı bir iş parçacığında SGP4 ile hesaplanır.</p>`);
}


// ================================================================== çalışma alanları
// Her şey bir aradayken harita karışıyor: konuya göre sadeleştirilmiş görünümler. "Hepsi" kullanıcının kendi ayarlarına döner.
const ALL_CATS = Object.keys(CATS);
const WS = {
  hepsi:   { ad: 'Hepsi', ikon: '◉', ipucu: 'Tüm katmanlar (kendi ayarların)' },
  olaylar: { ad: 'Olaylar', ikon: '⚑', ipucu: 'Çatışma, afet, haber · uçak/gemi/uydu gizli', cats: ALL_CATS.filter(k => !['ucak', 'deniz'].includes(k)), flights: false, ships: false, sats: false, extra: { fires: true, jam: false, milheat: false }, tab: 'feed' },
  hava:    { ad: 'Hava', ikon: '✈', ipucu: 'Uçuşlar, askerî/acil uçaklar, GPS karıştırma', cats: ['ucak'], flights: true, ships: false, sats: false, extra: { jam: true, fires: false }, tab: 'air' },
  deniz:   { ad: 'Deniz', ikon: '⛴', ipucu: 'Gemiler (AIS), limanlar, kablolar', cats: ['deniz'], flights: false, ships: true, sats: false, extra: { cables: true, ports: true, fires: false, jam: false }, tab: 'sea' },
  uzay:    { ad: 'Uzay', ikon: '🛰', ipucu: 'Canlı uydular ve yörüngeler', cats: [], flights: false, ships: false, sats: true, extra: { fires: false, jam: false }, tab: 'feed' },
  altyapi: { ad: 'Altyapı', ikon: '⚡', ipucu: 'Nükleer santraller, kablolar, boru hatları, üsler, internet kesintileri', cats: ['kesinti', 'catisma'], flights: false, ships: false, sats: false, extra: { nuclear: true, cables: true, pipes: true, bases: true, ports: true, fires: false, jam: false }, tab: 'feed' },
};
S.ws = ls('ws', 'hepsi');
function wsSnapshot() { return { layers: { ...S.layers }, off: [...S.off] }; }
function setExtra(k, on) { if (!!S.layers[k] !== !!on) toggleExtra(k); }
function applyWS(k, boot) {
  const w = WS[k]; if (!w) return;
  if (k !== 'hepsi' && (S.ws === 'hepsi' || !ls('wsSaved', null))) lsSet('wsSaved', wsSnapshot());
  const target = k === 'hepsi' ? ls('wsSaved', null) : null;
  S.ws = k; lsSet('ws', k);
  if (k === 'hepsi') {
    if (target && !boot) {
      S.off = new Set(target.off);
      for (const x of EXTRA_LAYERS.map(e => e[0])) setExtra(x, target.layers[x]);
      if (!!S.layers.flights !== !!target.layers.flights) setFlights(!!target.layers.flights);
      if (!!S.layers.ships !== !!target.layers.ships) setShips(!!target.layers.ships);
      S.layers.sats = target.layers.sats !== false;
      lsSet('wsSaved', null);
    }
  } else {
    S.off = new Set(ALL_CATS.filter(c => !w.cats.includes(c)));
    for (const [x, on] of Object.entries(w.extra || {})) setExtra(x, on);
    if (!!S.layers.flights !== w.flights) setFlights(w.flights);
    if (!!S.layers.ships !== w.ships) setShips(w.ships);
    S.layers.sats = w.sats;
  }
  lsSet('off', [...S.off]); lsSet('layers', S.layers);
  if (S.layers.sats) loadSats(); else { satSel = null; drawOrbit(null); satTick(); }
  if (w.tab && !boot) { S.tab = w.tab; $('tabs').querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.tab === w.tab)); }
  if (k === 'uzay' && !boot && view().altitude < 1.6) flyTo(view().lat, view().lng, 2.6, 1200);
  drawWS(); draw(); drawLayers();
  if (!boot) toast(`${w.ikon} ${w.ad} görünümü${k === 'hepsi' ? ' · kendi ayarların geri yüklendi' : ''}`);
}
function drawWS() {
  $('ws').innerHTML = Object.entries(WS).map(([k, w], i) => `<button data-ws="${k}" class="${S.ws === k ? 'on' : ''}" title="${esc(w.ipucu)} · kısayol Shift+${i}"><i>${w.ikon}</i>${w.ad}</button>`).join('');
}
$('ws').addEventListener('click', ev => { const b = ev.target.closest('[data-ws]'); if (b && b.dataset.ws !== S.ws) applyWS(b.dataset.ws); });
addEventListener('keydown', ev => {
  if (ev.target.closest('input,textarea,select,[contenteditable]') || !ev.shiftKey || ev.ctrlKey || ev.altKey) return;
  const keys = Object.keys(WS), i = ['Digit0', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(ev.code);
  if (i >= 0 && keys[i]) { ev.preventDefault(); applyWS(keys[i]); }
});
drawWS();

// ================================================================== başlat
tickClock(); setInterval(tickClock, 1000);
setInterval(() => { drawTicker(); drawStats(); drawKpi(); }, 60000);
hud();
await Promise.all([initTextures().catch(e => bootlog('doku hatası: ' + e.message)), initCountries().catch(e => bootlog('ülke verisi hatası: ' + e.message))]);
applyMode();
if (S.layers.flights) setFlights(true);
loadShips();
drawWatch(); loadBrief(); loadFires(); loadJam(); if (S.layers.sats) loadSats(); if (S.layers.milheat) loadMilHeat();
if (S.layers.nuclear) loadStatic('nuclear'); if (S.layers.cables) loadStatic('cables');
await loadEvents();
drawZones();
if (is2D) set2D(true, true);
startFpsWatch();
document.addEventListener('visibilitychange', () => { if (!document.hidden) { loadFlights(); loadEvents(); } });
