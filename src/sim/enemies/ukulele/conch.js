// Old Conch, who had this pool before any of us, and would like it quiet. Three quarrels, one for each thing a shell is good for.
//   A horn. It breathes in and blows, and the sound runs out over the whole floor until a wire stops it. Out of breath, it can be shut in.
//   A house. It pulls in and spins, caroming round a room with no corners to stop it, until a held string does. Then you throw it at a wall.
//     And it calls the tide, which comes in across the whole floor and takes along whoever is not behind a wire, or holding on to one.
//   A home. The shell breaks. With nothing on it runs for the nearest one lying about, each too small, and plays it like a penny whistle.
//     The next is a worse fit, and gives it hiccups. The one after that comes down over its eyes.
//   Knock that off, or have the shells away on your own wire, and shut it in while it is looking for another.
import { FLOOR, keepIn, sees, toRim, wayTo } from '../../../shared/arena.js';
import { curtain, hitEnemy, killEnemy } from '../../combat.js';
import { hyp, lerp } from '../../../shared/math.js';
import { soundRun } from '../../../shared/shelter.js';
import { shoot } from '../../shots.js';
import { isTaut, stringOf } from '../../strings/wire.js';
import { DT } from '../../tuning.js';
import { ENEMIES } from '../registry.js';
import { TELL, become, face, go, lands } from '../behaviour.js';
import { leave } from './coconut.js';
import { cymbal } from '../piano/cymbal.js';
import { freeShell, runAway } from './hermit.js';
import { catchMarble } from '../piano/marble.js';
import { bounceAbout, bowlsOver } from '../rolling.js';

const DRESSED = 1.9;
const SPUN = 1.55;
const NAKED = 1.2;
const HEALTH = 7;
const SECOND = 4; // with this much left the second quarrel begins,
const THIRD = 2; // and with this much the third
const WALK = 2.1;
const HORN = { wind: 1.85, again: 1.1, pearls: 3, pant: 2.5 }; // the warning against the usual one, seconds, shots, seconds
const SPIN = { wind: 1.5, speed: 13.5, for: 7.5, aim: 0.35, dizzy: 2.8 }; // aim: how much of each bounce is turned your way
const WHISTLE = { wind: 1.05, many: 2, again: 0.62, pant: 1.5 };
const RUN = { shell: 5.6, away: 4.2, idle: 2 };
const SHELLS = { out: 2, wash: 3.2, dig: 6.5 }; // most lying about at once, seconds before another washes in, and before it digs one up
/** wait: seconds the water draws back first. speed: units a second it comes in at; push: and what it does to whoever it has.
    deep: how much of it there is behind the front. pearls: rolled along in front, with a gap in the row. */
const TIDE = { wait: 1.25, speed: 8.5, push: 7.4, deep: 4.2, pearls: 7, apart: 1.55, gap: 2 };
const LEAP = 0.9;
const REST = [1.1, 1.8];

