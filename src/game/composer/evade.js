import { hyp, turn } from '../../shared/math.js';
import { rimAt } from '../../shared/arena.js';
import { ENEMIES } from '../../sim/enemies/registry.js';
import { TUNE } from '../../sim/tuning.js';

const WAYS = 16;
const AHEAD = 0.9; // seconds they look
const STEP = 0.06;
const COMES = ['wind', 'aim', 'clack', 'lean', 'poise']; // about to come at them, the way it faces

/** One tick of keeping out of the way: every way they could go is tried in the head, against where all of it will be, and the safest that
    is nearest to (x, z), where they would rather be, is gone. A dash, if nothing else will do. */
export function evade(h, x, z, { dash = true, room = 0.5 } = {}) {
  const p = h.me;
  const { W } = h;
  const bodies = W.enemies.filter(f => !f.dead && !f.ghost && !ENEMIES[f.kind].fixed);
  // Up in the air, and coming down there.
  const landing = W.enemies.filter(f => f.mode === 'pounce' || f.mode === 'leap');
  const shots = W.shots.filter(q => !q.mine && !q.held && !q.lies && !q.spent && !q.past);
  const cost = (mx, mz, speed, rush) => {
    let sum = 0;
    let px = p.x;
    let pz = p.z;
    for (let t = STEP; t < AHEAD; t += STEP) {
      const v = rush && t <= TUNE.dash ? TUNE.dashSpeed : speed;
      px += mx * v * STEP;
      pz += mz * v * STEP;
      const e = rimAt(px, pz);
      if (e.d < p.r) {
        px += e.nx * (p.r - e.d);
        pz += e.nz * (p.r - e.d);
      }
      const soon = 1.6 - t;
      if (!rush || t > TUNE.dash + 0.05)
        for (const q of shots) {
          const d = hyp(q.x + q.vx * t - px, q.z + q.vz * t - pz);
          const free = q.r + p.r * 0.75;
          if (d < free + room) sum += (d < free + 0.08 ? 60 : 5) * soon;
        }
      for (const f of bodies) {
        const d = hyp(f.x + f.vx * t - px, f.z + f.vz * t - pz) - f.r - p.r;
        if (d < 1) sum += (d < 0.2 ? 30 : 4) * soon;
        if (COMES.includes(f.mode) && Math.abs(turn(f.face, Math.atan2(pz - f.z, px - f.x))) < 0.25) sum += 2;
      }
      for (const f of landing) if (hyp(f.toX - px, f.toZ - pz) < 3.4) sum += 12 * soon;
    }
    return sum + hyp(px - x, pz - z) * 0.5 + (rush ? 20 : 0);
  };
  let best = null;
  const weigh = (mx, mz, speed, rush) => {
    const c = cost(mx, mz, speed, rush);
    if (!best || c < best.c) best = { c, mx, mz, rush, k: speed / TUNE.speed };
  };
  weigh(0, 0, 0, false);
  for (let i = 0; i < WAYS; i++) {
    const a = (i / WAYS) * 2 * Math.PI;
    weigh(Math.cos(a), Math.sin(a), TUNE.speed, false);
    if (dash && p.cool <= 0) weigh(Math.cos(a), Math.sin(a), TUNE.speed, true);
  }
  // Straight there, and no farther.
  const d = hyp(x - p.x, z - p.z) || 1;
  if (d < TUNE.speed * AHEAD) weigh((x - p.x) / d, (z - p.z) / d, d / AHEAD, false);
  h.now.mx = best.mx * best.k;
  h.now.mz = best.mz * best.k;
  if (best.rush) h.now.dash = true;
}
