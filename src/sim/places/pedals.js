// Pedals. Somebody has a foot on the right-hand one. While it is down nothing here dies away: a trap you have made goes on ringing by itself, and lead that
// meets the wall comes back for another go, theirs as well as yours. So be quick and shut somebody in, and stand where nothing can come at you twice.
// The Dust Mother can't abide it. It gets up her nose.
import { isTaut } from '../strings/wire.js';
import { sound, stands } from './bodies.js';

const SWELL = 1.15; // seconds between two swells
const SPEED = 0.8; // what lead keeps off a wall, while it is down

export const pedals = {
  tell: 1.3,
  on: 5.9,
  rest: [11, 15],
  shows: 1.4,
  init(P) {
    P.x = -0.2;
    P.z = -4.6;
    P.swells = 0;
    P.amount = 0; // 0..1, how far down it is
  },
  always(W, P) {
    const to = P.mode === 'on' && P.k < 0.95 ? 1 : P.mode === 'tell' ? 0.25 + 0.2 * P.k : 0;
    P.amount += (to - P.amount) * (to > P.amount ? 0.25 : 0.12);
  },
  begins(W, P) {
    P.swells = 0;
  },
  runs(W, P) {
    if (P.t < 0.35 + P.swells * SWELL) return;
    P.swells++;
    W.events.push({ type: 'placehit', place: 'pedals', x: P.x, z: P.z, enemy: 0, i: P.swells });
    for (const s of W.strings)
      if (isTaut(s)) sound(W, s, s.a[0] * 0.5 + s.b[0] * 0.5, s.a[1] * 0.5 + s.b[1] * 0.5, 0.55);
    for (const f of W.enemies)
      if (f.kind === 'mother' && stands(f) && (f.mode === 'breathe' || f.mode === 'aim')) {
        f.mode = 'choke';
        f.modeT = f.draw = 0;
        W.events.push({ type: 'choke', enemy: f.id, x: f.x, z: f.z });
      }
  },
};

/** Lead has met a wall. Does it come back? */
export function comesBack(W, q) {
  const P = W.place;
  return P?.id === 'pedals' && P.mode === 'on' && !P.gentle && !q.heavy && (q.rebounds = (q.rebounds || 0) + 1) < 3
    ? SPEED
    : 0;
}
