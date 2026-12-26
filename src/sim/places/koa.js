// Koa. The tide has got as far as the ukulele. A sheet of it runs in over one end, slides everybody up the wood before it, stops to think, and takes
// them all back with it. Wire keeps its feet: whoever is behind yours stays there, and a wire in your own hands is something to hang on to. And it
// never goes home without leaving something on the sand, which is anybody's to throw.
import { FLOOR, depthInside } from '../../shared/arena.js';
import { AMMO } from '../ammo.js';
import { shoot } from '../shots.js';
import { DT } from '../tuning.js';
import { adrift, carry, carryLoose, carryYou, light, stands, strike } from './bodies.js';

export const SHEET = { wide: 4.7, from: -8.4, in: 1.35, hang: 0.35, out: 1.75 }; // half as wide as its middle is long; seconds in, still, and out
const FLOW = { in: 7.2, out: -5.4 }; // units a second it carries you
const LEFT = 2; // shells it leaves

export const koa = {
  tell: 1.5,
  on: SHEET.in + SHEET.hang + SHEET.out,
  rest: [8, 12],
  shows: true,
  init(P) {
    P.side = 1;
    P.far = 3; // how far up it gets
    P.front = SHEET.from; // and has got
    P.flow = 0; // units a second
    P.wet = 0; // 0..1, how wet the wood still is, up to `mark`
    P.mark = SHEET.from;
  },
  /** Over the end where there are most of them. */
  pick(W, P) {
    let side = W.player.x > 0 ? 0.4 : -0.4;
    for (const f of W.enemies) if (stands(f)) side += Math.sign(f.x);
    P.side = side > 0 ? 1 : -1;
    P.x = P.side * (P.side > 0 ? 8 : 7.6);
    P.far = W.odds(1.6, 3.8);
    P.z = SHEET.from;
    P.front = P.mark = SHEET.from;
  },
  always(W, P) {
    if (P.mode === 'quiet') P.wet = Math.max(0, P.wet - DT / 5);
  },
  runs(W, P) {
    const was = P.front;
    P.front = frontAt(P, P.t);
    P.flow = P.t < SHEET.in ? FLOW.in * (1 - (P.t / SHEET.in) ** 3) : P.t < SHEET.in + SHEET.hang ? 0 : FLOW.out;
    if (P.front > P.mark) {
      P.mark = P.front;
      P.wet = 1;
    }
    if (P.t >= SHEET.in && P.t - DT < SHEET.in) leaveShells(W, P);
    const step = P.flow * DT;
    const p = W.player;
    if (inWater(P, p, p.r)) carryYou(W, 0, step * 0.8);
    for (const f of W.enemies) {
      if (!stands(f) || !inWater(P, f, f.r)) continue;
      // Taken off its feet as it comes in.
      if (f.awash !== P.times) {
        f.awash = P.times;
        W.events.push({ type: 'placehit', place: 'koa', x: f.x, z: f.z, enemy: f.id });
        // Whatever is full of air floats, and that is no good to anybody who meant to come down hard.
        if (f.kind === 'puffer') strike(W, f, 1, Math.PI / 2);
        else if (light(f)) f.stun = Math.max(f.stun, 0.8);
      }
      carry(W, f, 0, step * (light(f) ? 1 : 0.55));
    }
    for (const q of W.shots) if (q.lies && adrift(q) && inWater(P, q, q.r)) carryLoose(q, 0, step * 1.1);
    P.speed = (P.front - was) / DT;
  },
  ends(W, P) {
    P.flow = 0;
    P.front = SHEET.from;
  },
};
/** How far up the wood it is, so many seconds in. */
export function frontAt(P, t) {
  const { from } = SHEET;
  if (t < SHEET.in) return from + (P.far - from) * (1 - (1 - t / SHEET.in) ** 2.2);
  const k = Math.max(0, (t - SHEET.in - SHEET.hang) / SHEET.out);
  return P.far - (P.far - from) * k ** 1.5;
}
/** Its edge is round, and furthest in the middle. */
export const edgeAt = (P, x) => P.front - 2.6 * Math.abs((x - P.x) / SHEET.wide) ** 2.4;
const inWater = (P, o, r) => Math.abs(o.x - P.x) < SHEET.wide + r * 0.3 && o.z - r * 0.3 < edgeAt(P, o.x);

function leaveShells(W, P) {
  if (!AMMO.shell) return;
  for (let i = 0; i < LEFT; i++) {
    const x = P.x + W.odds(-2.6, 2.6);
    const z = Math.min(FLOOR.near - 2, P.far - 0.6 - W.odds(0, 1.2));
    if (depthInside(x, z) < 1) continue;
    shoot(W, x, z, W.odds(-0.6, 0.6) - Math.PI / 2, 2, { ammo: 'shell', lies: true, r: 0.42 });
  }
}
