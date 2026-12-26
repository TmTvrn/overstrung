// The Amp, and the end of the tour: a little valve combo that has got up on its own feet. It feeds on what has won every night until now.
// A string left standing near it begins to howl, sooner the more there are, and one that howls to the end goes off like a gun on both sides.
//   one    It howls. Touch a string and it is quiet again. Then the Amp plugs its own lead into one: draw that one and let go, or dash
//          through it, and it all goes back up the lead. Its back falls open. Shut it in. Then it takes to jumping off its own stage,
//          at you: have a wire where it lands and its back falls open again.
//   two    Its valves have had enough and run for it. Hunt them down, and there is only an empty box, running. Shut it in.
//   three  All of it, louder, and whoever is left of the old crowd turns up to help. Shut it in. And once more, because it won't go home.
// Then it plays one last chord, on your strings, for everybody.
import { curtain, hurtPlayer, killEnemy } from '../../combat.js';
import { keepIn, sees, wayTo } from '../../../shared/arena.js';
import { clamp, hyp } from '../../../shared/math.js';
import { soundRun } from '../../../shared/shelter.js';
import { shoot } from '../../shots.js';
import { DT } from '../../tuning.js';
import { TELL, become, face, go, mayStrike, lands } from '../behaviour.js';
import { dropString, isTaut, nearestOnString, stringOf } from '../../strings/wire.js';
import { spawnEnemy } from '../spawn.js';

const WALK = 1.9;
const HOWL = { one: 0.05, more: 0.042, lead: 0.24, loud: 1.6, warn: 0.6 }; // of a whole howl, a second: for one string, for each other, for the one its lead is in, and in the last phase
const GUN = { gap: 2.5, speed: 7.4 }; // units between two shots along a string that goes off
const BLAST = { wind: 1.25, n: 7, gap: 0.25, speed: 8.8, again: 0.38 };
const LEAD = { wind: 1.1, for: 5 }; // plugging in, and how long it stays
const RING = { speed: 11.5, reach: 13, wind: 1.35 };
const DIVE = { squat: 1.15, for: 0.72, lead: 0.2, under: 2.2, ring: 7.5, dazed: 1.5 }; // off the stage: of a usual warning, seconds in the air, seconds ahead of you, how near hurts, how far its ring runs, and how long it lies there
const OPEN = 4.2; // seconds its back hangs open
const RATTLED = 3; // and if a trap only shook it open
const RATTLE = 3; // knocks a trap is worth
const KNOCKS = 12; // so much lead on a shut case shakes it open as well
const REST = [0.9, 1.5];
const FLEE = { speed: 4.9, for: 15 }; // the empty box
const VALVES = 4;
const LEAP = 1;
const ENDS = [-8, 8];
const GUESTS = ['thimble', 'bobbin', 'jack']; // whoever is still up
const GUEST = 8; // seconds between two of them
export const BOW = 5.4; // seconds of its last chord

