// Lead, gears, lightning bolts and marbles. Theirs until a string turns it round, and then yours.
import { AMMO } from './ammo.js';
import { hitEnemy, hurtPlayer } from './combat.js';
import { PULL, nearestTo } from './road/fittings.js';
import { comesBack } from './places/pedals.js';
import { keepIn } from '../shared/arena.js';
import { clamp, hyp, turn } from '../shared/math.js';
import { segmentCrossing, nearestOnSegment, createSpot } from './geometry.js';
import { shotTrick } from './tricks.js';
import { lands } from './enemies/behaviour.js';
import { ENEMIES } from './enemies/registry.js';
import { DT, SHOT_PLUCK, TUNE } from './tuning.js';
import { stringEnd, stringSegments, nearestOnString, stringOf } from './strings/wire.js';

const LIFE = 6; // seconds before a shot that has hit nothing gives up
const HARD = 22; // thrown faster than this, it does double
const SKIP = 7; // range for a thrown gear to pick another target
const BURST = 3.4; // a bolt arcs to bodies within this radius
const WIRE = 0.16; // half as thick as a string is to a shot
const THROUGH = 0.85; // what a thrown marble keeps of its speed after knocking something flying,
const OFF = 0.6; // and after meeting the Metronome
const SPENT = { speed: 0.3, drag: 3, spread: 0.5, life: 0.5 }; // lead that has done its work skitters off and is gone

export function shoot(W, x, z, dir, speed, o) {
  const q = {
    id: W.id++,
    x,
    z,
    vx: Math.cos(dir) * speed,
    vz: Math.sin(dir) * speed,
    r: 0.27,
    mine: false,
    held: 0,
    heavy: false,
    pin: false, // out of a pincushion: lead to the rules, steel to the eye
    fierce: false, // parried: it does double whatever its speed
    age: 0,
    bounced: 0,
    banked: false, // and off a wall since you threw it
    lies: false, // on the floor, for anybody to pick up: it hurts nobody
    volley: null, // what it was thrown with: { hits }
    struck: null, // enemies already struck by a piercing or skipping shot
    past: false, // it went by you while nothing could touch you, and so it always will have
    chip: false, // a small piece: however hard it is thrown it does no more than one
    spent: 0, // seconds since it hit something: harmless, and on its way out
    dead: false,
    ...o,
  };
  W.shots.push(q);
  return q;
}

// The path of one shot through one tick. Everything is met along it, never only at the end of it, so nothing is too fast to hit.
const FROM = [0.5, 0.5];
const TO = [0.5, 0.5];

export function stepShots(W) {
  const hand = W.player.mode === 'hold' ? stringOf(W, W.player.string) : null;
  const crawl = W.fittings.snail && hand?.drawn ? CRAWL : 1;
  for (const q of W.shots) {
    q.age += DT;
    if (q.held) settle(W, q);
    else if (q.lies) (AMMO[q.ammo].lie || lie)(W, q);
    else if (q.spent) skitter(q);
    else if (W.playing.fermata && !q.mine) continue;
    else {
      if (hand && W.fittings.lodestone && !q.mine) bendTo(q, hand);
      fly(W, q, q.mine ? 1 : crawl);
    }
  }
}
const CRAWL = 0.4; // what a snail leaves of the speed of what they throw
/** A lodestone in the crook. It turns them; it never hurries them. */
function bendTo(q, s) {
  const dx = s.bend[0] - q.x;
  const dz = s.bend[1] - q.z;
  if (q.heavy || q.lies || hyp(dx, dz) > PULL.reach) return;
  const speed = hyp(q.vx, q.vz);
  const at = Math.atan2(q.vz, q.vx);
  const to = at + clamp(turn(at, Math.atan2(dz, dx)), -PULL.turn * DT, PULL.turn * DT);
  q.vx = Math.cos(to) * speed;
  q.vz = Math.sin(to) * speed;
}
function fly(W, q, k) {
  FROM[0] = q.x;
  FROM[1] = q.z;
  TO[0] = q.x += q.vx * DT * k;
  TO[1] = q.z += q.vz * DT * k;
  if (q.mine) {
    if (meetEnemy(W, q)) return;
    passWire(W, q);
  } else if (meetWire(W, q) ? q.held : meetYou(W, q)) return;
  meetRim(W, q);
  if (q.age > LIFE) q.dead = true;
}
function skitter(q) {
  q.spent += DT;
  const slow = Math.exp(-SPENT.drag * DT);
  q.vx *= slow;
  q.vz *= slow;
  q.x += q.vx * DT;
  q.z += q.vz * DT;
  keepIn(q);
  if (q.spent > SPENT.life) q.dead = true;
}