export const conch = {
  r: DRESSED,
  hp: HEALTH,
  weight: 6,
  trapOnly: true,
  big: true,
  alone: f => f.mode === 'aim' || f.mode === 'blow' || f.mode === 'spin' || f.mode === 'wind',
  flies: f => f.mode === 'spin' || f.mode === 'leap',
  init(W, f) {
    f.keep = true; // it goes when it is ready
    f.phase = 1;
    f.dress = 'shell'; // 'shell', 'bare', 'hat'
    f.wind = 0; // 0..1, breathing in, or getting up to speed
    f.tuck = 0; // 0..1, how far in it has pulled
    f.spin = f.twist = 0;
    f.held = 0;
    f.leap = 0;
    f.ring = 0; // as the cymbals have it
    f.ringX = f.ringZ = 0;
    f.reached = false;
    f.toots = 0;
    f.wash = 1;
    f.tide = 0; // units the water has come in; less than nothing while it draws back
    f.tideWay = 0; // 1 from the left, -1 from the right, 0 when there is none
    f.hats = 0; // how many it has tried on
    f.lost = false;
    f.fromX = f.toX = f.x;
    f.fromZ = f.toZ = f.z;
    f.turn = 1;
    f.wait = 1.4;
  },
  hit(W, f, dmg, dir, by) {
    if (f.lost || f.hp <= 0) return 0;
    if (by === 'throw') return 1;
    if (f.ghost) return 0;
    if (f.dress === 'hat') {
      // Whatever it was, the hat takes it.
      bareheaded(W, f, dir);
      return 0;
    }
    if (by === 'chord') {
      f.lost = true;
      return 1;
    }
    if (f.dress === 'shell' && f.mode === 'aim') {
      f.wind = 0;
      f.puffed = HORN.pant * 1.3;
      become(f, 'pant');
      W.events.push({ type: 'choke', enemy: f.id, x: f.x, z: f.z });
      return 0;
    }
    f.vx += Math.cos(dir) * (f.dress === 'bare' ? 5 : 2);
    f.vz += Math.sin(dir) * (f.dress === 'bare' ? 5 : 2);
    if (f.dress === 'bare') f.stun = Math.max(f.stun, 0.9);
    W.events.push({ type: 'bump', x: f.x, z: f.z, heavy: true, speed: 8 });
    return 0;
  },
  step(W, f) {
    if (f.hp <= 0) return;
    if (f.lost) return leapOut(W, f);
    if (f.mode === 'leap') return leaping(W, f);
    if (f.dress === 'bare') return looking(W, f);
    const p = W.player,
      at = Math.atan2(p.z - f.z, p.x - f.x),
      hat = f.dress === 'hat';
    if (f.mode === 'walk') {
      f.tuck = Math.max(0, f.tuck - DT * 3);
      f.wind = 0;
      face(f, at, 3);
      const d = hyp(p.x - f.x, p.z - f.z),
        way = sees(f.x, f.z, p.x, p.z) ? at + f.turn * (d > 7 ? 0.7 : d < 4.5 ? 2.2 : 1.5) : wayTo(f.x, f.z, p.x, p.z);
      // It can't see a thing under there.
      if (hat && f.hats > 2) go(f, f.modeT * 2.6 + f.id, WALK * 2.4, 0.12);
      else go(f, way, WALK * (hat ? 1.7 : 1), 0.08);
      f.wait -= DT;
      if (f.wait > 0 || W.t < W.strikeAt) return;
      f.toots = 0;
      f.turn *= -1;
      // The second time round it spins, and every third time it blows, for old times' sake.
      f.tries = (f.tries || 0) + 1;
      become(f, f.phase === 2 && f.tries % 3 ? 'wind' : 'aim');
    } else if (f.mode === 'aim') {
      const wind = TELL * (hat ? WHISTLE.wind * (f.hats === 2 ? 0.8 : 1) : HORN.wind) * W.rules.tell;
      go(f, 0, 0, 0.2);
      face(f, at, 4);
      f.wind = Math.min(1, f.modeT / wind);
      if (f.wind < 1) return;
      blow(W, f);
      if (f.phase === 2 && !f.tideWay) callTide(W, f);
    } else if (f.mode === 'blow') blown(W, f, hat);
    else if (f.mode === 'wind') {
      const wind = TELL * SPIN.wind * W.rules.tell;
      go(f, 0, 0, 0.2);
      if (f.modeT < wind - 0.25) face(f, at, 7);
      f.tuck = Math.min(1, f.modeT / (wind * 0.35));
      f.wind = Math.min(1, f.modeT / wind);
      f.spin += DT * 24 * f.wind;
      if (f.wind < 1) return;
      become(f, 'spin');
      f.r = SPUN;
      f.leans = f.twist = 0;
      f.vx = Math.cos(f.face) * SPIN.speed * W.rules.shot;
      f.vz = Math.sin(f.face) * SPIN.speed * W.rules.shot;
      W.events.push({ type: 'conchspin', enemy: f.id, x: f.x, z: f.z });
    } else if (f.mode === 'spin') {
      const v = hyp(f.vx, f.vz) || 1,
        n = lerp(v, SPIN.speed * W.rules.shot, 0.04) / v;
      f.wind = 0;
      f.tuck = 1;
      f.vx *= n;
      f.vz *= n;
      f.spin += DT * 22;
      if (f.modeT > SPIN.for) rest(f, SPIN.dizzy);
    } else {
      // Out of breath, or dizzy, or just shut in.
      f.wind = 0;
      f.tuck = Math.max(0, f.tuck - DT * 3);
      if (f.mode === 'reel') f.puffed = Math.max(f.puffed || 0, 0.8);
      go(f, 0, 0, 0.08);
      if (f.modeT < (f.puffed || HORN.pant)) return;
      f.r = DRESSED;
      if (hat) f.r = NAKED;
      f.wait = W.rand(REST[0], REST[1]) * W.rules.rest;
      become(f, 'walk');
    }
  },
  after(W, f, rim) {
    if (f.tideWay) tide(W, f);
    if (f.hp <= 0) {
      killEnemy(W, f, Math.PI / 2, 'chord');
      return curtain(W, f);
    }
    cymbal.after(W, f);
    if (f.phase < 3 && f.hp <= (f.phase === 1 ? SECOND : THIRD) && !f.ghost && f.mode !== 'leap' && !f.lost)
      return turnPage(W, f);
    if (f.mode !== 'spin') return;
    const into = bounceAbout(W, f, rim, 0.98);
    if (f.ghost) return;
    if (into > 2) {
      // Round it comes again, a little nearer to you each time.
      const v = hyp(f.vx, f.vz),
        p = W.player,
        d = hyp(p.x - f.x, p.z - f.z) || 1,
        x = lerp(f.vx / v, (p.x - f.x) / d, SPIN.aim),
        z = lerp(f.vz / v, (p.z - f.z) / d, SPIN.aim),
        n = hyp(x, z) || 1;
      f.vx = (x / n) * v;
      f.vz = (z / n) * v;
      W.events.push({ type: 'conchcarom', enemy: f.id, x: f.x, z: f.z });
    }
    bowlsOver(W, f);
  },
  /** Heavy as a marble, and in the sling like one. */
  caught(W, f, s) {
    if (f.mode !== 'spin') return;
    catchMarble(W, f, s, true);
  },
  settled(W, f, thrown) {
    f.vx = f.vz = 0;
    rest(f, thrown ? SPIN.dizzy : 0.9);
    f.tuck = 1;
    if (thrown) {
      hitEnemy(W, f, 1, Math.atan2(f.z, f.x), 'throw');
      lands(W, 0.09);
      W.events.push({ type: 'conchcrack', enemy: f.id, x: f.x, z: f.z, left: f.hp });
    }
  },
};

