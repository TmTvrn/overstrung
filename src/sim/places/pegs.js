// Pegs. They were put here to tighten wire. One of the four creaks, and then it turns, a good half of the way round. Any wire of yours made fast near it
// comes up so tight it sings: what is thrown from it hits twice as hard, whatever comes at it is parried, and in a few seconds it parts. Anybody who was
// leaning on that wire goes over the top of it. And anybody who was leaning on the peg is wiped off it.
import { hyp } from '../../shared/math.js';
import { become } from '../enemies/behaviour.js';
import { nearestOnString, isTaut } from '../strings/wire.js';
import { DT } from '../tuning.js';
import { light, sound, stands, strike, strikeYou, toss } from './bodies.js';

export const PEGS = [
  [-5.1, -5.9],
  [5.1, -5.9],
  [-5.1, 5.9],
  [5.1, 5.9],
];
const ROUND = 1.75; // how thick one is
const REACH = 4.6; // from the middle of it to a wire it can take up
const TIGHT = 6.5; // seconds before a wire that tight parts
const OVER = 3.4; // units past the wire that they are thrown
const WIPE = 1; // how near its side you are wiped off it

export const pegs = {
  tell: 1.35,
  on: 0.7,
  rest: [8, 12],
  shows: true,
  init(P) {
    P.peg = 0;
    P.way = 1;
    P.turns = [0, 0, 0, 0]; // how far round each of them is
  },
  /** The one with most to do: wire first, and then whoever is standing by. */
  pick(W, P) {
    let most = -1;
    PEGS.forEach(([x, z], i) => {
      let n = W.odds();
      for (const s of W.strings) if (isTaut(s) && !s.old && nearestOnString(x, z, s).d < REACH) n += 2;
      for (const f of W.enemies) if (stands(f) && hyp(f.x - x, f.z - z) < 4) n += 0.7;
      if (n > most) [most, P.peg] = [n, i];
    });
    [P.x, P.z] = PEGS[P.peg];
    P.way = P.x * P.z > 0 ? 1 : -1;
  },
  begins(W, P) {
    for (const s of W.strings) {
      if (!isTaut(s) || s.old) continue;
      const near = nearestOnString(P.x, P.z, s);
      if (near.d > REACH) continue;
      sound(W, s, near.x, near.z, 1);
      s.buzz = TIGHT;
      W.events.push({
        type: 'placehit',
        place: 'pegs',
        x: s.a[0] * 0.5 + s.b[0] * 0.5,
        z: s.a[1] * 0.5 + s.b[1] * 0.5,
        enemy: 0,
        string: s.id,
      });
      for (const f of W.enemies) if (stands(f) && nearestOnString(f.x, f.z, s).d < f.r + 0.45) over(W, f, s);
    }
    const p = W.player;
    for (const f of W.enemies)
      if (stands(f) && hyp(f.x - P.x, f.z - P.z) < ROUND + f.r + WIPE) {
        wipe(W, P, f);
        if (f.kind === 'octopus') sitDown(f);
      }
    if (hyp(p.x - P.x, p.z - P.z) < ROUND + p.r + WIPE * 0.5) strikeYou(W, P.x, P.z);
  },
  runs(W, P) {
    P.turns[P.peg] += P.way * (Math.PI / this.on) * DT;
  },
};

/** Thrown over it by its own weight, like somebody sitting on a skipping rope. */
function over(W, f, s) {
  const n = nearestOnString(f.x, f.z, s);
  const d = n.d || 1;
  const dir =
    n.d > 0.01 ? Math.atan2((n.z - f.z) / d, (n.x - f.x) / d) : Math.atan2(s.b[0] - s.a[0], -(s.b[1] - s.a[1]));
  if (!light(f)) {
    if (f.kind === 'octopus') sitDown(f);
    return strike(W, f, 1, dir + Math.PI, 0, 0.8);
  }
  const { x, z } = n;
  strike(W, f, 1, dir);
  if (!f.dead) toss(W, f, x + Math.cos(dir) * OVER, z + Math.sin(dir) * OVER, { high: 3.2 });
}
function wipe(W, P, f) {
  const out = Math.atan2(f.z - P.z, f.x - P.x);
  const dir = out + P.way * 0.7;
  strike(W, f, 1, dir, 10, 0.9);
}
/** Eight suckers, and not one of them was ready for that. */
function sitDown(f) {
  if (f.mode === 'reel') return;
  f.silly = 2.7;
  f.prey = f.wind = f.grip = 0;
  become(f, 'reel');
}
