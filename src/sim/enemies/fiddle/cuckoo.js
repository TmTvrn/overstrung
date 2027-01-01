// The Cuckoo, and the end of the tour: the clock off the cabin wall, walking on its own two weights. Everybody in this game went missing at some
// hour or other, and this is who kept the time. It is wound with wire, like everything of yours, and it has four hours to strike.
//   one    Its hands. It points, and throws, and they come back to it. Catch one and send it home, and it sticks in the dial, and the clock stops,
//          and its doors fall open. Shut it in. When it strikes, there is a shot from every hour but the one its hand points at.
//   two    Its weights. It whirls one round it on the chain, further and further out. A wire standing in the way of the chain has the clock over.
//   three  Who lives in it. The bird comes out, and sits on your own wires, because nobody ever put up better ones, and calls the cold down.
//          Ring the wire that it is sitting on and it falls off. Shut the bird in: the clock is only a house.
//   four   All of it. And then midnight: twelve strokes, quicker and quicker, with the one safe hour going round, and after the last of them its
//          springs are out all over the floor. That is the last trap of the tour.
import { curtain, hurtPlayer, killEnemy, mend, lands } from '../../combat.js';
import { keepIn, sees, wayTo } from '../../../shared/arena.js';
import { TAU, clamp, hyp, turn } from '../../../shared/math.js';
import { AMMO } from '../../ammo.js';
import { nearestOnSegment, segmentCrossing } from '../../geometry.js';
import { shoot, spit } from '../../shoot.js';
import { DT } from '../../tuning.js';
import { dropString, isTaut, nearestOnString, stringEnd, stringSegments } from '../../strings/wire.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';
import { leapTo, leaping } from '../leap.js';
import { spawnEnemy } from '../spawn.js';

const WALK = 2;
const HANDS = { wind: 1.25, speed: 11.6, home: 9.5, bend: 3.4, r: 0.4, again: 0.55, wound: 2.4 }; // `home`: how hard it is pulled back, a second
const HOURS = 12;
const STRIKE = { wind: 1.3, speed: 7.4, gap: 0.7 }; // `gap`: radians either side of the hand where there is no shot
const SWING = { wind: 1.05, from: 2.4, to: 7.6, for: 3.3, speed: 3.7, r: 0.62 }; // the chain: from and to how far out, in seconds, radians a second
const OPEN = 4.4; // seconds its doors are open
const RATTLED = 3.2; // and if it was only shaken open
const KNOCKS = 12; // so many knocks do that
const RATTLE = 3; // what a trap is worth in knocks, with the doors shut
const REST = [1, 1.6];
const LEAP = 1;
const ENDS = [-7.5, 5.5];
const GUEST = 9; // seconds between two of its friends
const GUESTS = ['icicle', 'mitten', 'nutcracker', 'snowman'];
const TWELVE = { n: 12, first: 1, last: 0.6, speed: 6.8, hours: 15, short: 6 }; // midnight: seconds from stroke to stroke; and how many it has in it a second time
const SPENT = 7; // seconds with its springs out
const FAREWELL = 6.6; // seconds of its last hour