function rest(f, seconds) {
  f.puffed = seconds;
  become(f, 'pant');
}

function blow(W, f) {
  become(f, 'blow');
  f.toots++;
  f.wind = 0;
  f.ring = f.r;
  f.ringX = f.x;
  f.ringZ = f.z;
  f.reached = false;
  W.events.push({ type: 'conchblow', enemy: f.id, x: f.x, z: f.z, small: f.dress === 'hat' });
}
function blown(W, f, hat) {
  go(f, 0, 0, 0.2);
  const H = hat ? WHISTLE : HORN,
    many = hat ? WHISTLE.many + (f.hats === 2 ? 1 : 0) : f.hp <= HEALTH - 1 ? 2 : 1;
  if (f.modeT < H.again * W.rules.tell) return;
  // The next is as loud as the last, and it has to draw breath for it.
  if (f.toots < many && !f.ring) return become(f, 'aim');
  if (f.toots < many) return;
  if (!hat) {
    const at = Math.atan2(W.player.z - f.z, W.player.x - f.x);
    for (let i = 0; i < HORN.pearls; i++) {
      const a = at + (i - (HORN.pearls - 1) / 2) * 0.3;
      shoot(W, f.x + Math.cos(a) * f.r, f.z + Math.sin(a) * f.r, a, 7.6 * W.rules.shot, { from: f.id });
    }
    W.events.push({ type: 'spit', enemy: f.id, kind: f.kind, ammo: 'lead', x: f.x, z: f.z, dir: at });
  }
  rest(f, H.pant);
}

