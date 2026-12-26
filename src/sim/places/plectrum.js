// Plectrum. Somebody has picked up the other one, and is going to play. It comes in at one end and goes along one edge of the floor to the other, all the
// way, and everything in its way goes with it. It is a plectrum, though: whichever of your wires are made fast along that edge, it plays, and a wire
// that is played spits lead at whoever is nearest. Leave it some.
import { clamp, lerp, smooth } from '../../shared/math.js';
import { flip } from '../enemies/shamisen/kasa.js';
import { strum } from '../road/fittings.js';
import { DT } from '../tuning.js';
import { light, sound, stands, strike, strikeYou } from './bodies.js';

const SPEED = 12.5; // units a second
export const ENDS = 14.2; // where it comes in, and goes out
const DEEP = 3.1; // how far in from the wall it reaches
const THICK = 0.85;

/** How far the wall is from the middle line, there. */
export const wallAt = x => 4.75 + 2.5 * smooth(clamp((x + 4.6) / 14.4));

export const plectrum = {
  tell: 1.5,
  on: (ENDS * 2) / SPEED,
  rest: [9, 13],
  shows: true,
  init(P) {
    P.edge = -1; // -1 along the back, 1 along the front
    P.way = 1;
    P.deep = DEEP;
    P.did = [];
  },
  /** The first time along the back, where you can see all of it. After that, wherever most of them are. */
  pick(W, P) {
    let n = W.odds(-0.8, 0.8);
    for (const f of W.enemies) if (stands(f) && Math.abs(f.z) > 1.2) n += Math.sign(f.z);
    P.edge = !P.times || n < 0 ? -1 : 1;
    P.way = W.odds() < 0.5 ? -1 : 1;
    P.x = -P.way * ENDS;
    P.z = P.edge * (wallAt(P.x) - DEEP / 2);
    P.did.length = 0;
  },
  runs(W, P) {
    const was = P.x;
    P.x += P.way * SPEED * DT;
    P.z = P.edge * (wallAt(P.x) - DEEP / 2);
    const p = W.player;
    for (const s of W.strings) {
      if (s.mode !== 'set' || s.old || P.did.includes(s.id)) continue;
      const end = s.a[1] * P.edge > s.b[1] * P.edge ? s.a : s.b;
      if (end[1] * P.edge < 2.5 || (end[0] - was) * (end[0] - P.x) > 0) continue;
      P.did.push(s.id);
      const z = P.edge * (wallAt(end[0]) - 1);
      sound(W, s, end[0], z, 1);
      // It spits from a third of the way along, clear of the wall.
      const other = end === s.a ? s.b : s.a;
      strum(W, s, lerp(end[0], other[0], 0.35), lerp(end[1], other[1], 0.35));
      W.events.push({ type: 'placehit', place: 'plectrum', x: end[0], z, enemy: 0, string: s.id });
    }
    for (const f of W.enemies) {
      if (!stands(f) || P.did.includes(f.id) || !under(P, f, f.r)) continue;
      P.did.push(f.id);
      W.events.push({ type: 'placehit', place: 'plectrum', x: f.x, z: f.z, enemy: f.id });
      if (f.kind === 'kasa') turnOut(W, P, f);
      else strike(W, f, 2, P.way > 0 ? 0 : Math.PI, light(f) ? 15 : 0, 1.2);
    }
    if (!P.did.includes(0) && under(P, p, p.r * 0.7) && p.mode !== 'dash') {
      P.did.push(0);
      strikeYou(W, p.x - P.way, p.z, 12);
    }
  },
};
const under = (P, o, r) => Math.abs(o.x - P.x) < THICK + r && o.z * P.edge > wallAt(o.x) - DEEP - r * 0.4;

/** An umbrella, and a slap of wind from the side. */
function turnOut(W, P, f) {
  if (f.mode === 'flipped') return;
  f.open = 1;
  f.rides = f.high = f.wind = 0;
  f.face = P.way > 0 ? Math.PI : 0;
  flip(W, f);
}
