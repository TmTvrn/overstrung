// Soundhole. The ukulele is breathing. Out: a wind from the middle of the floor, and everything goes to the walls. Then in again, and everything comes back,
// to one place, all at once; and when it has breathed in it hiccups. That is a good moment to have a full sling. Wire breaks the wind, both ways, so
// what is behind yours stays put.
import { hyp } from '../../shared/math.js';
import { hitEnemy } from '../combat.js';
import { soundRun } from '../../shared/shelter.js';
import { DT } from '../tuning.js';
import { adrift, carry, carryLoose, carryYou, light, sling, stands, strike, strikeYou, toss } from './bodies.js';

export const BREATH = { out: 1.5, turn: 0.4, in: 1.9 }; // seconds
const WIND = { out: 6.4, in: 5.9, shot: 17, reach: 12 }; // units a second near the middle; `shot`: units a second, a second
const MOUTH = 1.7; // how near the middle the hiccup has you
const POP = 2.5; // ...and them

export const soundhole = {
  tell: 1.4,
  on: BREATH.out + BREATH.turn + BREATH.in,
  rest: [9, 13],
  shows: true,
  init(P) {
    P.wind = 0; // 1 out, -1 in
  },
  runs(W, P) {
    const { out, turn } = BREATH;
    P.wind =
      P.t < out
        ? Math.sin((P.t / out) * Math.PI) ** 0.6
        : P.t < out + turn
          ? 0
          : -Math.min(1, (P.t - out - turn) * 2.5);
    if (P.wind) blow(W, P);
  },
  ends(W, P) {
    const p = W.player;
    P.wind = 0;
    if (W.mode !== 'play') return;
    let many = 0;
    for (const f of W.enemies) {
      const d = hyp(f.x, f.z);
      if (!stands(f) || d > POP + f.r * 0.5) continue;
      many++;
      const dir = d > 0.1 ? Math.atan2(f.z, f.x) : W.odds(0, 6.28);
      strike(W, f, 1, dir, 0, 1);
      if (!f.dead && light(f))
        toss(W, f, f.x + Math.cos(dir) * 1.6, f.z + Math.sin(dir) * 1.6, { high: 4, seconds: 0.7, stun: 1.6 });
    }
    if (hyp(p.x, p.z) < MOUTH && p.mode !== 'dash') {
      many++;
      strikeYou(W, 0, 0);
      if (W.mode === 'play') sling(W, Math.atan2(p.z, p.x || 0.01), 20, 0.2);
    }
    W.events.push({ type: 'placehit', place: 'soundhole', x: 0, z: 0, enemy: 0, many });
  },
};

const sheltered = (W, o, d) => soundRun(W.strings, 0, 0, o.x / d, o.z / d, d) < d;
const strength = d => Math.max(0, Math.min(1, 1.25 - d / WIND.reach)) * Math.min(1, d / 0.8);

function blow(W, P) {
  const p = W.player;
  const v = P.wind * (P.wind > 0 ? WIND.out : WIND.in) * DT;
  let d = hyp(p.x, p.z) || 1;
  if (!sheltered(W, p, d)) carryYou(W, (p.x / d) * v * strength(d) * 0.9, (p.z / d) * v * strength(d) * 0.9);
  for (const f of W.enemies) {
    if (!stands(f)) continue;
    d = hyp(f.x, f.z) || 1;
    // A horn that is breathing in while the room does the same gets a good deal more than it wanted.
    if (P.wind < -0.9 && f.kind === 'conch' && f.mode === 'aim' && f.dress === 'shell') hitEnemy(W, f, 1, 0, 'place');
    if (sheltered(W, f, d)) continue;
    const k = v * strength(d) * (f.kind === 'jelly' ? 1.6 : light(f) ? 1 : 0.4);
    carry(W, f, (f.x / d) * k, (f.z / d) * k);
  }
  for (const q of W.shots) {
    if (!adrift(q) || q.heavy) continue;
    d = hyp(q.x, q.z) || 1;
    if (sheltered(W, q, d)) continue;
    if (q.lies) carryLoose(q, (q.x / d) * v * strength(d), (q.z / d) * v * strength(d));
    else {
      const k = P.wind * WIND.shot * strength(d) * DT;
      q.vx += (q.x / d) * k;
      q.vz += (q.z / d) * k;
    }
  }
}