export const cuckoo = {
  r: 1.9,
  hp: 5,
  weight: 7,
  steady: true,
  trapOnly: true,
  cold: true,
  flies: f => f.mode === 'vault',
  alone: f => f.mode === 'swing' || f.mode === 'midnight' || f.mode === 'farewell',
  init(W, f) {
    f.keep = true; // it has its own way to go
    f.phase = W.encore ? 4 : 1;
    f.outs = 0; // times the bird has been let out
    f.back = 0;
    f.last4 = !!W.encore; // the next trap is the last
    if (W.encore) f.hp = 1;
    f.wind = 0; // 0..1
    f.arm = Math.PI / 2; // which way its hand points, on the floor
    f.open = 0; // 0..1, its doors
    f.long = OPEN;
    f.out = [0, 0]; // its two hands, while they are away: the shots they are
    f.due = [0, 0]; // seconds until it has wound out another
    f.stuck = 0; // seconds a hand is still in its face
    f.throws = 0;
    f.swung = 0; // the angle of the weight on its chain,
    f.paid = 0; // and how much chain is out
    f.bumped = 0;
    f.bird = 0; // its id, when it is out
    f.strokes = 0;
    f.nights = 0; // midnights so far
    f.knocks = 0;
    f.beaten = false;
    f.leap = 0;
    f.last = '';
    f.guest = 4;
    f.turn = 1;
    f.beat = 0;
    f.wait = 1.8;
  },
  hit(W, f, dmg, dir, by) {
    f.stun = 0;
    if (f.ghost || f.beaten || f.mode === 'farewell') return 0;
    const ready = f.mode === 'open' || f.mode === 'spent';
    if (by === 'chord') {
      if (ready) {
        f.beaten = true;
        return 1;
      }
      W.events.push({ type: 'cuckooknock', enemy: f.id, x: f.x, z: f.z });
      if (f.mode !== 'midnight' && f.mode !== 'house' && (f.knocks += RATTLE) >= KNOCKS) opened(W, f, RATTLED);
      return 0;
    }
    f.vx += Math.cos(dir) * (ready ? 4 : 1.2);
    f.vz += Math.sin(dir) * (ready ? 4 : 1.2);
    W.events.push({ type: 'cuckooknock', enemy: f.id, x: f.x, z: f.z });
    if (ready || f.mode === 'midnight' || f.mode === 'house') return 0;
    f.knocks += by === 'blast' ? KNOCKS / 2 : Math.min(3, dmg);
    if (f.knocks >= KNOCKS) opened(W, f, RATTLED);
    return 0;
  },
  /** Its oil goes stiff, and it is slow. That is all the ice there is in the world for a clock. */
  chill(W, f, long) {
    if (f.mode === 'midnight' || f.mode === 'house' || f.mode === 'farewell') return;
    f.knocks += 4;
    f.wait += long * 0.5;
    if (f.knocks >= KNOCKS) opened(W, f, RATTLED);
  },
  step(W, f) {
    f.stuck = Math.max(0, f.stuck - DT);
    const doors =
      f.mode === 'open' || f.mode === 'spent' || f.mode === 'house' || (f.mode === 'farewell' && f.beat > 3);
    f.open = clamp(f.open + (doors ? 5 : -4) * DT);
    if (f.beaten) return beaten(W, f);
    windOut(W, f);
    fetch(W, f);
    if (f.phase === 4 && f.mode !== 'midnight' && f.mode !== 'spent' && f.mode !== 'farewell') guests(W, f);
    MODES[f.mode](W, f, Math.atan2(W.player.z - f.z, W.player.x - f.x));
  },
};
const MODES = {
  walk,
  aim,
  strike,
  swing,
  hook,
  open,
  house,
  vault,
  midnight,
  spent,
  farewell,
  reel: f => rested(null, f),
};

// ── its own affairs ─────────────────────────────────────────
function walk(W, f, at) {
  const p = W.player,
    d = hyp(p.x - f.x, p.z - f.z),
    seen = sees(f.x, f.z, p.x, p.z),
    way = seen ? at + f.turn * (d > 8 ? 0.3 : d < 5 ? 2.5 : 1.5) : wayTo(f.x, f.z, p.x, p.z);
  f.wind = 0;
  face(f, at, 2.6);
  f.arm += turn(f.arm, at) * 0.05;
  // Left weight, right weight.
  go(f, way, WALK * (0.55 + 0.45 * Math.abs(Math.sin(f.modeT * 4))), 0.09);
  f.wait -= DT;
  if (f.wait > 0 || !mayStrike(W, 1.3)) return;
  const next = choose(f);
  f.last = next;
  f.throws = 0;
  f.arm = next === 'strike' ? safeHour(W, f) : at;
  become(f, next);
  W.events.push({ type: next === 'swing' ? 'cuckoochain' : 'cuckoopoint', enemy: f.id, x: f.x, z: f.z, dir: f.arm });
}
function choose(f) {
  const armed = !f.out[0] && !f.due[0];
  if (f.phase === 1) return armed && f.last !== 'aim' ? 'aim' : 'strike';
  if (f.phase === 2) return f.last !== 'swing' ? 'swing' : armed ? 'aim' : 'strike';
  return f.last === 'strike' ? 'swing' : f.last === 'swing' && armed ? 'aim' : 'strike';
}
function rested(W, f, k = 1) {
  f.wind = f.paid = 0;
  f.turn *= -1;
  f.wait = W ? W.rand(REST[0], REST[1]) * W.rules.rest * k * (f.phase === 4 ? 0.8 : 1) : 1;
  become(f, 'walk');
}

