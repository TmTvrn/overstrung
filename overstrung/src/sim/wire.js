// A string as a thing: where it lies, what it is tuned to, and how it comes down. What you do with one is in strings.js.
import { clamp, lerp, near, spot } from './geometry.js';

/** By id. There are never more than a handful, so looking along the list is the fastest index there is. */
export function stringOf(W, id) {
  for (let i = 0; i < W.strings.length; i++) if (W.strings[i].id === id) return W.strings[i];
  return undefined;
}
/** Up, and bearing on both ends. */
export const taut = s => !!s && (s.mode === 'set' || s.mode === 'hold');

/** How many straight runs of wire it is made of right now... */
export const legs = s => (s.mode === 'hold' ? 2 : 1);
const TIPS = [
  [0.5, 0.5],
  [0.5, 0.5],
];
/** ...and the corners they run between, 0 to legs(s). Tips in flight are scratch: use them before you ask about another string. */
export function corner(s, i) {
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

const BEST = spot();
const TRY = spot();
/** Nearest point to (x,z) anywhere on the wire as it lies now. */
export function nearest(x, z, s, out = BEST) {
  near(x, z, corner(s, 0), corner(s, 1), out);
  if (s.mode === 'hold' && near(x, z, s.bend, s.b, TRY).d < out.d) Object.assign(out, TRY);
  return out;
}

const D_MINOR_PENTATONIC = [0, 3, 5, 7, 10];
const LOWEST = 38; // midi: the D a string the width of the floor sounds
/** Half the length, an octave up, always in D minor pentatonic: nothing you do is a wrong note. */
export function pitch(L) {
  const want = LOWEST + 12 * Math.log2(24 / clamp(L, 2, 24));
  let best = LOWEST;
  for (let octave = 0; octave < 5; octave++)
    for (const n of D_MINOR_PENTATONIC) {
      const midi = LOWEST + octave * 12 + n;
      if (Math.abs(midi - want) < Math.abs(best - want)) best = midi;
    }
  return best;
}

/** It comes down: of itself, or cut at (x,z). Whatever it was carrying is lost, and so is your hold on it. */
export function letGo(W, s, x, z) {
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
