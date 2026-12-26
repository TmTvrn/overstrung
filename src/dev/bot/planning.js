// What the bot works out about the floor before it does anything: what is coming, and where a string would be worth laying.
import { onFloor, toRim } from '../../shared/arena.js';
import { hyp, lerp, turn } from '../../shared/math.js';
import { createPocket, cutBeyond } from '../../shared/pocket.js';
import { insidePolygon, nearestOnSegment } from '../../sim/geometry.js';
import { ENEMIES } from '../../sim/enemies/registry.js';
import { cellAt, trapSize } from '../../sim/strings/spaces.js';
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

const CUT = createPocket();

/** Everybody who could be shut in, space by space, and where they will be by the time a string has landed. */
function whoIsWhere(W) {
  const spaces = new Map();
  for (const f of W.enemies) {
    if (f.ghost || (ENEMIES[f.kind].fixed && !f.flat)) continue;
    const cell = cellAt(W, f.x, f.z);
    if (!cell) continue;
    if (!spaces.has(cell)) spaces.set(cell, []);
    spaces.get(cell).push({ x: f.x + f.vx * 0.2, z: f.z + f.vz * 0.2, worth: f.kind === 'marble' ? 0.7 : 1 });
  }
  return spaces;
}
/** How many of them this cut would shut in a space small enough to ring. Zero if it is no good. */
function shuts(spaces, x, z, aim, most) {
  const c = Math.cos(aim);
  const s = Math.sin(aim);
  let n = 0;
  for (const [cell, bodies] of spaces) {
    const { poly, area, cut } = cutBeyond(cell.poly, x, z, c, s, CUT, cell.area);
    if (!cut || area >= most) continue;
    for (const f of bodies) if (insidePolygon(f.x, f.z, poly)) n += f.worth;
  }
  return n;
}

/** ...from where you stand. */
export const shutsNow = (W, aim) => shuts(whoIsWhere(W), W.player.x, W.player.z, aim, trapSize(W) * 0.93);

/** Look about for somewhere close to stand and close one off. */
export function findBox(W, facing) {
  const p = W.player;
  const spaces = whoIsWhere(W);
  const most = trapSize(W) * 0.85;
  let best = null;
  for (let i = 0; i < 17; i++) {
    const R = i === 0 ? 0 : i < 9 ? 1.6 : 3.4;
    const a = (i * Math.PI) / 4 + (i > 8 ? 0.39 : 0);
    const x = p.x + Math.cos(a) * R;
    const z = p.z + Math.sin(a) * R;
    if (!onFloor(x, z)) continue;
    for (let k = 0; k < 20; k++) {
      const aim = (k * Math.PI) / 10;
      const n = shuts(spaces, x, z, aim, most);
      if (!n || !clear(W, x, z, aim)) continue;
      const score = n * 3 - R * 0.6 - Math.abs(turn(facing, aim)) * 0.5;
      if (!best || score > best.score) best = { x, z, aim, score };
    }
  }
  return best;
}