/** Out it goes, first of all, on the side that you are farther from. */
function callTide(W, f) {
  f.tideWay = W.player.x > 0 ? 1 : -1;
  f.tide = -TIDE.wait * TIDE.speed * W.rules.tell;
  W.events.push({ type: 'conchtide', enemy: f.id, x: -f.tideWay * FLOOR.half, z: 0, way: f.tideWay });
}
function tide(W, f) {
  const p = W.player,
    way = f.tideWay,
    was = f.tide;
  f.tide += TIDE.speed * DT;
  if (f.tide < 0) return;
  if (was < 0) rollIn(W, f, way);
  const front = way * (f.tide - FLOOR.half);
  if (p.mode !== 'dash' && !(p.mode === 'hold' && isTaut(stringOf(W, p.string)))) carry(W, p, front, way);
  for (const o of W.enemies) if (o !== f && !o.ghost && !o.dead && !ENEMIES[o.kind].flies?.(o)) carry(W, o, front, way);
  for (const q of W.shots) if (q.lies) carry(W, q, front, way);
  if (f.tide > FLOOR.half * 2 + TIDE.deep) f.tideWay = 0;
}
/** In the water, and nothing between them and where it comes from. */
function carry(W, o, front, way) {
  const deep = (front - o.x) * way;
  if (deep < 0 || deep > TIDE.deep) return;
  const wall = toRim(o.x, o.z, -way, 0);
  if (soundRun(W.strings, o.x, o.z, -way, 0, wall) < wall - 0.05) return;
  o.x += way * TIDE.push * (1 - (0.5 * deep) / TIDE.deep) * DT;
  keepIn(o);
}
/** A row of pearls the width of the floor, and one place in it to stand. */
function rollIn(W, f, way) {
  const gap = Math.floor(W.rand(1, TIDE.pearls - TIDE.gap));
  for (let i = 0; i < TIDE.pearls; i++) {
    if (i >= gap && i < gap + TIDE.gap) continue;
    const spot = { x: -way * FLOOR.half, z: (i - (TIDE.pearls - 1) / 2) * TIDE.apart, r: 0.6 };
    keepIn(spot);
    shoot(W, spot.x, spot.z, way > 0 ? 0 : Math.PI, TIDE.speed * W.rules.shot, { from: f.id });
  }
}

/** The next quarrel. */
function turnPage(W, f) {
  f.phase = f.hp <= THIRD ? 3 : 2;
  f.tideWay = 0;
  f.tries = f.wind = 0;
  f.stun = 0;
  W.events.push({ type: 'phase', enemy: f.id, n: f.phase });
  if (f.phase === 2) {
    // It has had enough of you, and calls on something bigger.
    f.wait = 0.4;
    f.tries = 2;
    return become(f, 'walk');
  }
  // Its shell is in pieces. Two others are lying about, neither of them any size.
  f.dress = 'bare';
  f.r = NAKED;
  f.ring = 0;
  f.tuck = 0;
  f.stun = 1.5;
  become(f, 'reel');
  lands(W, 0.15);
  W.events.push({ type: 'conchbare', enemy: f.id, x: f.x, z: f.z });
  for (const side of [-1, 1]) washIn(W, side * FLOOR.half * 0.68);
}
function washIn(W, x) {
  const spot = { x, z: W.rand(-3, 3), r: 1.2 };
  keepIn(spot);
  leave(W, spot.x, spot.z, 0, 0, 'shell', { stay: true });
  W.events.push({ type: 'conchwash', x: spot.x, z: spot.z });
}