export const amp = {
  r: 2,
  hp: 3,
  weight: 7,
  steady: true,
  trapOnly: true,
  flies: f => f.mode === 'vault' || f.mode === 'dive',
  alone: f => f.mode === 'aim' || f.mode === 'squat' || f.mode === 'dive' || f.mode === 'crash' || f.mode === 'bow',
  init(W, f) {
    f.keep = true; // it has its own way to go
    f.phase = W.encore ? 3 : 1;
    if (W.encore) f.hp = 1;
    f.dives = !!W.encore; // it has found out about jumping off the stage
    f.far = RING.reach; // how far this ring runs
    f.wind = 0; // 0..1
    f.open = 0; // 0..1, how far its back is down
    f.empty = false; // its valves are out
    f.lead = 0; // the string its lead is in, or on its way to
    f.reach = 0; // 0..1, how far the lead has got
    f.leadX = f.leadZ = 0; // where the plug is
    f.din = 0; // 0..1, the worst howl there is: for the eye and the ear
    f.leap = 0;
    f.fromX = f.toX = f.x;
    f.fromZ = f.toZ = f.z;
    f.ring = 0;
    f.ringX = f.ringZ = 0;
    f.reached = false;
    f.knocks = 0;
    f.beaten = false;
    f.again = W.encore; // it has had its encore
    f.played = 0; // chords of this riff
    f.turn = 1;
    f.last = ''; // what it did last
    f.guest = 5;
    f.beat = 0; // of the last chord
    f.wait = 1.6;
  },
  hit(W, f, dmg, dir, by) {
    f.stun = 0; // too much of it to be knocked over, and it has things to see through
    if (f.ghost || f.beaten || f.mode === 'bow') return 0;
    if (by === 'chord') {
      if (f.mode === 'open' || f.mode === 'flee') {
        f.beaten = true;
        return 1;
      }
      // Shut, a trap only rattles it. Rattle it enough, one way and another, and its lid flies up by itself.
      W.events.push({ type: 'ampthud', enemy: f.id, x: f.x, z: f.z });
      if (f.mode !== 'hollow' && (f.knocks += RATTLE) >= KNOCKS) spill(W, f, RATTLED);
      return 0;
    }
    f.vx += Math.cos(dir) * (f.mode === 'flee' || f.mode === 'open' ? 5 : 1.5);
    f.vz += Math.sin(dir) * (f.mode === 'flee' || f.mode === 'open' ? 5 : 1.5);
    W.events.push({ type: 'ampthud', enemy: f.id, x: f.x, z: f.z });
    if (f.mode === 'open' || f.mode === 'flee' || f.mode === 'hollow') return 0;
    f.knocks += by === 'blast' ? KNOCKS / 2 : dmg;
    if (f.knocks >= KNOCKS) spill(W, f, RATTLED);
    return 0;
  },
  step(W, f) {
    const p = W.player,
      at = Math.atan2(p.z - f.z, p.x - f.x);
    if (f.beaten) return beaten(W, f);
    f.open = clamp(f.open + (f.mode === 'open' || f.empty ? 5 : -4) * DT);
    if (f.mode !== 'bow' && !f.empty) feedback(W, f);
    else f.din = Math.max(0, f.din - DT);
    if (f.phase === 3 && f.mode !== 'bow') guests(W, f);
    MODES[f.mode](W, f, at);
  },
  after(W, f) {
    crashOn(W, f);
  },
};
const MODES = { walk, aim, reach, wired, crash, open, hollow, flee, vault, bow, squat, dive, dazed };

// ── the howl ────────────────────────────────────────────────
/** Every string of yours that stands and is not in your hands hears itself in the speaker. */
function feedback(W, f) {
  let up = 0;
  for (const s of W.strings) if (s.mode === 'set' && !s.old) up++;
  const calm = f.mode === 'open' ? 0 : f.phase === 3 ? HOWL.loud : 1;
  const rate = (HOWL.one + HOWL.more * Math.max(0, up - 1)) * calm;
  f.din = 0;
  for (const s of W.strings) {
    if (s.mode !== 'set' || s.old) {
      s.howl = 0;
      continue;
    }
    const wired = f.mode === 'wired' && f.lead === s.id;
    s.howl += (rate + (wired ? HOWL.lead : 0)) * DT * (1 / W.rules.tell);
    if (s.howl > f.din) f.din = s.howl;
    if (s.howl > HOWL.warn * 0.5) s.amp = Math.max(s.amp, 0.75 * s.howl * s.howl);
    if (s.howl >= 1) goOff(W, s);
  }
}
/** Too long. It goes off along the whole of its length, on both sides, and is gone. */
function goOff(W, s) {
  const ex = (s.b[0] - s.a[0]) / s.L,
    ez = (s.b[1] - s.a[1]) / s.L,
    n = Math.max(2, Math.min(6, Math.round(s.L / GUN.gap))),
    x = (s.a[0] + s.b[0]) / 2,
    z = (s.a[1] + s.b[1]) / 2;
  dropString(W, s, x, z);
  for (let i = 0; i < n; i++) {
    const along = ((i + 0.5) / n) * s.L,
      side = i % 2 ? 1 : -1;
    shoot(
      W,
      s.a[0] + ex * along - ez * side * 0.5,
      s.a[1] + ez * along + ex * side * 0.5,
      Math.atan2(ex * side, -ez * side),
      GUN.speed * W.rules.shot,
      {},
    );
  }
  W.events.push({ type: 'amphowl', x, z, dir: Math.atan2(ez, ex), long: s.L });
}

