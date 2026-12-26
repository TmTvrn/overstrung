// Hammers. They have only ever done one thing, and they do it to whoever is under them: a run of five, one after another round one of the two arches, as
// quick as fingers. You see all five lift, and their shadows on the felt. A hammer on a creature flattens it. A hammer on a wire is what a hammer
// is for: it sounds, and anybody shut in behind it is rung again.
import { hyp } from '../../shared/math.js';
import { hitEnemy } from '../combat.js';
import { become } from '../enemies/behaviour.js';
import { isTaut, nearestOnString } from '../strings/wire.js';
import { sound, stands, strike, strikeYou } from './bodies.js';

export const MANY = 5;
export const APART = 0.17; // seconds between two of them
export const FALL = 0.12; // seconds from the top of its swing to the felt
export const LIE = 0.45; // seconds it stays down
const HEAD = 1.45; // how near its middle is under it
const ARCH = { x: 6.9, z: -1.7, wide: 3.9, tall: 3.3 }; // the line they fall along, from the middle of an arch
const DEEP = [0, 2.6]; // how much further in than that they can reach

export const hammers = {
  tell: 1.35,
  on: MANY * APART + FALL + LIE,
  rest: [10, 14],
  shows: true,
  init(P) {
    P.side = 1;
    P.falls = Array.from({ length: MANY }, () => ({ x: 0, z: 0, turn: 0, due: 0, down: false }));
  },
  /** Over whichever arch has most to hit under it, as far in as they are standing. */
  pick(W, P) {
    const p = W.player;
    let left = p.x < 0 ? 0.6 : 0;
    let right = p.x < 0 ? 0 : 0.6;
    for (const f of W.enemies) if (stands(f)) f.x < 0 ? left++ : right++;
    P.side = left === right ? (W.odds() < 0.5 ? -1 : 1) : left > right ? -1 : 1;
    let deep = 0;
    let of = 0;
    for (const o of [p, ...W.enemies])
      if (o.x * P.side > 1.5) {
        deep += o.z;
        of++;
      }
    const at = of ? deep / of : -4;
    const reach = Math.max(DEEP[0], Math.min(DEEP[1], at - (ARCH.z - ARCH.tall * 0.8)));
    const back = W.odds() < 0.5;
    for (let i = 0; i < MANY; i++) {
      const o = P.falls[i];
      const a = Math.PI * (0.1 + (0.8 * (back ? MANY - 1 - i : i)) / (MANY - 1));
      o.x = P.side * ARCH.x - Math.cos(a) * ARCH.wide;
      o.z = ARCH.z - Math.sin(a) * ARCH.tall + reach;
      o.turn = Math.atan2(-Math.sin(a), -Math.cos(a) * 1.25); // which way it comes from
      o.due = i * APART + FALL;
      o.down = false;
    }
    P.x = P.side * ARCH.x;
    P.z = ARCH.z - ARCH.tall + reach;
  },
  runs(W, P) {
    for (const o of P.falls)
      if (!o.down && P.t >= o.due) {
        o.down = true;
        strikes(W, o, P.falls.indexOf(o));
      }
  },
};

function strikes(W, o, i) {
  const p = W.player;
  let rang = false;
  for (const s of W.strings) {
    if (!isTaut(s) || nearestOnString(o.x, o.z, s).d > HEAD * 0.8) continue;
    sound(W, s, o.x, o.z, 1);
    rang = true;
  }
  let hit = 0;
  for (const f of W.enemies) {
    const d = hyp(f.x - o.x, f.z - o.z);
    if (!stands(f) || d > HEAD + f.r * 0.5) continue;
    hit = f.id;
    // Somebody has rung the desk bell, and that is all it has ever wanted.
    if (f.kind === 'bell') ringBell(W, f);
    else strike(W, f, 2, Math.atan2(f.z - o.z, f.x - o.x), 4, 1.5);
    f.flat = W.t + 1.1; // for whoever draws it
  }
  if (hyp(p.x - o.x, p.z - o.z) < HEAD + p.r * 0.2) strikeYou(W, o.x, o.z);
  W.events.push({ type: 'placehit', place: 'hammers', x: o.x, z: o.z, i, enemy: hit, wire: rang });
}
/** Rung by a hammer it is as rung as it would be in a trap, but only the once for each run of them. */
function ringBell(W, f) {
  if (W.t < (f.bowled || 0)) return;
  f.bowled = W.t + 3;
  hitEnemy(W, f, 1, 0, 'chord');
  if (f.dead) return;
  become(f, 'reel');
  f.stun = Math.max(f.stun, 1.6);
}