/** With nothing on: to the nearest shell, or away from you. */
function looking(W, f) {
  const p = W.player,
    home = freeShell(W, f);
  if (f.mode !== 'walk') become(f, 'walk');
  f.wind = f.tuck = 0;
  f.r = NAKED;
  if (home && hyp(home.x - f.x, home.z - f.z) < 1.1) {
    home.dead = true;
    return hatOn(W, f);
  }
  const near = hyp(p.x - f.x, p.z - f.z) < 5;
  const way = home ? Math.atan2(home.z - f.z, home.x - f.x) : runAway(W, f);
  // It has to stop for breath now and then: it is not as young as it was.
  const puff = Math.sin(f.modeT * 2.2) > -0.55 ? 1 : 0.25;
  go(f, way, (home ? RUN.shell : near ? RUN.away : RUN.idle) * puff, 0.15);
  face(f, Math.atan2(f.vz, f.vx), 10);
  let out = 0;
  for (const q of W.shots) if (q.ammo === 'shell' && !q.dead) out++;
  f.wash -= DT;
  // None it can get to, for long enough: there is always something under the sand.
  f.bereft = home ? 0 : (f.bereft || 0) + DT;
  if (f.bereft > SHELLS.dig) {
    f.bereft = 0;
    return hatOn(W, f);
  }
  if (f.wash > 0 || out >= SHELLS.out || home) return;
  f.wash = SHELLS.wash;
  washIn(W, (p.x > 0 ? -1 : 1) * FLOOR.half * W.rand(0.3, 0.72));
}

function hatOn(W, f) {
  f.dress = 'hat';
  f.hats++;
  f.wait = 0.7;
  f.toots = 0;
  W.events.push({ type: 'hermithome', enemy: f.id, x: f.x, z: f.z });
}
function bareheaded(W, f, dir) {
  f.dress = 'bare';
  f.ring = 0;
  f.stun = Math.max(f.stun, 1.3);
  f.wash = SHELLS.wash;
  f.vx = Math.cos(dir) * 5;
  f.vz = Math.sin(dir) * 5;
  become(f, 'reel');
  leave(W, f.x, f.z, dir, 24, 'shell', { stay: true });
  W.events.push({ type: 'hermitout', enemy: f.id, x: f.x, z: f.z, dir });
}

/** Up out of the trap on all its legs at once, and down on the far side. */
function leapOut(W, f) {
  f.lost = false;
  const spot = { x: (f.x < 0 ? 1 : -1) * FLOOR.half * 0.55, z: W.rand(-2.5, 2.5), r: f.r + 0.4 };
  keepIn(spot);
  f.fromX = f.x;
  f.fromZ = f.z;
  f.toX = spot.x;
  f.toZ = spot.z;
  f.vx = f.vz = f.wind = 0;
  f.ghost = true;
  f.face = Math.atan2(f.toZ - f.z, f.toX - f.x);
  become(f, 'leap');
  W.events.push({ type: 'vault', enemy: f.id, x: f.x, z: f.z, hp: f.hp });
}
function leaping(W, f) {
  f.leap = Math.min(1, f.modeT / LEAP);
  f.x = lerp(f.fromX, f.toX, f.leap);
  f.z = lerp(f.fromZ, f.toZ, f.leap);
  f.vx = f.vz = 0;
  if (f.leap < 1) return;
  f.leap = 0;
  f.ghost = false;
  f.wait = W.rand(REST[0], REST[1]) * W.rules.rest;
  become(f, 'walk');
  W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 14, heavy: true });
}
