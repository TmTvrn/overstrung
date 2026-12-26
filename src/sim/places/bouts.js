// Bouts. Somebody has picked up the bow, and is trying the fiddle while everybody is still on it. It comes down across the top from edge to edge, and is
// drawn: once down, and once back up. Whoever is under the hair goes along with it, as far as the rim or the first wire, and every wire it lies across it
// plays: with somebody shut in behind one, that rings them again, on both strokes. So lay your wires across where it is coming down.
import { clamp } from '../../shared/math.js';
import { stringEnd, stringSegments } from '../strings/wire.js';
import { DT } from '../tuning.js';
import { adrift, carry, carryLoose, carryYou, light, sound, stands, strike, strikeYou } from './bodies.js';

export const STROKE = 1.25; // seconds each way
export const HAIR = 1.05; // half as wide as the hair is
const DRAW = 9.5; // units a second at the middle of a stroke
const HARD = 5; // coming up against something faster than this hurts
const DRIFT = 1.4; // units it creeps along the strings between the strokes: nobody plays in quite the same place twice

export const bouts = {
  tell: 1.5,
  on: STROKE * 2,
  rest: [8, 12],
  shows: true,
  init(P) {
    P.way = 1; // the first stroke: 1 toward you, -1 away
    P.creep = 1;
    P.from = 0;
    P.flow = 0; // units a second, now
    P.stroke = 0;
    P.did = []; // wires played, in this stroke
    P.met = []; // whoever has come up against something, in this stroke
  },
  /** Where it has most to play and most to carry. */
  pick(W, P) {
    let most = -Infinity;
    for (let i = 0; i < 9; i++) {
      const x = W.odds(-8.5, 8.5);
      let n = W.odds(0, 0.8);
      for (const s of W.strings) if (s.mode === 'set' && !s.old && crosses(s, x)) n += 1;
      for (const f of W.enemies) if (stands(f) && Math.abs(f.x - x) < HAIR + f.r) n += 0.8;
      if (n > most) [most, P.x] = [n, x];
    }
    P.from = P.x;
    P.z = 0;
    P.creep = P.x > 0 ? -1 : 1;
    // First whichever way has the most of them to carry the furthest.
    let side = W.odds(-0.5, 0.5);
    for (const f of W.enemies) if (stands(f) && Math.abs(f.x - P.x) < HAIR + f.r) side += Math.sign(f.z);
    P.way = side > 0 ? -1 : 1;
  },
  begins(W, P) {
    P.stroke = 0;
    P.did.length = P.met.length = 0;
  },
  runs(W, P) {
    const stroke = P.t >= STROKE ? 1 : 0;
    if (stroke !== P.stroke) {
      P.stroke = stroke;
      P.did.length = P.met.length = 0;
    }
    const k = (P.t - stroke * STROKE) / STROKE;
    P.flow = P.way * (stroke ? -1 : 1) * Math.sin(clamp(k) * Math.PI) * DRAW;
    P.x = P.from + P.creep * DRIFT * P.k;
    play(W, P);
    drag(W, P);
  },
  ends(W, P) {
    P.flow = 0;
  },
};
const crosses = (s, x) => (s.a[0] - x) * (s.b[0] - x) < 0;
const under = (P, o) => Math.abs(o.x - P.x) < HAIR + o.r * 0.4;

/** Every wire it lies across, once each stroke, as soon as the stroke has some weight in it. */
function play(W, P) {
  if (Math.abs(P.flow) < DRAW * 0.5) return;
  for (const s of W.strings) {
    if (s.mode !== 'set' || s.old || P.did.includes(s.id)) continue;
    for (let i = 0; i < stringSegments(s); i++) {
      const a = stringEnd(s, i);
      const b = stringEnd(s, i + 1);
      if ((a[0] - P.x) * (b[0] - P.x) > 0) continue;
      const u = (P.x - a[0]) / (b[0] - a[0] || 1);
      const z = a[1] + (b[1] - a[1]) * u;
      P.did.push(s.id);
      sound(W, s, P.x, z, 0.9);
      W.events.push({ type: 'placehit', place: 'bouts', x: P.x, z, enemy: 0, string: s.id, stroke: P.stroke });
      break;
    }
  }
}
function drag(W, P) {
  const dz = P.flow * DT;
  const p = W.player;
  if (under(P, p) && p.mode !== 'dash' && p.mode !== 'hold') {
    const to = p.z + dz;
    carryYou(W, 0, dz);
    if (Math.abs(P.flow) > HARD && Math.abs(p.z - to) > Math.abs(dz) * 0.6 && !P.met.includes(0)) {
      P.met.push(0);
      strikeYou(W, p.x, p.z + Math.sign(dz), 8);
    }
  }
  for (const f of W.enemies) {
    if (!stands(f) || !under(P, f)) continue;
    const heavy = light(f) ? 1 : 0.45;
    if (!carry(W, f, 0, dz * heavy) || Math.abs(P.flow) * heavy < HARD * 0.5 || P.met.includes(f.id)) continue;
    P.met.push(f.id);
    const { x, z } = f;
    strike(W, f, 1, dz > 0 ? -Math.PI / 2 : Math.PI / 2, 3, 1);
    W.events.push({ type: 'placehit', place: 'bouts', x, z: z + Math.sign(dz) * f.r, enemy: f.id, string: 0 });
  }
  for (const q of W.shots) if (adrift(q) && q.lies && under(P, q)) carryLoose(q, 0, dz);
}
