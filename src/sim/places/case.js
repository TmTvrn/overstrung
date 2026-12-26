// Case. It lies open in the snow at night, and the wind has hold of the lid. It nods: its shadow comes creeping out from the back, and stops, for a good
// second; then the lid drops halfway and everything that has settled on it comes down along the back of the floor. Under it, that hurts. After
// that it is dark, but for the northern lights, which come in under the lid and go over from the back to the front. Every wire they pass hums: with
// somebody shut in behind it, it rings them again. And what you throw through them comes out the other side as lightning.
import { hyp } from '../../shared/math.js';
import { DT } from '../tuning.js';
import { adrift, carry, carryYou, light, sound, stands, strike, strikeYou } from './bodies.js';

export const DROP = { z: -2.5, slope: 0.35 }; // as far in from the back as the snow comes
const LATE = 0.9; // seconds after the drop, by when it is dark and they begin
const CROSS = 5.4; // seconds they take to go over
export const WIDE = 1.3; // half as wide as they are
const FROM = -8.5; // where they come in, up the floor, and where they go out
const TO = 9.5;
const GUST = 5; // units a second, for a moment

/** How far down the floor they hang now, there: a curtain, and it is never still. */
export const auroraAt = (P, x) =>
  P.z + Math.sin(x * 0.34 + P.t * 0.8 + P.way) * 1.3 + Math.sin(x * 0.85 - P.t * 1.3) * 0.4;
/** How far out the snow comes, there. */
export const dropAt = x => DROP.z + Math.sin(x * 0.7) * DROP.slope;

export const velvet = {
  tell: 1.7,
  on: LATE + CROSS,
  rest: [7, 11],
  shows: true,
  init(P) {
    P.way = 0; // how they are folded this time
    P.lit = 0; // 0..1, how much of them there is
    P.did = [];
  },
  pick(W, P) {
    P.way = W.odds(0, 6);
    P.x = 0;
    P.z = dropAt(0) - 1.8;
    P.did.length = 0;
  },
  begins(W, P) {
    P.z = FROM;
    const p = W.player;
    for (const f of W.enemies) {
      if (!stands(f) || f.z - f.r * 0.5 > dropAt(f.x)) continue;
      const { x, z } = f;
      strike(W, f, 2, Math.PI / 2, 9, 1.3);
      W.events.push({ type: 'placehit', place: 'case', x, z, enemy: f.id, string: 0 });
    }
    if (p.z < dropAt(p.x)) strikeYou(W, p.x, p.z - 1, 11);
  },
  runs(W, P) {
    // Its own wind, down and out toward you.
    const gust = Math.max(0, 1 - P.t / 0.45) * GUST * DT;
    if (gust) {
      carryYou(W, 0, gust);
      for (const f of W.enemies) if (stands(f) && light(f)) carry(W, f, 0, gust);
    }
    const k = Math.max(0, P.t - LATE) / CROSS;
    P.lit = Math.min(1, k * 7, (1 - k) * 7);
    P.z = FROM + k * (TO - FROM);
    if (P.lit < 0.3) return;
    for (const s of W.strings) {
      if (s.mode !== 'set' || s.old || P.did.includes(s.id)) continue;
      const x = (s.a[0] + s.b[0]) / 2;
      const z = (s.a[1] + s.b[1]) / 2;
      // As its middle goes under the front of them.
      if (auroraAt(P, x) + WIDE * 0.5 < z) continue;
      P.did.push(s.id);
      sound(W, s, x, z, 0.8);
      W.events.push({ type: 'placehit', place: 'case', x, z, enemy: 0, string: s.id });
    }
    for (const q of W.shots) {
      if (!q.mine || !adrift(q) || q.lies || q.charged || Math.abs(q.z - auroraAt(P, q.x)) > WIDE) continue;
      if (hyp(q.vx, q.vz) < 3) continue;
      q.charged = true;
      W.events.push({ type: 'placehit', place: 'case', x: q.x, z: q.z, enemy: 0, string: 0, bolt: true });
    }
  },
  ends(W, P) {
    P.lit = 0;
  },
};
