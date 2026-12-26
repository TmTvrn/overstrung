// A sound runs out over the floor and a taut wire stops it. So does a breath, in or out.
import { hyp } from '../../shared/math.js';
import { soundRun } from '../../shared/shelter.js';
import { hurtPlayer } from '../combat.js';
import { isTaut, nearestOnString, stringOf } from '../strings/wire.js';
import { DT } from '../tuning.js';

/** Have you a wire in your hands, and tight? It is something to hold on to. */
export const holdsOn = W => W.player.mode === 'hold' && isTaut(stringOf(W, W.player.string));

/** Is there nothing between `f` and `o`, `d` away, but air? */
export const openAir = (W, f, o, d) => soundRun(W.strings, f.x, f.z, (o.x - f.x) / d, (o.z - f.z) / d, d) >= d;

/** One begins, all round `f`, and goes on by itself whatever becomes of who made it. */
export function sendRing(f) {
  f.ring = f.r; // how far it has got from (ringX, ringZ), or 0
  f.ringX = f.x;
  f.ringZ = f.z;
  f.reached = false; // it has been past you
}
/** One tick of it. `meets(W, f, s, n)`: it has come to the wire `s`, at `n`. */
export function ringOn(W, f, speed, reach, meets) {
  if (!f.ring) return;
  const was = f.ring,
    p = W.player;
  f.ring += speed * W.rules.shot * DT;
  for (const s of W.strings) {
    if (!isTaut(s)) continue;
    const n = nearestOnString(f.ringX, f.ringZ, s);
    if (n.d > was && n.d <= f.ring) meets(W, f, s, n);
  }
  if (!f.reached && hyp(p.x - f.ringX, p.z - f.ringZ) <= f.ring) {
    f.reached = true;
    if (p.mode !== 'dash' && reaches(W, f)) hurtPlayer(W, f.ringX, f.ringZ);
  }
  if (f.ring >= reach) f.ring = 0;
}
/** Does it get to you? A wire behind you is no help, but one you have hold of lies right against you, and counts from either side. */
function reaches(W, f) {
  const p = W.player,
    dx = p.x - f.ringX,
    dz = p.z - f.ringZ,
    d = hyp(dx, dz) || 1,
    held = holdsOn(W) ? 0.4 : 0;
  return soundRun(W.strings, f.ringX, f.ringZ, dx / d, dz / d, d + held) >= d + held;
}
