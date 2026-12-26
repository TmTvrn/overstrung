// Concert. The follow spot is looking for somebody. Wherever it settles, that is where the show is: whatever is finished there pays double, and what you
// throw from there goes out with everything behind it. But they can all see you, and they come on quicker. It is for whoever wants it.
import { FLOOR, keepIn } from '../../shared/arena.js';
import { hyp } from '../../shared/math.js';
import { DT } from '../tuning.js';
import { stands } from './bodies.js';

const POOL = 3; // how wide the pool of it is, from the middle
const HURRY = 0.55; // how much quicker they are to start on you, while you are in it
const DRIFT = 0.55; // units a second, once it has found its place

export const concert = {
  tell: 1.7,
  on: 9,
  rest: [8, 11],
  shows: 1.2,
  init(P) {
    P.r = POOL;
    P.fromX = P.toX = 0;
    P.fromZ = P.toZ = 0;
    P.lit = 0; // 0..1
    P.star = false; // you are in it
  },
  /** Somewhere with room, that isn't where you are already. */
  pick(W, P) {
    const p = W.player;
    P.fromX = p.x > 0 ? -FLOOR.half : FLOOR.half;
    P.fromZ = -6;
    for (let i = 0; i < 8; i++) {
      P.toX = W.odds(-8, 8);
      P.toZ = W.odds(-2.8, 3);
      if (hyp(P.toX - p.x, P.toZ - p.z) > 4.5) break;
    }
    P.x = P.fromX;
    P.z = P.fromZ;
  },
  /** It swings across, goes a little past, and comes back. */
  warns(W, P) {
    const k = 1 - (1 - P.k) ** 3 * Math.cos(P.k * 7);
    P.x = P.fromX + (P.toX - P.fromX) * k;
    P.z = P.fromZ + (P.toZ - P.fromZ) * k;
  },
  runs(W, P) {
    const p = W.player;
    P.x += Math.cos(P.t * 0.7 + P.toX) * DRIFT * DT;
    P.z += Math.sin(P.t * 0.9 + P.toX) * DRIFT * 0.6 * DT;
    keepIn(P);
    const was = P.star;
    P.star = inLight(P, p.x, p.z);
    if (P.star && !was) W.events.push({ type: 'placehit', place: 'concert', x: P.x, z: P.z, enemy: 0 });
    for (const e of W.events)
      if (e.type === 'loose' && e.count && inLight(P, e.x, e.z))
        for (const q of W.shots) if (q.mine && !q.held && q.age <= DT * 1.5) q.charged = true;
    for (const f of W.enemies) {
      if (!stands(f)) continue;
      if (P.star && f.wait > 0) f.wait -= DT * HURRY;
      // The key was never meant to be looked at.
      if (f.kind === 'key' && inLight(P, f.x, f.z)) {
        f.x -= f.vx * DT * 0.55;
        f.z -= f.vz * DT * 0.55;
      }
    }
  },
  always(W, P, off) {
    const to = off || P.mode === 'quiet' ? 0 : P.mode === 'tell' ? 0.55 : P.k > 0.9 ? (1 - P.k) * 10 : 1;
    P.lit += (to - P.lit) * 0.12;
    if (P.mode !== 'on') P.star = false;
  },
};
const inLight = (P, x, z) => hyp(x - P.x, z - P.z) < P.r;

/** What anything finished at (x, z) is worth, times over. */
export function applause(W, x, z) {
  const P = W.place;
  return P?.id === 'concert' && P.mode === 'on' && inLight(P, x, z) ? 2 : 1;
}
