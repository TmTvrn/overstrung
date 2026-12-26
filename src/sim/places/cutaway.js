// Cutaway. There are two holes in the top of a hollow guitar, and it is all one room underneath. For a while they draw. Go in at one and you are out at
// the other, before anybody has turned round; and so is anything that is thrown, and it comes out louder than it went in. Whoever follows you in comes
// out not knowing which way is up. The dice can't both go, and there is a cord between them.
import { hyp } from '../../shared/math.js';
import { become } from '../enemies/behaviour.js';
import { DT } from '../tuning.js';
import { adrift, carry, letGo, light, sling, stands, toss } from './bodies.js';

export const HOLES = [
  [-0.4, -4.55],
  [-0.4, 4.75],
];
const WIDE = 2.1; // half as long as one is, and it is not nearly so deep
const DEEP = 0.95;
const DRAW = { reach: 3.4, them: 2.6, loose: 5 }; // units, and units a second
const INSIDE = 0.34; // seconds under the wood, for you
const LOUD = 1.35; // how much faster a shot comes out
const AGAIN = 1.6; // seconds before anybody goes in twice

export const cutaway = {
  tell: 1.5,
  on: 7,
  rest: [8, 12],
  shows: 1.4,
  init(P) {
    P.open = 0; // 0..1
    P.under = 0; // seconds before you are out
    P.out = 0; // at which
    P.lean = 0;
    P.dizzy = 0; // seconds before it takes you again
  },
  always(W, P) {
    const to = P.mode === 'on' && P.k < 0.95 ? 1 : P.mode === 'tell' ? 0.35 * P.k : 0;
    P.open += (to - P.open) * 0.15;
    P.dizzy = Math.max(0, P.dizzy - DT);
    if (P.under > 0) comeOut(W, P);
  },
  runs(W, P) {
    const p = W.player;
    for (let i = 0; i < 2; i++) {
      const [x, z] = HOLES[i];
      if (P.under <= 0 && P.dizzy <= 0 && p.mode !== 'dash' && within(p, i)) goIn(W, P, i);
      for (const f of W.enemies) {
        if (!stands(f) || W.t < (f.through || 0)) continue;
        const d = hyp(f.x - x, f.z - z);
        if (d > DRAW.reach) continue;
        if (within(f, i)) {
          if (f.kind === 'dice') snag(W, f);
          else if (light(f)) throughWith(W, f, i);
        } else carry(W, f, ((x - f.x) / d) * DRAW.them * DT, ((z - f.z) / d) * DRAW.them * DT);
      }
      for (const q of W.shots) {
        if (!adrift(q) || q.heavy || W.t < (q.through || 0)) continue;
        if (within(q, i)) {
          const [ox, oz] = HOLES[1 - i];
          q.x += ox - x;
          q.z += oz - z;
          q.through = W.t + 0.5;
          q.age = Math.min(q.age, 0.1);
          if (q.lies) {
            q.vx = W.odds(-2, 2);
            q.vz = -Math.sign(oz) * 7;
          } else {
            // The way it was going. If that is straight into the wall, then the other.
            const loud = q.mine ? LOUD : 1.15;
            q.vx *= loud;
            q.vz = Math.abs(q.vz) * -Math.sign(oz) * loud;
            if (q.mine) q.fierce = true;
          }
          W.events.push({
            type: 'placehit',
            place: 'cutaway',
            x: q.x,
            z: q.z,
            fromX: x,
            fromZ: z,
            enemy: 0,
            shot: true,
            mine: q.mine,
          });
        } else if (q.lies) {
          const d = hyp(q.x - x, q.z - z) || 1;
          if (d < DRAW.reach) {
            q.x += ((x - q.x) / d) * DRAW.loose * DT;
            q.z += ((z - q.z) / d) * DRAW.loose * DT;
          }
        }
      }
    }
  },
};
/** In it: they are long, and slant a little. */
function within(o, i) {
  const dx = (o.x - HOLES[i][0]) / WIDE;
  const dz = (o.z - HOLES[i][1] - (o.x - HOLES[i][0]) * 0.08) / DEEP;
  return dx * dx + dz * dz < 1;
}

function goIn(W, P, i) {
  const p = W.player;
  letGo(W);
  p.mode = 'free';
  P.lean = hyp(p.vx, p.vz) > 1 ? Math.atan2(p.vz, p.vx) : 0;
  P.under = INSIDE;
  P.out = 1 - i;
  W.events.push({ type: 'placehit', place: 'cutaway', x: p.x, z: p.z, enemy: 0, you: true });
}
function comeOut(W, P) {
  const p = W.player;
  const [x, z] = HOLES[P.out];
  P.under -= DT;
  p.x += (x - p.x) * 0.2;
  p.z += (z - p.z) * 0.2;
  p.vx = p.vz = 0;
  p.safe = Math.max(p.safe, 0.35);
  p.stagger = Math.max(p.stagger, DT * 2);
  p.cool = Math.max(p.cool, DT * 2);
  if (P.under > 0) return;
  P.under = 0;
  P.dizzy = AGAIN;
  p.x = x;
  p.z = z - Math.sign(z) * 0.4;
  p.stagger = p.cool = 0;
  sling(W, Math.atan2(-Math.sign(z), Math.cos(P.lean) * 0.8), 17, 0.14);
  W.events.push({ type: 'placehit', place: 'cutaway', x, z, enemy: 0, you: true, out: true });
}
function throughWith(W, f, i) {
  const [x, z] = HOLES[1 - i];
  f.through = W.t + AGAIN + 1.6;
  W.events.push({ type: 'placehit', place: 'cutaway', x: f.x, z: f.z, enemy: f.id });
  f.x = HOLES[i][0];
  f.z = HOLES[i][1];
  toss(W, f, x, z - Math.sign(z) * 2.1, { high: -4, seconds: 0.55, flat: true, stun: 1.7 });
}
/** One is in the hole, the other isn't, and the cord goes over the edge. */
function snag(W, f) {
  if (f.stuck > 0) return;
  for (const o of W.enemies)
    if (o.kind === 'dice' && (o === f || o.id === f.mate) && !o.ghost) {
      o.stuck = 3;
      o.free = 7;
      o.vx = o.vz = 0;
      o.through = W.t + 9;
      become(o, 'snag');
    }
  W.events.push({ type: 'placehit', place: 'cutaway', x: f.x, z: f.z, enemy: f.id, stuck: true });
}
