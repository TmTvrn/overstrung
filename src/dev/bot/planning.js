// What the bot works out about the floor before it does anything: what is coming, and where a string would be worth laying.
import { ARENA, toRim } from '../../shared/arena.js';
import { hyp, lerp, turn } from '../../shared/math.js';
import { polygonArea, insidePolygon, nearestOnSegment } from '../../sim/geometry.js';
import { TUNE } from '../../sim/tuning.js';

/** Where will this pass me, and when? Null if it won't come near. */
export function coming(p, q, pad = 0.5) {
  const v2 = q.vx * q.vx + q.vz * q.vz;
  if (v2 < 1) return null;
  const t = ((p.x - q.x) * q.vx + (p.z - q.z) * q.vz) / v2;
  if (t < 0) return null;
  const mx = q.x + q.vx * t - p.x;
  const mz = q.z + q.vz * t - p.z;
  const miss = hyp(mx, mz);
  return miss < q.r + p.r * 0.75 + pad ? { t, miss, mx, mz, q } : null;
}

/** Would string laid here, now, be let alone by every body until it lands? */
export function clear(W, x, z, aim) {
  const ux = -Math.sin(aim);
  const uz = Math.cos(aim);
  const A = toRim(x, z, -ux, -uz);
  const B = toRim(x, z, ux, uz);
  const a = [x - ux * A, z - uz * A];
  const b = [x + ux * B, z + uz * B];
  const cuts = f =>
    [0, 0.15, 0.3].some(t => nearestOnSegment(f.x + f.vx * t, f.z + f.vz * t, a, b).d < f.r * 0.6 + 0.35);
  return !W.enemies.some(f => !f.ghost && cuts(f));
}

/** What is left of a space beyond a line through (x,z), on the side `aim` points to. */
function beyond(x, z, aim, poly) {
  const c = Math.cos(aim);
  const n = Math.sin(aim);
  const d = poly.map(v => (v[0] - x) * c + (v[1] - z) * n);
  const out = [];
  poly.forEach((v, i) => {
    const j = (i + 1) % poly.length;
    const w = poly[j];
    if (d[i] > 0) out.push(v);
    if (d[i] > 0 !== d[j] > 0) {
      const t = d[i] / (d[i] - d[j]);
      out.push([lerp(v[0], w[0], t), lerp(v[1], w[1], t)]);
    }
  });
  return out;
}

/** How many this cut would shut in a space small enough to ring. Zero if it is no good. */
export function shuts(W, x, z, aim, margin = 0.93) {
  let n = 0;
  for (const f of W.enemies) {
    if (f.ghost || f.kind === 'metronome') continue;
    const c = W.cells.find(c => insidePolygon(f.x, f.z, c.poly));
    if (!c) continue;
    const poly = beyond(x, z, aim, c.poly);
    if (
      poly.length > 2 &&
      polygonArea(poly) < TUNE.tuned * margin &&
      insidePolygon(f.x + f.vx * 0.2, f.z + f.vz * 0.2, poly)
    )
      n += f.kind === 'marble' ? 0.7 : 1;
  }
  return n;
}

/** Look about for somewhere close to stand and close one off. */
export function findBox(W, facing) {
  const p = W.player;
  let best = null;
  for (let i = 0; i < 17; i++) {
    const R = i === 0 ? 0 : i < 9 ? 1.6 : 3.4;
    const a = (i * Math.PI) / 4 + (i > 8 ? 0.39 : 0);
    const x = p.x + Math.cos(a) * R;
    const z = p.z + Math.sin(a) * R;
    if (!insidePolygon(x, z, ARENA)) continue;
    for (let k = 0; k < 20; k++) {
      const aim = (k * Math.PI) / 10;
      const n = shuts(W, x, z, aim, 0.85);
      if (!n || !clear(W, x, z, aim)) continue;
      const score = n * 3 - R * 0.6 - Math.abs(turn(facing, aim)) * 0.5;
      if (!best || score > best.score) best = { x, z, aim, score };
    }
  }
  return best;
}
