// A string as a thing: where it lies, what it is tuned to, and how it comes down. What you do with one is in weapon.js.
import { FLOOR, toRim } from '../../shared/arena.js';
import { clamp, lerp } from '../../shared/math.js';
import { nearestOnSegment, createSpot } from '../geometry.js';

/** By id. There are never more than a handful, so looking along the list is the fastest index there is. */
export function stringOf(W, id) {
  for (let i = 0; i < W.strings.length; i++) if (W.strings[i].id === id) return W.strings[i];
  return undefined;
}
/** Up, and bearing on both ends. */
export const isTaut = s => !!s && (s.mode === 'set' || s.mode === 'hold');

/** ...and lying straight, which is what makes it a side of the spaces beside it. Drawn, it is open: they can walk out under it. */
export const closesOff = s => isTaut(s) && !s.drawn;

/** How many straight runs of wire it is made of right now... */
export const stringSegments = s => (s.mode === 'hold' ? 2 : 1);
const TIPS = [
  [0.5, 0.5],
  [0.5, 0.5],
];
/** ...and the corners they run between, 0 to stringSegments(s). Tips in flight are scratch: use them before you ask about another string. */
export function stringEnd(s, i) {
  if (s.mode === 'fly') {
    const end = i ? s.b : s.a;
    const k = i ? s.lb : s.la;
    TIPS[i][0] = lerp(s.o[0], end[0], k);
    TIPS[i][1] = lerp(s.o[1], end[1], k);
    return TIPS[i];
  }
  if (i === 0) return s.a;
  return i === 1 && s.mode === 'hold' ? s.bend : s.b;
}

/** Laid from (x,z), square to `aim`, from rim to rim. */
export function createString(W, x, z, aim) {
  const ux = -Math.sin(aim);
  const uz = Math.cos(aim);
  const A = toRim(x, z, -ux, -uz);
  const B = toRim(x, z, ux, uz);
  const L = A + B;
  return {
    id: W.id++,
    a: [x - ux * A, z - uz * A],
    b: [x + ux * B, z + uz * B],
    o: [x, z],
    mode: 'fly',
    la: 0,
    lb: 0,
    A,
    B,
    L,
    bend: [x, z],
    at: A / L,
    pull: 0,
    drawn: false, // pulled out of line since it was taken hold of
    square: undefined, // the way it faces, once drawn
    dir: [Math.cos(aim), Math.sin(aim)],
    amp: 0,
    note: noteFor(L),
    loads: 0,
    wear: 0,
    buzz: 0, // seconds it has left to rattle: it throws harder, and then it parts (enemies/hollow/fuzz.js)
    howl: 0, // 0..1, how near it is to feeding back (enemies/hollow/amp.js)
    age: 0,
    gone: 0,
    cut: null,
    old: false, // it was here before you: not one of yours, not to be taken hold of, and nothing wears it
    last: 0, // seconds an old one has left, once it has rung
  };
}

const BEST = createSpot();
const TRY = createSpot();
/** Nearest point to (x,z) anywhere on the wire as it lies now. */
export function nearestOnString(x, z, s, out = BEST) {
  nearestOnSegment(x, z, stringEnd(s, 0), stringEnd(s, 1), out);
  if (s.mode === 'hold' && nearestOnSegment(x, z, s.bend, s.b, TRY).d < out.d) Object.assign(out, TRY);
  return out;
}

const LOWEST = 38; // midi: the D a string the width of the floor sounds
/** Half the length, an octave up, always in the scale of the instrument: nothing you do is a wrong note. */
function noteFor(L) {
  const want = LOWEST + 12 * Math.log2(24 / clamp(L, 2, 24));
  let best = LOWEST;
  for (let octave = 0; octave < 5; octave++)
    for (const n of FLOOR.steps) {
      const midi = LOWEST + octave * 12 + n;
      if (Math.abs(midi - want) < Math.abs(best - want)) best = midi;
    }
  return best;
}

/** It comes down: of itself, or cut at (x,z). Whatever it was carrying is lost, and so is your hold on it. */
export function dropString(W, s, x, z) {
  if (s.mode === 'gone') return;
  const severed = x !== undefined;
  s.mode = 'gone';
  s.gone = 0;
  s.cut = severed ? [x, z] : null;
  for (const q of W.shots)
    if (q.held === s.id) {
      q.held = 0;
      q.vx = q.vz = 0;
      q.dead = true;
    }
  const p = W.player;
  if (p.string === s.id) {
    p.string = 0;
    p.draw = 0;
    if (p.mode !== 'dash') p.mode = 'free';
  }
  W.events.push(severed ? { type: 'cut', string: s.id, x, z } : { type: 'gone', string: s.id });
  W.dirty = true;
}