const LEFT = { drag: 3.2, life: 24, reach: 0.35 }; // what is left lying slides to a stop, and is there for a while
/** Somebody's shell, or half of one. Draw a wire across it and it is in your sling. */
export function lie(W, q) {
  const slow = Math.exp(-LEFT.drag * DT);
  q.vx *= slow;
  q.vz *= slow;
  q.x += q.vx * DT;
  q.z += q.vz * DT;
  keepIn(q);
  if (q.age > LEFT.life && !q.stay) q.dead = true;
  const s = stringOf(W, W.player.string);
  if (!s || s.mode !== 'hold' || s.loads >= TUNE.hold || q.age < 0.25) return;
  const n = nearestOnString(q.x, q.z, s);
  if (n.d >= q.r + LEFT.reach) return;
  q.lies = false;
  q.held = s.id;
  s.loads++;
  s.amp = Math.max(s.amp, 0.22);
  W.events.push({ type: 'catch', string: s.id, x: q.x, z: q.z, count: s.loads, ammo: q.ammo });
}

/** Caught: it slides down the wire into the crook and sits there, two abreast. */
function settle(W, q) {
  const s = stringOf(W, q.held);
  if (!s || s.mode !== 'hold') {
    q.dead = true;
    return;
  }
  AMMO[q.ammo]?.held?.(W, q);
  let seat = 0;
  for (const o of W.shots) {
    if (o === q) break;
    if (o.held === s.id) seat++;
  }
  const row = (seat >> 1) * 0.48 + 0.14;
  const across = (seat % 2 ? 1 : -1) * 0.27;
  q.x += (s.bend[0] + s.dir[0] * row - s.dir[1] * across - q.x) * 0.24;
  q.z += (s.bend[1] + s.dir[1] * row + s.dir[0] * across - q.z) * 0.24;
}

const AT = createSpot();
/** The first wire in the way of an enemy shot catches it, or bats it back. */
function meetWire(W, q) {
  let first = null;
  let leg = 0;
  let soonest = Infinity;
  for (const s of W.strings) {
    if (s.mode === 'gone') continue;
    for (let i = 0; i < stringSegments(s); i++) {
      const a = stringEnd(s, i);
      const b = stringEnd(s, i + 1);
      const at = segmentCrossing(FROM, TO, a, b);
      const n = at ? nearestOnSegment(at[0], at[1], a, b) : nearestOnSegment(q.x, q.z, a, b);
      if (!at && n.d >= q.r + WIRE) continue;
      const when = at ? hyp(n.x - FROM[0], n.z - FROM[1]) : hyp(TO[0] - FROM[0], TO[1] - FROM[1]);
      if (when >= soonest) continue;
      soonest = when;
      first = s;
      leg = i;
      Object.assign(AT, n);
    }
  }
  if (!first) return false;
  if (first.mode === 'hold' && first.loads < TUNE.hold) {
    q.held = first.id;
    first.loads++;
    first.amp = Math.max(first.amp, 0.22);
    W.events.push({ type: 'catch', string: first.id, x: AT.x, z: AT.z, count: first.loads, ammo: q.ammo });
  } else bat(W, q, first, stringEnd(first, leg), stringEnd(first, leg + 1), AT);
  return true;
}
function bat(W, q, s, a, b, n) {
  const ex = b[0] - a[0];
  const ez = b[1] - a[1];
  const L = hyp(ex, ez);
  const nx = -ez / L;
  const nz = ex / L;
  const d = q.vx * nx + q.vz * nz;
  const speed = hyp(q.vx, q.vz) * TUNE.bat;
  const parry = s.mode === 'fly' || s.age < TUNE.fresh || s.buzz > 0;
  const { x, z } = n;
  q.vx = (q.vx - 2 * d * nx) * TUNE.bat;
  q.vz = (q.vz - 2 * d * nz) * TUNE.bat;
  q.x = x - nx * Math.sign(d) * 0.4;
  q.z = z - nz * Math.sign(d) * 0.4;
  q.mine = true;
  q.age = 0;
  s.amp = Math.max(s.amp, 0.5);
  s.at = n.t;
  if (parry) {
    q.vx *= TUNE.parry;
    q.vz *= TUNE.parry;
    q.fierce = true;
    if (W.fittings.pigeon) sendHome(W, q);
    W.hitstop = Math.max(W.hitstop, 0.03);
  } else if (!s.old) s.wear += TUNE.wear;
  W.events.push({ type: 'twang', string: s.id, x, z, speed, parry });
}