// ── what it does ────────────────────────────────────────────
function walk(W, f, at) {
  const p = W.player,
    d = hyp(p.x - f.x, p.z - f.z),
    seen = sees(f.x, f.z, p.x, p.z);
  f.wind = 0;
  face(f, at, 2.6);
  const way = seen ? at + f.turn * (d > 9 ? 0.3 : d < 5.5 ? 2.6 : 1.5) : wayTo(f.x, f.z, p.x, p.z);
  go(f, way, WALK * (0.65 + 0.35 * Math.sin(f.modeT * 7)), 0.08);
  f.wait -= DT;
  if (f.wait > 0 || !mayStrike(W, 1.5)) return;
  const s = f.last !== 'reach' && choose(W, f);
  if (s) {
    f.last = 'reach';
    f.lead = s.id;
    f.reach = 0;
    become(f, 'reach');
    W.events.push({ type: 'ampreach', enemy: f.id, string: s.id, x: f.x, z: f.z });
  } else if (f.dives && f.last !== 'dive' && (f.phase === 1 || f.last === 'crash')) {
    f.last = 'dive';
    become(f, 'squat');
  } else if (f.phase === 3 && f.last !== 'crash') {
    f.last = 'crash';
    become(f, 'crash');
  } else {
    f.last = 'aim';
    become(f, 'aim');
  }
}
/** The one that has stood the longest: it has the most to say. */
function choose(W, f) {
  let best = null;
  for (const s of W.strings)
    if (
      s.mode === 'set' &&
      !s.old &&
      s.age > 0.8 &&
      nearestOnString(f.x, f.z, s).d < 12 &&
      (!best || s.howl > best.howl)
    )
      best = s;
  return best;
}
function rest(W, f, k = 1) {
  f.lead = 0;
  f.reach = f.wind = 0;
  f.turn *= -1;
  f.wait = W.rand(REST[0], REST[1]) * W.rules.rest * k * (f.phase === 3 ? 0.75 : 1);
  become(f, 'walk');
}

/** Two chords, and three at the last. Each fills the gaps in the one before it. */
function aim(W, f, at) {
  const wind = TELL * BLAST.wind * W.rules.tell;
  go(f, 0, 0, 0.2);
  f.wind = Math.min(1, f.modeT / wind);
  if (f.modeT < wind - 0.25) face(f, at, 4);
  if (f.modeT < wind) return void (f.played = 0);
  const again = BLAST.again * W.rules.tell,
    riff = f.phase === 3 ? 3 : 2;
  if (f.played < riff && f.modeT >= wind + f.played * again) strum(W, f, BLAST.n - (f.played++ % 2));
  if (f.modeT > wind + (riff - 1) * again + 0.4) rest(W, f);
}
function strum(W, f, n) {
  const v = BLAST.speed * W.rules.shot;
  for (let i = 0; i < n; i++) {
    const a = f.face + (i - (n - 1) / 2) * BLAST.gap;
    shoot(W, f.x + Math.cos(a) * f.r, f.z + Math.sin(a) * f.r, a, v, { from: f.id });
  }
  W.events.push({ type: 'ampstrum', enemy: f.id, x: f.x, z: f.z, dir: f.face });
}

