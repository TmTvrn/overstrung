// Flower Path. There is a lift in the walkway, and another in the stage, for ghosts to come up on. Lanterns light round one of them, and it is armed.
// Whoever steps on it next goes down. They come up again, a good while later and with no idea where they are, and if you have strung a trap round the
// hatch by then they come up in it. It takes you as well, and nothing can touch you down there, and it does not send you back up with nothing.
import { hyp } from '../../shared/math.js';
import { become } from '../enemies/behaviour.js';
import { ENEMIES } from '../enemies/registry.js';
import { DT } from '../tuning.js';
import { letGo, light, stands, strike, toss } from './bodies.js';

export const LIFTS = [
  [-9, 3.5],
  [2.2, 0],
];
export const HATCH = 1.9; // half as wide as it is
const ARMED = 9; // seconds it waits for somebody
const CREAK = 0.75; // seconds from the first foot on it to the drop
export const BELOW = { them: 3.1, you: 1.7 }; // seconds, there and back
const GIFT = 3; // lead you come up with, in the next wire you take hold of

export const path = {
  tell: 1.5,
  on: ARMED + CREAK + BELOW.them + 0.6,
  rest: [6, 9],
  shows: 0.8,
  init(P) {
    P.lift = 0;
    P.part = 'shut'; // 'shut', 'armed', 'creaks', 'down'
    P.since = 0; // seconds of that
    P.rider = 0; // seconds until you are up again
    [P.x, P.z] = LIFTS[0];
  },
  /** The walkway first, that being what it is for. */
  pick(W, P) {
    P.lift = P.times ? (P.lift + (W.odds() < 0.75 ? 1 : 0)) % 2 : 0;
    [P.x, P.z] = LIFTS[P.lift];
    P.part = 'shut';
    P.since = 0;
  },
  begins(W, P) {
    part(P, 'armed');
  },
  runs(W, P) {
    const p = W.player;
    P.since += DT;
    if (P.part === 'armed') {
      const foot =
        p.mode !== 'dash' && on(P, p) ? p : W.enemies.find(f => stands(f) && !ENEMIES[f.kind].flies?.(f) && on(P, f));
      if (foot) {
        part(P, 'creaks');
        W.events.push({
          type: 'placehit',
          place: 'path',
          x: P.x,
          z: P.z,
          enemy: foot === p ? 0 : foot.id,
          creak: true,
        });
      } else return P.since > ARMED;
    } else if (P.part === 'creaks') {
      if (P.since >= CREAK) drop(W, P);
    } else return P.since > P.stays;
    return false;
  },
  always(W, P) {
    if (!(P.rider > 0)) return;
    // Under the stage. It is dark, there is a cat, and nobody can get at you.
    const p = W.player;
    P.rider -= DT;
    p.x = P.x;
    p.z = P.z;
    p.vx = p.vz = 0;
    p.safe = Math.max(p.safe, 0.5);
    p.stagger = Math.max(p.stagger, DT * 2);
    p.cool = Math.max(p.cool, DT * 2);
    if (P.rider > 0) return;
    P.rider = 0;
    p.stagger = p.cool = 0;
    W.marcato = Math.max(W.marcato, GIFT);
    W.events.push({ type: 'placehit', place: 'path', x: P.x, z: P.z, enemy: 0, up: true });
  },
  ends(W, P) {
    P.part = 'shut';
    P.since = 0;
  },
};
const on = (P, o) => hyp(o.x - P.x, o.z - P.z) < HATCH;
function part(P, name) {
  P.part = name;
  P.since = 0;
}

function drop(W, P) {
  const p = W.player;
  let took = 0;
  for (const f of W.enemies) {
    if (!stands(f) || ENEMIES[f.kind].flies?.(f) || !on(P, f)) continue;
    // Too much lion for the hole. It has a foot in it.
    if (f.kind === 'lion') {
      if (f.mode === 'down' || f.mode === 'nod' || f.mode === 'doze') continue;
      f.lie = 2.6;
      become(f, 'down');
      W.events.push({ type: 'placehit', place: 'path', x: f.x, z: f.z, enemy: f.id, stuck: true });
      return (part(P, 'down'), (P.stays = 1.2));
    }
    took++;
    strike(W, f, 1, Math.PI / 2);
    if (f.dead) continue;
    if (light(f)) toss(W, f, P.x, P.z, { high: -5, seconds: BELOW.them, flat: true, stun: 2.2 });
  }
  const you = on(P, p) && p.mode !== 'dash';
  if (you) {
    letGo(W);
    p.mode = 'free';
    P.rider = BELOW.you;
    p.safe = Math.max(p.safe, 0.5);
  }
  part(P, 'down');
  P.stays = (took ? BELOW.them : you ? BELOW.you : 0.6) + 0.4;
  W.events.push({ type: 'placehit', place: 'path', x: P.x, z: P.z, enemy: 0, many: took, you, drops: true });
}