/** A pigeon knows where it is going. */
function sendHome(W, q) {
  const f = nearestTo(W, q.x, q.z);
  q.charged = true;
  if (!f) return;
  const speed = hyp(q.vx, q.vz);
  const d = hyp(f.x - q.x, f.z - q.z) || 1;
  q.vx = ((f.x - q.x) / d) * speed;
  q.vz = ((f.z - q.z) / d) * speed;
}

function meetYou(W, q) {
  const p = W.player;
  if (q.past || W.mode !== 'play' || nearestOnSegment(p.x, p.z, FROM, TO).d >= q.r + p.r * 0.75 || guarded(W, q))
    return false;
  if (p.safe > 0) {
    q.past = true;
    return false;
  }
  q.dead = true;
  return hurtPlayer(W, q.x, q.z);
}
/** A wire you are standing at meets the shot before you do, if the shot comes from the far side of it. */
function guarded(W, q) {
  const p = W.player;
  const toward = q.vx * Math.cos(p.aim) + q.vz * Math.sin(p.aim);
  for (const s of W.strings) {
    if (s.mode === 'gone') continue;
    for (let i = 0; i < stringSegments(s); i++) {
      const a = stringEnd(s, i);
      const b = stringEnd(s, i + 1);
      const you = nearestOnSegment(p.x, p.z, a, b);
      if (you.d > 1) continue;
      const { d, side } = you;
      const it = nearestOnSegment(q.x, q.z, a, b);
      if (it.d > 1.3 || (it.x - q.x) * q.vx + (it.z - q.z) * q.vz <= 0) continue;
      if (d < 0.2 ? toward < 0 : side !== it.side) return true;
    }
  }
  return false;
}

/** The first body in the way of your shot. Lead glances off it; a marble goes straight on through. */
function meetEnemy(W, q) {
  let first = null;
  let soonest = Infinity;
  for (const f of W.enemies) {
    if (f.ghost || f.dead || q.struck?.includes(f.id)) continue;
    const n = nearestOnSegment(f.x, f.z, FROM, TO);
    if (n.d >= q.r + f.r + 0.1 || n.t >= soonest) continue;
    soonest = n.t;
    first = f;
  }
  if (!first) return false;
  const hard = !q.chip && (q.fierce || hyp(q.vx, q.vz) > HARD);
  const dir = Math.atan2(q.vz, q.vx);
  const ammo = AMMO[q.ammo];
  const damage = (q.heavy ? 4 : ammo?.power || 1) * (hard ? 2 : 1) * (q.charged ? 2 : 1);
  strike(W, q, first, damage, dir);
  if (ammo?.land) {
    ammo.land(W, q, first);
    q.dead = true;
    return true;
  }
  if (q.ammo === 'bolt') discharge(W, q, first, dir);
  ammo?.hit?.(W, q, first, dir);
  if (q.ammo === 'gear' && !q.struck && !ENEMIES[first.kind].fixed && skip(W, q, first)) return true;
  if (q.heavy || q.charged || ammo?.rolls) plough(q, first);
  else if (q.ammo) q.dead = true;
  else if (ENEMIES[first.kind].soaks) {
    q.dead = true;
    first.stuck++;
    W.events.push({ type: 'stick', enemy: first.id, x: q.x, z: q.z, dir: Math.atan2(q.vz, q.vx) });
  } else glance(W, q, first);
  return true;
}
function strike(W, q, f, damage, dir) {
  if (hitEnemy(W, f, damage, dir, 'shot') && q.volley) {
    W.tally.best = Math.max(W.tally.best, ++q.volley.hits);
    lands(W, Math.min(0.09, 0.018 * q.volley.hits)); // a whole handful landing together is felt as one great blow
  }
  if (f.dead) shotTrick(W, q, f);
}