const setDown = s => !!s && (s.mode === 'set' || s.mode === 'hold');
/** Its lead goes looking for a string of yours... */
function reach(W, f) {
  const s = stringOf(W, f.lead);
  if (!setDown(s)) return rest(W, f, 0.6);
  const n = nearestOnString(f.x, f.z, s),
    wind = TELL * LEAD.wind * W.rules.tell;
  go(f, 0, 0, 0.2);
  face(f, Math.atan2(n.z - f.z, n.x - f.x), 5);
  f.reach = Math.min(1, f.modeT / wind);
  f.leadX = f.x + (n.x - f.x) * f.reach;
  f.leadZ = f.z + (n.z - f.z) * f.reach;
  if (f.modeT < wind) return;
  become(f, 'wired');
  W.events.push({ type: 'ampwired', enemy: f.id, string: s.id, x: f.leadX, z: f.leadZ });
}
/** ...and now what that string says goes into it, and what it says goes into the string. Say something loud. */
function wired(W, f) {
  const s = stringOf(W, f.lead),
    p = W.player;
  go(f, 0, 0, 0.2);
  if (!s || s.mode === 'gone') return rest(W, f);
  f.reach = 1;
  const n = nearestOnString(f.leadX, f.leadZ, s);
  f.leadX = n.x;
  f.leadZ = n.z;
  face(f, Math.atan2(n.z - f.z, n.x - f.x), 3);
  let loud = false;
  for (const e of W.events)
    if (
      e.string === s.id &&
      ((e.type === 'loose' && e.power > 0.35) || (e.type === 'pluck' && e.amp >= 0.6 && p.mode === 'dash'))
    )
      loud = true;
  if (loud) {
    lands(W, 0.1);
    W.events.push({ type: 'ampjolt', enemy: f.id, string: s.id, x: f.leadX, z: f.leadZ, toX: f.x, toZ: f.z });
    return spill(W, f, OPEN);
  }
  if (f.modeT > LEAD.for) rest(W, f);
}

/** The spring tank: it kicks itself, and a ring of sound runs out. Any wire stops it. */
function crash(W, f, at) {
  const wind = TELL * RING.wind * W.rules.tell;
  go(f, 0, 0, 0.2);
  face(f, at, 3);
  f.wind = Math.min(1, f.modeT / wind);
  if (f.modeT < wind) return;
  sendRing(W, f);
  rest(W, f);
}
function sendRing(W, f, far = RING.reach) {
  f.far = far;
  f.ring = f.r;
  f.ringX = f.x;
  f.ringZ = f.z;
  f.reached = false;
  W.events.push({ type: 'crash', enemy: f.id, x: f.x, z: f.z });
}
function crashOn(W, f) {
  if (!f.ring) return;
  const was = f.ring,
    p = W.player;
  f.ring += RING.speed * W.rules.shot * DT;
  for (const s of W.strings) {
    if (!isTaut(s)) continue;
    const n = nearestOnString(f.ringX, f.ringZ, s);
    if (n.d <= was || n.d > f.ring) continue;
    s.amp = Math.max(s.amp, 0.6);
    W.events.push({ type: 'pluck', string: s.id, x: n.x, z: n.z, amp: 0.5 });
  }
  const d = hyp(p.x - f.ringX, p.z - f.ringZ) || 1;
  if (!f.reached && d <= f.ring) {
    f.reached = true;
    const held = p.mode === 'hold' && isTaut(stringOf(W, p.string)) ? 0.4 : 0,
      ux = (p.x - f.ringX) / d,
      uz = (p.z - f.ringZ) / d;
    if (p.mode !== 'dash' && soundRun(W.strings, f.ringX, f.ringZ, ux, uz, d + held) >= d + held)
      hurtPlayer(W, f.ringX, f.ringZ);
  }
  if (f.ring >= f.far) f.ring = 0;
}

/** It has seen this done. Down on its feet, and up, and off the edge of the stage: at you. */
function squat(W, f, at) {
  const wind = TELL * DIVE.squat * W.rules.tell,
    p = W.player;
  go(f, 0, 0, 0.25);
  face(f, at, 5);
  f.wind = Math.min(1, f.modeT / wind);
  if (f.modeT < wind) return;
  const spot = { x: p.x + p.vx * DIVE.lead, z: p.z + p.vz * DIVE.lead, r: f.r + 0.2 };
  keepIn(spot);
  f.fromX = f.x;
  f.fromZ = f.z;
  f.toX = spot.x;
  f.toZ = spot.z;
  f.wind = 0;
  f.vx = f.vz = 0;
  f.ghost = true;
  become(f, 'dive');
  W.events.push({ type: 'ampdive', enemy: f.id, x: f.x, z: f.z, toX: f.toX, toZ: f.toZ });
}
/** Nobody catches it. On a wire of yours it lands on its back, and that is its lid open. */
function dive(W, f) {
  const p = W.player;
  f.leap = Math.min(1, f.modeT / (DIVE.for * W.rules.tell));
  f.x = f.fromX + (f.toX - f.fromX) * f.leap;
  f.z = f.fromZ + (f.toZ - f.fromZ) * f.leap;
  f.vx = f.vz = 0;
  if (f.leap < 1) return;
  f.leap = 0;
  f.ghost = false;
  W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 16, heavy: true });
  for (const s of W.strings) {
    if (!isTaut(s) || nearestOnString(f.x, f.z, s).d > f.r * 0.75) continue;
    s.amp = 1;
    lands(W, 0.1);
    return spill(W, f, OPEN);
  }
  if (p.mode !== 'dash' && hyp(p.x - f.x, p.z - f.z) < DIVE.under) hurtPlayer(W, f.x, f.z);
  sendRing(W, f, DIVE.ring);
  become(f, 'dazed');
}
function dazed(W, f) {
  go(f, 0, 0, 0.2);
  if (f.modeT >= DIVE.dazed * W.rules.rest) rest(W, f, 0.5);
}