// ── its hands ───────────────────────────────────────────────
/** It points at you, with the long one and then with the short one. */
function aim(W, f, at) {
  const wind = TELL * HANDS.wind * W.rules.tell,
    many = f.phase === 1 ? 1 : 2;
  go(f, 0, 0, 0.2);
  f.wind = Math.min(1, f.modeT / wind);
  if (f.modeT < wind - 0.2) {
    face(f, at, 4);
    f.arm = f.face;
  }
  if (f.modeT < wind) return;
  if (f.throws < many && f.modeT >= wind + f.throws * HANDS.again * W.rules.tell) {
    const i = f.throws++;
    if (!f.out[i] && !f.due[i]) throwHand(W, f, i, i ? at : f.face);
  }
  if (f.modeT > wind + many * HANDS.again + 0.3) rested(W, f);
}
function throwHand(W, f, i, dir) {
  const v = HANDS.speed * W.rules.shot * (i ? 0.88 : 1),
    q = shoot(W, f.x + Math.cos(dir) * f.r, f.z + Math.sin(dir) * f.r, dir, v, {
      from: f.id,
      ammo: 'hand',
      small: i === 1,
      r: HANDS.r * (i ? 0.85 : 1),
      way: i ? -1 : 1,
      stay: true,
    });
  f.out[i] = q.id;
  W.events.push({ type: 'cuckoothrow', enemy: f.id, x: f.x, z: f.z, dir, small: i === 1 });
}
const shotOf = (W, id) => {
  for (const q of W.shots) if (q.id === id && !q.dead) return q;
  return null;
};
/** Out, round, and home, as long as they are its own. */
function fetch(W, f) {
  for (let i = 0; i < 2; i++) {
    if (!f.out[i]) continue;
    const q = shotOf(W, f.out[i]);
    if (!q || q.mine) {
      if (q && q.held) continue; // in your sling: it can only wait
      if (q) continue;
      f.out[i] = 0;
      f.due[i] = HANDS.wound;
      continue;
    }
    if (q.held) continue;
    const dx = f.x - q.x,
      dz = f.z - q.z,
      d = hyp(dx, dz) || 1,
      pull = HANDS.home * W.rules.shot * DT,
      side = HANDS.bend * DT * q.way;
    q.vx += (dx / d) * pull - (dz / d) * side;
    q.vz += (dz / d) * pull + (dx / d) * side;
    q.age = Math.min(q.age, 3);
    if (q.age < 0.4 || d > f.r + 0.4) continue;
    q.dead = true;
    f.out[i] = 0;
    W.events.push({ type: 'cuckoohand', enemy: f.id, x: f.x, z: f.z });
  }
}
function windOut(W, f) {
  for (let i = 0; i < 2; i++) f.due[i] = Math.max(0, f.due[i] - DT);
}
AMMO.hand = {
  power: 2,
  bounces: 2,
  /** It skims along the edge, and is on its way back already. */
  rim(W, q, e, d) {
    q.vx -= d * e.nx * 1.3;
    q.vz -= d * e.nz * 1.3;
  },
  /** Its own, in its own face, at whatever time it is. Anybody else is merely hit with a large hand. */
  hit(W, q, f) {
    if (q.dead) return;
    if (
      f.kind !== 'cuckoo' ||
      f.beaten ||
      f.ghost ||
      f.mode === 'midnight' ||
      f.mode === 'house' ||
      f.mode === 'farewell'
    )
      return;
    f.stuck = OPEN;
    lands(W, 0.1);
    W.events.push({ type: 'cuckoostop', enemy: f.id, x: f.x, z: f.z });
    if (f.mode !== 'open' && f.mode !== 'spent') opened(W, f, OPEN);
  },
};

