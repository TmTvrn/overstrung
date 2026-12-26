// What more than one creature does.
import { clamp, lerp, turn } from '../../shared/math.js';
import { nearestOnSegment } from '../geometry.js';
import { kick } from '../road/fittings.js';
import { DT } from '../tuning.js';
import { ENEMIES } from './registry.js';
import { stringOf } from '../strings/wire.js';

/** Seconds a creature shows what it is about to do. The same every time, or it isn't a warning. */
export const TELL = 0.7;

export function face(f, a, rate) {
  f.face += clamp(turn(f.face, a), -rate * DT, rate * DT);
}
/** Lean the velocity toward a heading and a speed. */
export function go(f, a, v, k = 0.1) {
  f.vx = lerp(f.vx, Math.cos(a) * v, k);
  f.vz = lerp(f.vz, Math.sin(a) * v, k);
}
export function become(f, mode) {
  f.mode = mode;
  f.modeT = 0;
}

/** Everything stands still for a moment, because that landed. Seconds. */
export function lands(W, s) {
  W.hitstop = Math.max(W.hitstop, s);
}

export function kindOf(W, kind) {
  for (const f of W.enemies) if (f.kind === kind) return f;
  return null;
}

/** Threats take turns: two may overlap, but never begin together. And nothing starts on you while the rod is on its way. */
export function mayStrike(W, gap = 0.7) {
  if (W.t < W.strikeAt) return false;
  for (const f of W.enemies) if (ENEMIES[f.kind].alone?.(f)) return false;
  const boss = kindOf(W, 'metronome');
  if (boss && boss.mode !== 'open' && !(boss.mode === 'sweep' && boss.resting && boss.rest < 0.2)) return false;
  W.strikeAt = W.t + gap;
  return true;
}

/** Which way out of the wire: from its nearest point to a body `way` = 1 on its own side, -1 through to the other. Scratch. */
const OUT = { x: 0.5, z: 0.5 };
export function outOf(f, n, s, way = 1) {
  if (n.d > 1e-3) {
    OUT.x = ((f.x - n.x) / n.d) * way;
    OUT.z = ((f.z - n.z) / n.d) * way;
  } else {
    // dead on the line: square to it, whichever side that is
    OUT.x = (-(s.b[1] - s.a[1]) / s.L) * way;
    OUT.z = ((s.b[0] - s.a[0]) / s.L) * way;
  }
  return OUT;
}

const LEAN = 0.7; // how close to a string a body's middle gets, as a share of its size
const ROPE = 0.5; // how much of its speed a string gives back to a body flung at it
/** A standing string stops a body, and bows a little where it leans. Flung at one, it comes back off it like a wrestler off the ropes. */
export function blocked(W, f) {
  const gap = f.r * LEAN;
  f.leans = 0;
  for (const s of W.strings) {
    if (s.mode !== 'set') continue;
    const n = nearestOnSegment(f.x, f.z, s.a, s.b);
    if (n.d >= gap) continue;
    const out = outOf(f, n, s);
    f.x += out.x * (gap - n.d);
    f.z += out.z * (gap - n.d);
    s.at = n.t;
    f.leans = s.id;
    const into = -(f.vx * out.x + f.vz * out.z);
    if (into <= 0) continue;
    kick(W, f, s, out.x, out.z);
    const hard = into > 4;
    s.amp = Math.max(s.amp, hard ? 0.4 : 0.08);
    const back = into * (hard ? 1 + ROPE : 1);
    f.vx += out.x * back;
    f.vz += out.z * back;
    if (hard) W.events.push({ type: 'pluck', string: s.id, x: n.x, z: n.z, amp: s.amp });
  }
}

const SLIP = 8; // units a second
/** Caught in the thin end between a wire and a wall, with each pushing it at the other: it is squeezed along to where there is room. */
export function squeezed(W, f, rim) {
  const s = f.leans && rim && stringOf(W, f.leans);
  if (!s || nearestOnSegment(f.x, f.z, s.a, s.b).d >= f.r * 0.6) return;
  const tx = (s.b[0] - s.a[0]) / s.L;
  const tz = (s.b[1] - s.a[1]) / s.L;
  const way = tx * rim.nx + tz * rim.nz < 0 ? -SLIP : SLIP;
  f.x += tx * way * DT;
  f.z += tz * way * DT;
}
