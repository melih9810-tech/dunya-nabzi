// Uydu konum hesabı (SGP4) ana iş parçacığının dışında: binlerce Starlink uydusu arayüzü dondurmaz.
import * as SG from './vendor/satellite.js';

const recs = [];          // { rec, grp }
const D2R = Math.PI / 180;

function pos(rec, d) {
  const pv = SG.propagate(rec, d);
  if (!pv || !pv.position || typeof pv.position === 'boolean') return null;
  const g = SG.eciToGeodetic(pv.position, SG.gstime(d)), v = pv.velocity;
  return [SG.degreesLat(g.latitude), SG.degreesLong(g.longitude), g.height, Math.hypot(v.x, v.y, v.z)];
}
function bearing(la1, lo1, la2, lo2) {
  const f1 = la1 * D2R, f2 = la2 * D2R, dl = (lo2 - lo1) * D2R;
  return (Math.atan2(Math.sin(dl) * Math.cos(f2), Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl)) / D2R + 360) % 360;
}

onmessage = ({ data: m }) => {
  if (m.type === 'add') {
    const ids = [];
    for (const [, l1, l2] of m.list) {
      let rec = null;
      try { rec = SG.twoline2satrec(l1, l2); } catch { }
      ids.push(rec ? recs.push({ rec, grp: m.grp }) - 1 : -1);
    }
    postMessage({ type: 'added', grp: m.grp, ids });
  } else if (m.type === 'tick') {
    const on = new Set(m.groups), d = new Date(m.t), d2 = new Date(m.t + 10000);
    const idx = [], out = [];
    for (let i = 0; i < recs.length; i++) {
      if (!on.has(recs[i].grp)) continue;
      let p = null, q = null;
      try { p = pos(recs[i].rec, d); q = p && pos(recs[i].rec, d2); } catch { }
      if (!p || !isFinite(p[0]) || p[2] < 80) continue;      // düşmüş / hatalı yörünge
      idx.push(i);
      out.push(p[0], p[1], p[2], p[3], q ? bearing(p[0], p[1], q[0], q[1]) : 0);
    }
    const buf = new Float32Array(out), ix = new Int32Array(idx);
    postMessage({ type: 'pos', t: m.t, idx: ix, buf }, [buf.buffer, ix.buffer]);
  }
};