/** Its back falls down, and there are its valves, glowing away with nothing in front of them. */
export function spill(W, f, long = OPEN) {
  f.lead = f.reach = f.wind = 0;
  f.knocks = 0;
  f.spilt = long;
  become(f, 'open');
  W.events.push({ type: 'ampopen', enemy: f.id, x: f.x, z: f.z });
}
function open(W, f) {
  go(f, 0, 0, 0.06);
  if (f.modeT < f.spilt * W.rules.tell) return;
  rest(W, f, 0.4);
}

// ── its valves ──────────────────────────────────────────────
const loose = W => {
  let n = 0;
  for (const o of W.enemies) if (o.kind === 'valve' && !o.dead) n++;
  // One in your hands isn't finished with yet.
  for (const q of W.shots) if (q.ammo === 'hot' && !q.dead) n++;
  return n;
};
function letOut(W, f, many) {
  for (let i = 0; i < many; i++) {
    const a = f.face + Math.PI + (i - (many - 1) / 2) * 0.9,
      kid = spawnEnemy(W, 'valve', f.x + Math.cos(a) * f.r, f.z + Math.sin(a) * f.r);
    Object.assign(kid, {
      enter: 0,
      ghost: false,
      heat: 0.3 + i * 0.2,
      face: a,
      vx: Math.cos(a) * 11,
      vz: Math.sin(a) * 11,
    });
    keepIn(kid);
  }
  W.events.push({ type: 'ampvalves', enemy: f.id, x: f.x, z: f.z });
}
/** Without them it can only kick its spring and hope. */
function hollow(W, f, at) {
  f.empty = true;
  if (!loose(W)) {
    f.wind = 0;
    become(f, 'flee');
    W.events.push({ type: 'ampflee', enemy: f.id, x: f.x, z: f.z });
    return;
  }
  f.wait -= DT;
  const wind = TELL * RING.wind * W.rules.tell;
  f.wind = clamp(1 - f.wait / wind);
  go(f, at + 1.5 * f.turn, f.wind ? 0 : WALK * 0.7, 0.1);
  face(f, at, 2.5);
  if (f.wait > 0) return;
  sendRing(W, f);
  f.wind = 0;
  f.turn *= -1;
  f.wait = wind + W.rand(2.4, 3.4) * W.rules.rest;
}
/** An empty box with somewhere else to be. */
function flee(W, f, at) {
  const { d, x, z } = away(W, f);
  const tired = 0.55 + 0.45 * Math.max(0, Math.sin(f.modeT * 1.3)); // it has to stop for breath
  go(f, Math.atan2(z, x), FLEE.speed * tired * (d > 9 ? 0.4 : 1), 0.1);
  if (hyp(f.vx, f.vz) > 0.8) face(f, Math.atan2(f.vz, f.vx), 5);
  else face(f, at, 4);
  if (f.modeT < FLEE.for * W.rules.rest) return;
  letOut(W, f, 2);
  f.wait = 3;
  become(f, 'hollow');
}
const AWAY = { d: 0.5, x: 0.5, z: 0.5 };
/** From you, and along a wall and not into it. */
function away(W, f) {
  const p = W.player;
  AWAY.d = hyp(f.x - p.x, f.z - p.z) || 1;
  AWAY.x = (f.x - p.x) / AWAY.d - (f.x / 13) * Math.abs(f.x / 13);
  AWAY.z = (f.z - p.z) / AWAY.d - (f.z / 7.4) * Math.abs(f.z / 7.4);
  return AWAY;
}

