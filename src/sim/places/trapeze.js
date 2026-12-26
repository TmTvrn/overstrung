// Trapeze. Somebody leans on the tremolo bar. The tailpiece goes with it, and the whole floor tips: everything that isn't made fast slides down to one end,
// and then, when the bar comes back, to the other. A wire across the way catches all of it. One in your hands, and you are made fast as well.
import { hyp } from '../../shared/math.js';
import { DT } from '../tuning.js';
import { adrift, carry, carryLoose, carryYou, light, stands, strike } from './bodies.js';

export const SWAY = 1.65; // seconds each way
const SLIDE = 9.5; // units a second at the steepest
const HARD = 5.5; // coming up against something faster than this hurts

export const trapeze = {
  tell: 1.4,
  on: SWAY * 2,
  rest: [8, 12],
  shows: true,
  init(P) {
    P.way = 1;
    P.tilt = 0; // -1..1: down to the left, or to the right
  },
  /** First away from where most of them are, so that they have the longer way to come. */
  pick(W, P) {
    let n = W.odds(-0.5, 0.5);
    for (const f of W.enemies) if (stands(f)) n += Math.sign(f.x);
    P.way = n > 0 ? -1 : 1;
  },
  runs(W, P) {
    const back = P.t >= SWAY;
    const k = (P.t % SWAY) / SWAY;
    P.tilt = P.way * (back ? -1 : 1) * Math.sin(k * Math.PI);
    const v = P.tilt * SLIDE;
    carryYou(W, v * 0.72 * DT, 0);
    for (const f of W.enemies) {
      if (!stands(f)) continue;
      const heavy = light(f) ? 1 : 0.5;
      const stopped = carry(W, f, v * heavy * DT, 0);
      // Whoever has just got its mouth open for a big one swallows its own tongue.
      if (f.kind === 'wah' && Math.abs(P.tilt) > 0.6 && (f.mode === 'waa' || (f.mode === 'aim' && f.swell > 0.5)))
        strike(W, f, 1, 0);
      if (!stopped || Math.abs(v) * heavy < HARD || W.t < (f.bowled || 0) || !meets(W, f, v)) continue;
      f.bowled = W.t + 1.1;
      strike(W, f, 1, v > 0 ? Math.PI : 0, 3, 1);
      W.events.push({ type: 'placehit', place: 'trapeze', x: f.x + Math.sign(v) * f.r, z: f.z, enemy: f.id });
    }
    for (const q of W.shots) {
      if (!adrift(q)) continue;
      if (q.lies) carryLoose(q, v * 1.1 * DT, 0);
      else if (!q.heavy) q.vx += v * 1.2 * DT;
    }
  },
  ends(W, P) {
    P.tilt = 0;
  },
};
/** Did it come to a stop, or has it only brushed along something? */
function meets(W, f, v) {
  const was = f.slidX;
  f.slidX = f.x;
  return was !== undefined && Math.abs(f.x - was) < Math.abs(v) * DT * 0.35 && hyp(f.x - was, 0) < 1;
}
