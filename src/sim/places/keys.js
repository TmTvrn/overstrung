// Keys. A key goes down under whoever is standing on it, the way a key does, and then it comes up. The more of them are on it the sooner it is that one. It
// throws them clean off, to one side or the other: over a wire, if there is one, and straight into a trap, if you had one standing open there.
// It throws you as well, and where to is up to you: lean the way you mean to go.
import { FLOOR, KEY } from '../../shared/arena.js';
import { clamp, hyp } from '../../shared/math.js';
import { armedAt, light, sling, stands, strike, toss } from './bodies.js';

export const KEYS = 5;
const EDGE = 0.25; // a body whose middle is this near the crack is on neither
const FAR = 2.1; // units past the edge of the key that they come down
const UP = 0.5; // seconds it takes to stop shaking
const TINES = 3; // seconds a fork stands there stuck in the wood by its own two prongs
const SHARP = -2.3; // further back than this the black keys begin

export const keyAt = x => clamp(Math.floor(x / KEY + 0.5), -2, 2);

export const keys = {
  tell: 1.45,
  on: UP,
  rest: [8, 12],
  shows: true,
  init(P) {
    P.key = 0;
  },
  /** Where the weight is. */
  pick(W, P) {
    let most = -1;
    for (let k = -2; k <= 2; k++) {
      let n = keyAt(W.player.x) === k ? 0.7 : 0;
      for (const f of W.enemies) if (stands(f) && on(f, k)) n += light(f) ? 1 : 0.4;
      n += W.odds() * 0.3;
      if (n > most) [most, P.key] = [n, k];
    }
    P.x = P.key * KEY;
    P.z = 2;
  },
  begins(W, P) {
    const p = W.player;
    let thrown = 0;
    for (const f of W.enemies) {
      if (!stands(f) || !on(f, P.key)) continue;
      thrown++;
      if (!light(f)) {
        strike(W, f, 1, 0, 0, 0.8);
        continue;
      }
      const side = whichWay(W, P, f);
      const x = P.x + side * (KEY / 2 + FAR);
      const z = Math.max(f.z, SHARP + f.r) * 0.9;
      const fork = f.kind === 'fork';
      strike(W, f, 1, side > 0 ? 0 : Math.PI);
      if (!f.dead) toss(W, f, x, z, { high: 3.6, seconds: 0.62, stun: fork ? TINES : 1.2 });
      if (fork) f.stands = W.t + 0.62 + TINES; // for whoever draws it
    }
    if (on(p, P.key) && p.mode !== 'dash') {
      thrown++;
      const lean = hyp(p.vx, p.vz) > 1.5 ? Math.atan2(p.vz, p.vx) : p.x < P.x ? Math.PI : 0;
      sling(W, lean, 21, 0.24);
      p.safe = Math.max(p.safe, 0.45);
    }
    W.events.push({ type: 'placehit', place: 'keys', x: P.x, z: P.z, enemy: 0, many: thrown, key: P.key });
  },
  runs() {},
};
const on = (o, k) => Math.abs(o.x - k * KEY) < KEY / 2 - EDGE;

/** To where there is a trap standing open, if there is one. Else away from where it stood, or back in if that is off the end. */
function whichWay(W, P, f) {
  const z = Math.max(f.z, SHARP + f.r) * 0.9;
  for (const side of [-1, 1]) if (armedAt(W, P.x + side * (KEY / 2 + FAR), z)) return side;
  const side = f.x < P.x ? -1 : 1;
  return Math.abs(P.x + side * (KEY / 2 + FAR)) > FLOOR.half - f.r ? -side : side;
}