// ── striking ────────────────────────────────────────────────
/** Which hour it will leave out: near you, but not where you are. */
function safeHour(W, f) {
  const at = Math.atan2(W.player.z - f.z, W.player.x - f.x);
  return Math.round((at + (W.rand() < 0.5 ? -1 : 1) * W.rand(0.8, 1.3)) / (TAU / HOURS)) * (TAU / HOURS);
}
function hours(W, f, many, speed) {
  for (let i = 0; i < many; i++) {
    const a = f.arm + (i / many) * TAU;
    if (Math.abs(turn(f.arm, a)) < STRIKE.gap) continue;
    spit(W, f, a, speed);
  }
}
function strike(W, f, at) {
  const wind = TELL * STRIKE.wind * W.rules.tell,
    many = f.phase === 1 ? 1 : 2;
  go(f, 0, 0, 0.2);
  face(f, at, 2);
  f.wind = Math.min(1, (f.modeT - f.throws * 0.62) / wind);
  if (f.modeT < wind + f.throws * 0.62) return;
  if (f.throws < many) {
    hours(W, f, HOURS + 2 * f.throws, STRIKE.speed);
    W.events.push({ type: 'cuckoostrike', enemy: f.id, x: f.x, z: f.z, dir: f.arm, n: f.throws });
    f.throws++;
    return;
  }
  rested(W, f);
}

// ── its weights ─────────────────────────────────────────────
const OFF = [0.5, 0.5];
const BALL = [0.5, 0.5];
/** Where the weight is, on the end of the chain. Scratch. */
export function weightAt(f, out = BALL) {
  out[0] = f.x + Math.cos(f.swung) * f.paid;
  out[1] = f.z + Math.sin(f.swung) * f.paid;
  return out;
}
function swing(W, f, at) {
  const p = W.player,
    wind = TELL * SWING.wind * W.rules.tell;
  go(f, 0, 0, 0.2);
  if (f.modeT < wind) {
    // Hand over hand, up under its eaves.
    f.wind = f.modeT / wind;
    f.swung = at + Math.PI;
    f.paid = SWING.from * f.wind * 0.6;
    f.bumped = 0;
    face(f, at, 3);
    return;
  }
  f.wind = 1;
  const u = clamp((f.modeT - wind) / SWING.for);
  f.swung += SWING.speed * f.turn * W.rules.shot ** 0.5 * (0.75 + 0.35 * u) * DT;
  f.paid = SWING.from + (SWING.to - SWING.from) * u;
  f.face += DT * 3 * f.turn;
  f.bumped = Math.max(0, f.bumped - DT);
  const ball = weightAt(f);
  OFF[0] = f.x;
  OFF[1] = f.z;
  for (const s of W.strings) {
    if (!isTaut(s) || s.old) continue;
    for (let i = 0; i < stringSegments(s); i++) {
      const cross = segmentCrossing(OFF, ball, stringEnd(s, i), stringEnd(s, i + 1));
      if (!cross) continue;
      return snagged(W, f, s, cross[0], cross[1]);
    }
  }
  if (p.mode !== 'dash' && f.bumped <= 0) {
    const n = nearestOnSegment(p.x, p.z, OFF, ball);
    if (hyp(p.x - ball[0], p.z - ball[1]) < SWING.r + p.r || (n.d < p.r * 0.6 && n.t > 0.3)) {
      f.bumped = 0.5;
      hurtPlayer(W, n.x, n.z);
    }
  }
  for (const o of W.enemies)
    if (o !== f && !o.dead && !o.ghost && o.stun <= 0 && hyp(o.x - ball[0], o.z - ball[1]) < SWING.r + o.r)
      o.stun = 1.4;
  if (u >= 1) rested(W, f);
}
/** Round the wire, and round, and the chain is a good deal stronger than its feet. */
function snagged(W, f, s, x, z) {
  s.amp = 1;
  f.hookX = x;
  f.hookZ = z;
  f.face = Math.atan2(z - f.z, x - f.x);
  become(f, 'hook');
  lands(W, 0.09);
  W.events.push({ type: 'cuckoosnag', enemy: f.id, x, z, string: s.id });
  if (s.mode === 'set') dropString(W, s, x, z);
}
/** Over it goes, along the chain. */
const PULLED = 0.42;
function hook(W, f) {
  const u = clamp(f.modeT / PULLED),
    d = hyp(f.hookX - f.x, f.hookZ - f.z);
  f.paid = d;
  f.swung = Math.atan2(f.hookZ - f.z, f.hookX - f.x);
  go(f, f.swung, d > f.r ? 7 * u : 0, 0.3);
  if (u < 1) return;
  W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 15, heavy: true });
  opened(W, f, OPEN);
}