/** The teeth catch once and kick the wheel towards the nearest other body. It still has to get there. */
function skip(W, q, first) {
  let next = null;
  let distance = SKIP;
  for (const f of W.enemies) {
    if (f === first || f.dead || f.ghost) continue;
    const d = hyp(f.x - q.x, f.z - q.z);
    if (d >= distance) continue;
    distance = d;
    next = f;
  }
  if (!next) return false;
  const dir = Math.atan2(next.z - q.z, next.x - q.x);
  const speed = Math.max(20, hyp(q.vx, q.vz));
  q.struck = [first.id];
  q.vx = Math.cos(dir) * speed;
  q.vz = Math.sin(dir) * speed;
  W.events.push({ type: 'ricochet', x: q.x, z: q.z, dir });
  return true;
}

/** Even a piercing bolt can only shock each body once. A trap-only enemy still gets its usual shove. */
function discharge(W, q, first, dir) {
  const { x, z } = first;
  const arcs = [];
  for (const f of W.enemies) {
    if (f === first || f.dead || f.ghost || q.struck?.includes(f.id) || hyp(f.x - x, f.z - z) > BURST) continue;
    strike(W, q, f, q.charged ? 2 : 1, Math.atan2(f.z - z, f.x - x));
    arcs.push([f.x, f.z]);
    if (q.charged) (q.struck ||= []).push(f.id);
  }
  W.events.push({ type: 'discharge', x, z, dir, arcs });
}

/** Once each, and it costs it a little. But nothing goes through the Metronome. */
function plough(q, f) {
  (q.struck ||= []).push(f.id);
  let keep = THROUGH;
  if (ENEMIES[f.kind].fixed) {
    const n = nearestOnSegment(f.x, f.z, FROM, TO);
    const nx = (n.x - f.x) / (n.d || 1);
    const nz = (n.z - f.z) / (n.d || 1);
    const into = q.vx * nx + q.vz * nz;
    if (into >= 0) return;
    q.x = n.x;
    q.z = n.z;
    q.vx -= 2 * into * nx;
    q.vz -= 2 * into * nz;
    keep = OFF;
  }
  q.vx *= keep;
  q.vz *= keep;
}
function glance(W, q, f) {
  const n = nearestOnSegment(f.x, f.z, FROM, TO);
  const out = Math.atan2(n.z - f.z, n.x - f.x) + W.rand(-SPENT.spread, SPENT.spread);
  const speed = hyp(q.vx, q.vz) * SPENT.speed;
  q.x = n.x;
  q.z = n.z;
  q.vx = Math.cos(out) * speed;
  q.vz = Math.sin(out) * speed;
  q.spent = DT;
}
/** Your own shot goes through your own strings, and plucks them. */
function passWire(W, q) {
  if (q.age <= 0.05) return;
  for (const s of W.strings) {
    if (s.mode !== 'set' || !segmentCrossing(FROM, TO, s.a, s.b)) continue;
    const n = nearestOnString(q.x, q.z, s);
    s.amp = Math.max(s.amp, 0.3);
    s.at = n.t;
    W.events.push({ type: 'pluck', string: s.id, x: n.x, z: n.z, amp: SHOT_PLUCK });
  }
}
function meetRim(W, q) {
  const e = keepIn(q);
  if (!e) return;
  const d = q.vx * e.nx + q.vz * e.nz;
  W.events.push({ type: 'bump', x: q.x, z: q.z, speed: hyp(q.vx, q.vz), heavy: q.heavy });
  if (q.mine && AMMO[q.ammo]?.land) {
    AMMO[q.ammo].land(W, q, null);
    q.dead = true;
  } else if (!q.mine && AMMO[q.ammo]?.rim) AMMO[q.ammo].rim(W, q, e, d);
  else if (q.mine && q.bounced++ < (q.heavy ? 3 : AMMO[q.ammo]?.bounces || 1)) {
    q.banked = true;
    q.vx = (q.vx - 2 * d * e.nx) * 0.75;
    q.vz = (q.vz - 2 * d * e.nz) * 0.75;
  } else {
    // With the pedal down, nothing in here stops when it should.
    const keeps = comesBack(W, q);
    if (!keeps) return void (q.dead = true);
    q.vx = (q.vx - 2 * d * e.nx) * keeps;
    q.vz = (q.vz - 2 * d * e.nz) * keeps;
    q.age = Math.min(q.age, 2);
  }
}