// ── from one phase to the next ──────────────────────────────
function beaten(W, f) {
  f.beaten = false;
  f.wind = f.lead = f.reach = f.ring = 0;
  if (f.phase === 3 && f.again) {
    become(f, 'bow');
    f.beat = 0;
    f.vx = f.vz = 0;
    for (const q of W.shots) if (!q.mine) q.dead = true;
    for (const o of W.enemies) if (o !== f && !o.dead) killEnemy(W, o, Math.PI / 2, 'end');
    W.events.push({ type: 'ampbow', enemy: f.id, x: f.x, z: f.z });
    return;
  }
  // Nobody leaves after the last number without being asked for one more.
  if (f.phase === 3) f.again = true;
  // The first time it only learns to jump off the stage.
  else if (f.phase === 1 && !f.dives) f.dives = true;
  else f.phase++;
  const spot = { x: ENDS[f.x < 0 ? 1 : 0], z: -1, r: f.r + 0.3 };
  keepIn(spot);
  f.fromX = f.x;
  f.fromZ = f.z;
  f.toX = spot.x;
  f.toZ = spot.z;
  f.vx = f.vz = 0;
  f.ghost = true;
  f.last = '';
  become(f, 'vault');
  W.events.push({ type: 'vault', enemy: f.id, x: f.x, z: f.z, hp: f.hp });
  W.events.push({ type: 'phase', enemy: f.id, n: f.phase + (f.again ? 1 : 0) });
}
function vault(W, f) {
  f.leap = Math.min(1, f.modeT / LEAP);
  f.x = f.fromX + (f.toX - f.fromX) * f.leap;
  f.z = f.fromZ + (f.toZ - f.fromZ) * f.leap;
  f.vx = f.vz = 0;
  if (f.leap < 1) return;
  f.leap = 0;
  f.ghost = false;
  W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 16, heavy: true });
  if (f.phase === 2) {
    f.empty = true;
    f.face = Math.atan2(W.player.z - f.z, W.player.x - f.x);
    letOut(W, f, VALVES);
    f.wait = 2.6;
    become(f, 'hollow');
  } else {
    f.empty = false;
    rest(W, f, 0.8);
  }
}

/** Somebody from an earlier night looks in, if there is room. */
function guests(W, f) {
  f.guest -= DT;
  if (f.guest > 0) return;
  f.guest = GUEST;
  if (W.enemies.length > 3) return;
  const p = W.player,
    spot = { x: p.x > 0 ? -7 : 7, z: W.rand(-3, 1), r: 2 };
  keepIn(spot);
  spawnEnemy(W, GUESTS[Math.floor(W.rand(0, GUESTS.length))], spot.x, spot.z);
}

/** The last chord of the tour. Your strings play it with him. */
const CHORD = [0.7, 1.15, 1.6, 2.05, 2.9];
function bow(W, f) {
  f.vx = f.vz = 0;
  face(f, Math.PI / 2, 4);
  f.open = Math.max(0, f.open - DT * 3);
  f.wind = clamp((f.modeT - 2.2) / 0.6);
  W.player.safe = Math.max(W.player.safe, 0.3);
  if (f.beat < CHORD.length && f.modeT >= CHORD[f.beat]) {
    f.beat++;
    let i = 0;
    for (const s of W.strings) {
      if (!isTaut(s) || (f.beat < CHORD.length && i++ !== f.beat % 3)) continue;
      s.amp = 1;
      const n = nearestOnString(f.x, f.z, s);
      W.events.push({ type: 'pluck', string: s.id, x: n.x, z: n.z, amp: 0.8 });
    }
    W.events.push({ type: 'ampnote', enemy: f.id, x: f.x, z: f.z, n: f.beat, last: f.beat === CHORD.length });
  }
  if (f.modeT < BOW) return;
  killEnemy(W, f, Math.PI / 2, 'end');
  curtain(W, f);
}