/** Stopped, and its doors hanging. */
function opened(W, f, long) {
  f.wind = f.paid = 0;
  f.knocks = 0;
  f.long = long;
  become(f, 'open');
  W.events.push({ type: 'cuckooopen', enemy: f.id, x: f.x, z: f.z });
}
function open(W, f) {
  go(f, 0, 0, 0.06);
  if (f.modeT < f.long * W.rules.tell) return;
  f.stuck = 0;
  W.events.push({ type: 'cuckooshut', enemy: f.id, x: f.x, z: f.z });
  rested(W, f, 0.5);
}

const OUTS = 2, // times the bird has to be shut in
  BACK = 1.9; // seconds before it is out again, the first time
// ── who lives in it ─────────────────────────────────────────
/** An empty house, striking by itself now and then. */
function house(W, f, at) {
  let bird = null;
  for (const o of W.enemies) if (o.id === f.bird && !o.dead) bird = o;
  if (!bird && f.back > 0) {
    // Shut in. For about as long as it takes to turn round.
    f.wind = 0;
    face(f, at, 4);
    if ((f.back -= DT) <= 0) letOut(W, f);
    return;
  }
  if (!bird) {
    // It is home, for whatever reason. If it was trapped, `beaten` has been told already.
    f.bird = 0;
    return rested(W, f);
  }
  go(f, 0, 0, 0.1);
  face(f, at, 1.5);
  f.wait -= DT;
  const wind = TELL * STRIKE.wind * W.rules.tell;
  if (f.wait > wind) f.arm = safeHour(W, f);
  f.wind = clamp(1 - f.wait / wind);
  if (f.wait > 0) return;
  hours(W, f, HOURS, STRIKE.speed * 0.9);
  W.events.push({ type: 'cuckoostrike', enemy: f.id, x: f.x, z: f.z, dir: f.arm, n: 0 });
  f.wind = 0;
  f.wait = wind + W.rand(2.8, 3.6) * W.rules.rest;
}
function letOut(W, f) {
  const b = spawnEnemy(W, 'bird', f.x, f.z);
  b.enter = 0;
  b.home = f.id;
  b.ghost = true;
  b.cross = f.outs++ > 0;
  f.back = 0;
  f.bird = b.id;
  f.wait = 4;
  become(f, 'house');
  W.events.push({ type: 'cuckoobird', enemy: f.id, x: f.x, z: f.z });
}
/** Told by the bird: somebody has shut it in. Once is not enough. It has lived behind those doors for a hundred years and knows how they open. */
export function bereft(W, id) {
  for (const f of W.enemies)
    if (f.id === id && !f.dead) {
      if (f.outs < OUTS) {
        f.back = BACK;
        f.bird = 0;
        W.events.push({ type: 'cuckooshut', enemy: f.id, x: f.x, z: f.z });
        continue;
      }
      f.hp--;
      f.hurt = 1;
      f.beaten = true;
      f.bird = 0;
    }
}

// ── from one hour to the next ───────────────────────────────
function beaten(W, f) {
  f.beaten = false;
  f.wind = f.paid = f.stuck = 0;
  if (f.phase === 4 && f.last4) return last(W, f);
  if (f.phase === 4) f.nights = 1;
  else f.phase++;
  if (!f.nights) mend(W); // it was wound with wire, and a turn of that comes off it
  f.last = '';
  leapTo(W, f, f.nights ? -1 : ENDS[f.x < 0 ? 1 : 0], f.nights ? -1.5 : -1);
  W.events.push({ type: 'phase', enemy: f.id, n: f.phase + f.nights });
}
function vault(W, f) {
  if (!leaping(W, f, LEAP)) return;
  if (f.nights) {
    f.last4 = true;
    toll(W, f, TWELVE.n);
  } else if (f.phase === 3) letOut(W, f);
  else rested(W, f, 0.7);
}
/** One of the household looks in, if there is room. */
function guests(W, f) {
  f.guest -= DT;
  if (f.guest > 0) return;
  f.guest = GUEST;
  if (W.enemies.length > 2) return;
  const p = W.player,
    spot = { x: p.x > 0 ? -7 : 5, z: W.rand(-3, 2), r: 2 };
  keepIn(spot);
  spawnEnemy(W, GUESTS[Math.floor(W.rand(0, GUESTS.length))], spot.x, spot.z);
}

