// You: feet, hands, and the dash.
import { hitEnemy } from './combat.js';
import { keepIn } from '../shared/arena.js';
import { hyp, lerp } from '../shared/math.js';
import { nearestOnSegment, sideOf } from './geometry.js';
import { ringSpaces } from './strings/chords.js';
import { drawString, fireString, releaseString } from './strings/weapon.js';
import { DT, TUNE } from './tuning.js';
import { nearestOnString, stringOf } from './strings/wire.js';

const STRIDE = 1.1; // floor covered between two footfalls
const STRETCH = 1.2; // how much further than your reach a string you have just left can be taken from

/** Presses are noticed even while the world is stopped for a blow; they are answered as soon as your hands are free. */
export function bufferInput(W, I) {
  const p = W.player;
  if (I.dash) p.wantDash = TUNE.early;
  if (I.fire && !W.held && p.mode !== 'fire') p.wantFire = TUNE.early;
  W.held = I.fire;
}

export const createPlayer = hp => ({
  x: 0,
  z: 3,
  vx: 0,
  vz: 0,
  aim: -Math.PI / 2,
  r: TUNE.r,
  hp,
  maxHp: hp,
  safe: 1, // seconds of mercy left
  mode: 'free',
  string: 0,
  draw: 0,
  dash: 0, // seconds of it left
  cool: 0, // seconds until the next
  dx: 0,
  dz: 0,
  dashSpeed: 0,
  arrow: false,
  struck: [], // enemies this arrow has already gone through
  stagger: 0, // seconds before your hands work again after a string is cut in them
  stride: 0,
  // what makes the hands feel quick
  wantFire: 0, // seconds left to answer a press that came too early
  wantDash: 0,
  by: 0, // the string you were last within reach of,
  byT: 0, // and for how much longer you can still take it
});

export function stepPlayer(W, I) {
  const p = W.player;
  p.safe = Math.max(0, p.safe - DT);
  p.cool = Math.max(0, p.cool - DT);
  p.stagger = Math.max(0, p.stagger - DT);
  if (p.mode !== 'fire' && p.mode !== 'dash') p.aim = I.aim;
  if (p.mode === 'hold' && stringOf(W, p.string)?.mode !== 'hold') {
    p.mode = 'free';
    p.string = 0;
    p.draw = 0;
  }
  const push = hyp(I.mx, I.mz);
  const mx = push > 1 ? I.mx / push : I.mx;
  const mz = push > 1 ? I.mz / push : I.mz;

  remember(W);
  if (p.wantDash > 0 && p.cool <= 0) dash(W, mx, mz);
  else if (p.wantFire > 0 && p.mode === 'free' && p.stagger <= 0) takeOrFire(W);
  p.wantDash = Math.max(0, p.wantDash - DT);
  if (!I.fire || p.mode === 'hold') p.wantFire = Math.max(0, p.wantFire - DT); // a press still held is still meant

  const s = stringOf(W, p.string);
  if (p.mode === 'dash') rush(W);
  else walk(p, mx, mz, s);
  const ox = p.x;
  const oz = p.z;
  p.x += p.vx * DT;
  p.z += p.vz * DT;
  keepIn(p);
  if (p.mode === 'hold') drawString(W, s);
  brush(W, ox, oz);
  footfall(W);
}

/** Where you are pushing, else where you are looking; but off a drawn string you are the arrow, and go where it points.
    Nothing you are in the middle of holds you back: a string still in flight goes on and lands without you. */
function dash(W, mx, mz) {
  const p = W.player;
  const s = p.mode === 'hold' ? stringOf(W, p.string) : null;
  const arrow = !!s && s.pull > 0.25;
  let dx = mx;
  let dz = mz;
  p.wantDash = 0;
  p.stagger = 0;
  p.dashSpeed = TUNE.dashSpeed;
  if (arrow) {
    dx = s.dir[0];
    dz = s.dir[1];
    p.dashSpeed = lerp(TUNE.arrowSpeed[0], TUNE.arrowSpeed[1], s.pull);
  } else if (hyp(dx, dz) < 0.1) {
    dx = Math.cos(p.aim);
    dz = Math.sin(p.aim);
  }
  if (s) releaseString(W, s);
  const L = hyp(dx, dz) || 1;
  p.mode = 'dash';
  p.string = 0;
  p.draw = 0;
  p.dash = arrow ? TUNE.arrow : TUNE.dash;
  p.cool = TUNE.dashCool;
  p.dx = dx / L;
  p.dz = dz / L;
  p.arrow = arrow;
  p.struck.length = 0;
  W.events.push({ type: 'dash', x: p.x, z: p.z, dir: Math.atan2(dz, dx), arrow });
}

