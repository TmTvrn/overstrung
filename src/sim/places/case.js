// Case. It lies open in the snow at night, and the wind has hold of the lid. It nods: its shadow comes creeping out from the back, and stops, for a good
// second; then the lid drops halfway and everything that has settled on it comes down along the back of the floor. Under it, that hurts. After
// that it is dark, but for the northern lights, which come in under the lid and go over from one side to the other. Every wire they pass hums: with
// somebody shut in behind it, it rings them again. And what you throw through them comes out the other side as lightning.
import { hyp } from '../../shared/math.js';
import { DT } from '../tuning.js';
import { adrift, carry, carryYou, light, sound, stands, strike, strikeYou } from './bodies.js';

export const DROP = { z: -2.5, slope: 0.35 }; // as far in from the back as the snow comes
const LATE = 0.9; // seconds after the drop, by when it is dark and they begin
const CROSS = 5.4; // seconds they take to go over
export const WIDE = 1.5; // half as wide as they are
const REACH = 15; // units from the middle, where they come in and go out
const GUST = 5; // units a second, for a moment

/** Where they hang now, at that depth of the floor: a curtain, and it is never still. */
export const auroraAt = (P, z) =>
  P.x + Math.sin(z * 0.42 + P.t * 0.9 + P.way) * 1.5 + Math.sin(z * 0.95 - P.t * 1.3) * 0.45;
/** How far out the snow comes, there. */
export const dropAt = x => DROP.z + Math.sin(x * 0.7) * DROP.slope;

export const velvet = {
  tell: 1.7,
  on: LATE + CROSS,
  rest: [7, 11],
  shows: true,
  init(P) {
    P.way = 1;
    P.lit = 0; // 0..1, how much of them there is
    P.did = [];
  },
  /** From the side with fewer wires, so that they go toward something. */
  pick(W, P) {
    let n = W.odds(-0.5, 0.5);
    for (const s of W.strings) if (s.mode === 'set' && !s.old) n += Math.sign(s.a[0] + s.b[0]);
    P.way = n > 0 ? 1 : -1;
    P.x = 0;
    P.z = dropAt(0) - 1.8;
    P.did.length = 0;
  },
  begins(W, P) {
    P.x = -P.way * REACH;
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
    P.x = P.way * (k * 2 - 1) * REACH;
    if (P.lit < 0.3) return;
    for (const s of W.strings) {
      if (s.mode !== 'set' || s.old || P.did.includes(s.id)) continue;
      const x = (s.a[0] + s.b[0]) / 2;
      const z = (s.a[1] + s.b[1]) / 2;
      // As its middle goes under the front of them.
      if ((auroraAt(P, z) + P.way * WIDE - x) * P.way < 0) continue;
      P.did.push(s.id);
      sound(W, s, x, z, 0.8);
      W.events.push({ type: 'placehit', place: 'case', x, z, enemy: 0, string: s.id });
    }
    for (const q of W.shots) {
      if (!q.mine || !adrift(q) || q.lies || q.charged || Math.abs(q.x - auroraAt(P, q.z)) > WIDE) continue;
      if (hyp(q.vx, q.vz) < 3) continue;
      q.charged = true;
      W.events.push({ type: 'placehit', place: 'case', x: q.x, z: q.z, enemy: 0, string: 0, bolt: true });
    }
  },
  ends(W, P) {
    P.lit = 0;
  },
};