// ── midnight ────────────────────────────────────────────────
function toll(W, f, n) {
  f.strokes = n;
  f.stroke = 0;
  f.arm = safeHour(W, f);
  f.wait = 1.3;
  become(f, 'midnight');
  W.events.push({ type: 'cuckoomidnight', enemy: f.id, x: f.x, z: f.z });
}
/** The safe hour goes round like a hand does, an hour to a stroke. Walk with it. */
function midnight(W, f) {
  go(f, 0, 0, 0.2);
  face(f, Math.PI / 2, 6); // out of the picture, at everybody: it is the hand that goes round, and a dial is there to be read
  const gap = TWELVE.first + (TWELVE.last - TWELVE.first) * clamp(f.stroke / (TWELVE.n - 1));
  f.wait -= DT;
  f.wind = clamp(1 - f.wait / (gap * 0.8));
  if (f.wait > 0) return;
  hours(W, f, TWELVE.hours, TWELVE.speed);
  f.stroke++;
  W.events.push({ type: 'cuckoostrike', enemy: f.id, x: f.x, z: f.z, dir: f.arm, n: f.stroke, twelve: true });
  f.arm += (TAU / HOURS) * f.turn;
  f.wait = gap * W.rules.tell ** 0.5;
  if (f.stroke < f.strokes) return;
  f.wind = 0;
  become(f, 'spent');
  W.events.push({ type: 'cuckoospent', enemy: f.id, x: f.x, z: f.z });
}
/** Run down. */
function spent(W, f) {
  go(f, 0, 0, 0.06);
  if (f.modeT > SPENT * W.rules.tell ** 0.5) toll(W, f, TWELVE.short);
}

// ── and that was the last of it ─────────────────────────────
function last(W, f) {
  become(f, 'farewell');
  f.beat = 0;
  f.vx = f.vz = 0;
  for (const q of W.shots) if (!q.mine) q.dead = true;
  for (const o of W.enemies) if (o !== f && !o.dead) killEnemy(W, o, Math.PI / 2, 'end');
  W.events.push({ type: 'cuckoofarewell', enemy: f.id, x: f.x, z: f.z });
}
const KNELL = [1.1, 1.9, 2.7, 3.5, 4.6]; // seconds: each lights one of your strings, and the last of them all
function farewell(W, f) {
  f.vx = f.vz = 0;
  face(f, Math.PI / 2, 3);
  f.arm += turn(f.arm, -Math.PI / 2) * 0.05; // both hands straight up
  W.player.safe = Math.max(W.player.safe, 0.3);
  if (f.beat < KNELL.length && f.modeT >= KNELL[f.beat]) {
    const all = ++f.beat === KNELL.length;
    let i = 0;
    for (const s of W.strings) {
      if (!isTaut(s) || (!all && i++ !== (f.beat - 1) % 3)) continue;
      s.amp = 1;
      const n = nearestOnString(f.x, f.z, s);
      W.events.push({ type: 'pluck', string: s.id, x: n.x, z: n.z, amp: 0.8 });
    }
    W.events.push({ type: 'cuckooknell', enemy: f.id, x: f.x, z: f.z, n: f.beat, last: all });
  }
  if (f.modeT < FAREWELL) return;
  killEnemy(W, f, Math.PI / 2, 'end');
  curtain(W, f);
  if (W.mode !== 'won') return;
  // The clock is only a clock, and somebody has nowhere to live. Your wires will do.
  const b = spawnEnemy(W, 'bird', f.x, f.z);
  b.enter = 0;
  b.home = 0;
  become(b, 'free');
}