/** The nearest string standing within reach. */
function inReach(W) {
  const p = W.player;
  let best = null;
  let reach = TUNE.grab;
  for (const s of W.strings) {
    if (s.mode !== 'set' || s.old) continue;
    const { d } = nearestOnString(p.x, p.z, s);
    if (d >= reach) continue;
    reach = d;
    best = s;
  }
  return best;
}
/** Which string is to hand, so that a press a moment after you have left it still means it. */
function remember(W) {
  const p = W.player;
  p.byT = Math.max(0, p.byT - DT);
  const s = inReach(W);
  if (!s) return;
  p.by = s.id;
  p.byT = TUNE.late;
}
/** Just out of reach, you meant the old string only if a new one would lie along it. Across it, you are closing off a corner. */
function meant(p, s) {
  const { d } = nearestOnString(p.x, p.z, s);
  if (d <= TUNE.grab) return true;
  const along = ((s.b[1] - s.a[1]) * Math.cos(p.aim) - (s.b[0] - s.a[0]) * Math.sin(p.aim)) / s.L;
  return d <= TUNE.grab + STRETCH && Math.abs(along) > 0.85;
}
/** Hands: the string you are at, or have only just left, or else a new one. */
function takeOrFire(W) {
  const p = W.player;
  p.wantFire = 0;
  const s = p.byT > 0 ? stringOf(W, p.by) : null;
  if (s?.mode !== 'set' || !meant(p, s)) return fireString(W);
  s.mode = p.mode = 'hold';
  p.string = s.id;
  W.events.push({ type: 'pluck', string: s.id, x: p.x, z: p.z, amp: 0.12 });
}

function rush(W) {
  const p = W.player;
  p.dash -= DT;
  p.vx = p.dx * p.dashSpeed;
  p.vz = p.dz * p.dashSpeed;
  p.safe = Math.max(p.safe, 0.12);
  if (p.arrow)
    for (const f of W.enemies) {
      if (f.ghost || p.struck.includes(f.id) || hyp(f.x - p.x, f.z - p.z) >= f.r + 0.9) continue;
      p.struck.push(f.id);
      hitEnemy(W, f, 3, Math.atan2(p.dz, p.dx), 'arrow');
    }
  if (p.dash <= 0) {
    p.mode = 'free';
    p.vx *= 0.3;
    p.vz *= 0.3;
  }
}
function walk(p, mx, mz, s) {
  let speed = TUNE.speed;
  if (p.mode === 'fire' || p.stagger > 0) speed = 0;
  if (p.mode === 'hold') speed *= lerp(0.86, 0.34, s.pull ** 1.6);
  const grip = Math.min(1, (TUNE.accel * DT) / TUNE.speed);
  p.vx += (mx * speed - p.vx) * grip * 1.6;
  p.vz += (mz * speed - p.vz) * grip * 1.6;
}

/** Walking or dashing through a standing string sounds it. */
function brush(W, ox, oz) {
  const p = W.player;
  const hard = p.mode === 'dash';
  const amp = hard ? 0.6 : 0.16;
  for (const s of W.strings) {
    if (s.mode !== 'set' || s.id === p.string) continue;
    const n = nearestOnSegment(p.x, p.z, s.a, s.b);
    if (n.side === sideOf(ox, oz, s.a, s.b)) continue;
    s.amp = Math.max(s.amp, amp);
    s.at = n.t;
    W.events.push({ type: 'pluck', string: s.id, x: n.x, z: n.z, amp });
    if (hard) ringSpaces(W, s);
  }
}

function footfall(W) {
  const p = W.player;
  const v = hyp(p.vx, p.vz);
  if (p.mode === 'dash' || v <= 1) return;
  p.stride += v * DT;
  if (p.stride <= STRIDE) return;
  p.stride = 0;
  W.events.push({ type: 'step', x: p.x, z: p.z });
}
