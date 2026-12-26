// The Jack: a plug with a curly cable for a tail. It hops to the rim, plugs its tail in, and runs for the other side paying out cable. If it
// gets there the cable is live: a wall across your floor that bites you if you walk into it, with a Jack on the end of it spitting sparks.
// But a wire is a wire. A live one shuts off floor as well as any of yours does, and holds in whoever is behind it, the Jack too.
// One of your own strings across its path trips it up. Dash through its cable and it is pulled out by the roots.
import { gift } from '../../charms.js';
import { hurtPlayer, lands } from '../../combat.js';
import { ARENA, rimAt, sees, wayTo } from '../../../shared/arena.js';
import { hyp } from '../../../shared/math.js';
import { createPocket, cutBeyond } from '../../../shared/pocket.js';
import { nearestOnSegment } from '../../geometry.js';
import { shoot } from '../../shoot.js';
import { DT, TUNE } from '../../tuning.js';
import { leapTo, leaping } from '../leap.js';
import { spawnEnemy } from '../spawn.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';
import { createString, dropString, stringOf } from '../../strings/wire.js';

const HOP = { speed: 5.2, beat: 0.42 };
const PLUG = 1.15; // the warning, its tail in the rim, is this many times the usual one
const RUN = 9.5; // units a second
const TRIP = 0.16; // seconds against a wire before it goes over it
const LIVE = 7.5; // seconds the cable stays in
const SPARK = { first: 0.9, every: 1.6, tell: 0.75, speed: 9.5 };
const BITE = 0.35; // how near a live cable is too near, past your own size
const DOWN = 2.3; // seconds on its back
const REST = [1.6, 2.5];
const LEAST = 8; // units: a cable shorter than this isn't worth plugging in
const ROOM = 1.25; // it never fences off a space small enough to be a trap by itself; that is your job

const SPLITTER = 7; // what the champion can take; he lays two of them, in a V, and sits at the end of the second
const HALVES = { hp: 2, r: 0.68, hop: 0.6, far: 5 }; // and what he comes apart into
const FROM = [0.5, 0.5],
  TO = [0.5, 0.5];

export const jack = {
  r: 0.85,
  hp: 3,
  weight: 0.7,
  tied: true,
  flies: f => f.mode === 'live' || f.mode === 'vault',
  init(W, f) {
    f.wind = 0; // 0..1, about to run, or to spit
    f.cable = 0; // the string it has made
    f.first = 0; // ...and the one before it, if it is Splitter
    f.px = f.pz = f.qx = f.qz = 0; // from where to where that goes
    f.ax = f.az = 0; // where its tail is plugged in
    f.bx = f.bz = 0; // and where it is making for
    f.out = 0; // 0..1, is there any cable out?
    f.stop = 0; // seconds it has been held up
    f.turn = W.rand() < 0.5 ? -1 : 1;
    f.wait = W.rand(0.8, 1.5);
    f.next = 0;
    f.leap = 0;
  },
  crown(W, f) {
    f.hp = SPLITTER;
    f.wait = 0;
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost) return 0;
    if (by === 'chord') return f.champion ? dmg : dmg * 2;
    f.vx = Math.cos(dir) * 7;
    f.vz = Math.sin(dir) * 7;
    pulled(W, f);
    return dmg;
  },
  step(W, f) {
    const p = W.player,
      dx = p.x - f.x,
      dz = p.z - f.z,
      at = Math.atan2(dz, dx);
    if (f.mode === 'vault') {
      if (leaping(W, f, HALVES.hop)) become(f, 'walk');
      return;
    }
    f.wait -= DT;
    // The first of two bites from the moment it is in, and is as good a place to dash through as the second.
    if (f.first) {
      const s = stringOf(W, f.first);
      if (!s || s.mode === 'gone' || dashedThrough(W, s.a, s.b)) return pulled(W, f, true);
      bite(W, s);
    }
    if (f.mode === 'walk') {
      const hop = Math.max(0, Math.sin((f.modeT / HOP.beat) * Math.PI));
      f.wind = f.out = 0;
      if (f.wait > 0 || busy(W, f)) {
        const d = hyp(dx, dz),
          way = sees(f.x, f.z, p.x, p.z) ? at + f.turn * (d < 5 ? 2.4 : d > 9 ? 0.5 : 1.5) : wayTo(f.x, f.z, p.x, p.z);
        go(f, way, HOP.speed * hop, 0.25);
        face(f, at, 5);
        // Out of turn it still has a spark to spit.
        if (f.wait <= 0 && sees(f.x, f.z, p.x, p.z) && mayStrike(W, 0.9)) become(f, 'aim');
        return;
      }
      const { d, nx, nz } = rimAt(f.x, f.z),
        out = Math.atan2(-nz, -nx);
      go(f, out, HOP.speed * hop, 0.25);
      face(f, out, 7);
      if (d < f.r + 0.25 || f.leans) plug(W, f);
    } else if (f.mode === 'aim') {
      const wind = TELL * W.rules.tell;
      go(f, 0, 0, 0.3);
      face(f, at, 8);
      f.wind = Math.min(1, f.modeT / wind);
      if (f.modeT < wind) return;
      spark(W, f);
      f.wait = W.rand(REST[0], REST[1]) * 0.7 * W.rules.rest;
      f.turn *= -1;
      become(f, 'walk');
    } else if (f.mode === 'plug') {
      const wind = TELL * PLUG * (f.first ? 0.45 : 1) * W.rules.tell;
      go(f, 0, 0, 0.4);
      face(f, Math.atan2(f.bz - f.z, f.bx - f.x), 12);
      f.wind = Math.min(1, f.modeT / wind);
      if (f.modeT < wind) return;
      become(f, 'run');
      f.out = 1;
      f.stop = 0;
      W.events.push({ type: 'jackrun', enemy: f.id, x: f.x, z: f.z });
    } else if (f.mode === 'run') run(W, f);
    else if (f.mode === 'live') live(W, f, at);
    else {
      if (f.cable) unplug(W, f);
      f.wind = f.out = 0;
      go(f, 0, 0, 0.08);
      if (f.modeT < DOWN) return;
      f.wait = Math.max(f.wait, 1);
      become(f, 'walk');
    }
  },
  after(W, f) {
    if (f.mode === 'live') {
      f.x = f.seatX;
      f.z = f.seatZ;
    }
  },
  fall(W, f, by) {
    unplug(W, f);
    if (!f.champion) return;
    gift(W, f.x, f.z);
    if (by === 'end') return;
    // It is in the name.
    for (const side of [-1, 1]) {
      const half = spawnEnemy(W, 'jack', f.x, f.z);
      const a = Math.atan2(W.player.z - f.z, W.player.x - f.x) + (side * Math.PI) / 2;
      half.enter = 0;
      half.hp = half.maxHp = HALVES.hp;
      half.r = HALVES.r;
      half.turn = side;
      half.wait = side > 0 ? 0.5 : 1.6;
      leapTo(W, half, f.x + Math.cos(a) * HALVES.far, f.z + Math.sin(a) * HALVES.far, 'hatch');
    }
  },
};

/** One cable at a time: two would fence off half the floor between them. */
function busy(W, f) {
  for (const o of W.enemies) if (o !== f && !o.dead && o.kind === 'jack' && o.out > 0) return true;
  return false;
}

const POCKET = createPocket();
const roomy = (x, z, aim, side) =>
  cutBeyond(ARENA, x, z, Math.cos(aim) * side, Math.sin(aim) * side, POCKET).area > TUNE.tuned * ROOM;
/** Its tail goes in here, and it looks for the way across that comes nearest to you. */
function plug(W, f) {
  const p = W.player,
    at = Math.atan2(p.z - f.z, p.x - f.x);
  for (let i = 0; i < 12; i++) {
    const dir = at + ((i + 1) >> 1) * (i % 2 ? 0.2 : -0.2) * f.turn,
      s = createString(W, f.x, f.z, dir - Math.PI / 2);
    // square to its aim, so `b` is ahead and `a` behind
    if (
      s.B < LEAST ||
      s.A > f.r * 2.2 ||
      !roomy(f.x, f.z, dir - Math.PI / 2, 1) ||
      !roomy(f.x, f.z, dir - Math.PI / 2, -1)
    )
      continue;
    [f.ax, f.az] = s.a;
    [f.bx, f.bz] = s.b;
    become(f, 'plug');
    f.vx = f.vz = 0;
    W.events.push({ type: 'jackplug', enemy: f.id, x: f.ax, z: f.az });
    return;
  }
  // Nowhere to go from here: a spark for whoever put that wire there, and round the other way.
  f.turn *= -1;
  f.wait = 1;
  become(f, 'aim');
}

function run(W, f) {
  const dir = Math.atan2(f.bz - f.z, f.bx - f.x),
    left = hyp(f.bx - f.x, f.bz - f.z);
  go(f, dir, RUN * W.rules.shot, 0.3);
  face(f, dir, 14);
  FROM[0] = f.ax;
  FROM[1] = f.az;
  TO[0] = f.x;
  TO[1] = f.z;
  if (dashedThrough(W, FROM, TO)) return pulled(W, f, true);
  f.stop = f.leans || hyp(f.vx, f.vz) < 1 ? f.stop + DT : 0;
  if (f.stop > TRIP) {
    lands(W, 0.06);
    W.events.push({ type: 'jacktrip', enemy: f.id, x: f.x, z: f.z });
    f.vx = -Math.cos(dir) * 5;
    f.vz = -Math.sin(dir) * 5;
    return void pulled(W, f);
  }
  if (left > f.r + 0.2 && f.modeT < 4) return;
  // Home: from here on it is a string like any other, but for the current in it.
  const s = createString(W, (f.ax + f.bx) / 2, (f.az + f.bz) / 2, Math.atan2(f.bz - f.az, f.bx - f.ax) - Math.PI / 2);
  Object.assign(s, { mode: 'set', old: true, cable: true, la: 1, lb: 1, amp: 0.8 });
  W.strings.push(s);
  W.dirty = true;
  f.cable = s.id;
  f.next = SPARK.first;
  if (f.champion && !f.first && split(W, f)) return;
  // It sits beside the end of it, on the side you are not on: behind its own wall.
  const p = W.player,
    side = (p.x - f.x) * -Math.sin(dir) + (p.z - f.z) * Math.cos(dir) > 0 ? -1 : 1;
  f.seatX = f.x - Math.sin(dir) * side * 0.55;
  f.seatZ = f.z + Math.cos(dir) * side * 0.55;
  f.vx = f.vz = 0;
  become(f, 'live');
  W.events.push({ type: 'jacklive', enemy: f.id, string: s.id, x: f.x, z: f.z });
}

/** One is never enough for Splitter: from the far end of it, straight off again across the floor. */
function split(W, f) {
  const { ax, az, bx, bz } = f;
  plug(W, f);
  if (f.mode !== 'plug') return false;
  f.first = f.cable;
  f.cable = 0;
  f.px = ax;
  f.pz = az;
  f.qx = bx;
  f.qz = bz;
  W.events.push({ type: 'jacklive', enemy: f.id, string: f.first, x: f.x, z: f.z });
  return true;
}
/** Current. */
function bite(W, s) {
  const p = W.player;
  if (p.mode === 'dash' || p.safe > 0) return;
  const n = nearestOnSegment(p.x, p.z, s.a, s.b);
  if (n.d < p.r * 0.5 + BITE && hurtPlayer(W, n.x, n.z)) W.events.push({ type: 'jackbite', x: n.x, z: n.z });
}
function live(W, f, at) {
  const s = stringOf(W, f.cable),
    p = W.player;
  f.vx = f.vz = 0;
  if (!s || s.mode === 'gone') return pulled(W, f);
  if (dashedThrough(W, s.a, s.b)) return pulled(W, f, true);
  s.amp = Math.max(s.amp, 0.16);
  face(f, at, 5);
  bite(W, s);
  f.next -= DT;
  f.wind = Math.max(0, 1 - f.next / (SPARK.tell * W.rules.tell));
  if (f.next <= 0) {
    if (sees(f.x, f.z, p.x, p.z)) spark(W, f);
    f.next = SPARK.every * W.rules.rest;
  }
  if (f.modeT < LIVE) return;
  unplug(W, f);
  f.wait = W.rand(REST[0], REST[1]) * W.rules.rest;
  become(f, 'walk');
}

function spark(W, f) {
  const x = f.x + Math.cos(f.face) * f.r,
    z = f.z + Math.sin(f.face) * f.r;
  shoot(W, x, z, f.face, SPARK.speed * W.rules.shot, { from: f.id, ammo: 'bolt', r: 0.27 });
  W.events.push({ type: 'spit', enemy: f.id, kind: 'jack', ammo: 'bolt', x, z, dir: f.face });
}

/** Going through it at a dash takes the cable with you. */
function dashedThrough(W, a, b) {
  const p = W.player;
  return p.mode === 'dash' && nearestOnSegment(p.x, p.z, a, b).d < 0.45;
}
/** Out it comes, and over it goes. By the roots: all the way back toward where it was plugged in. */
function pulled(W, f, roots = false) {
  if (roots) {
    const d = hyp(f.ax - f.x, f.az - f.z) || 1;
    f.vx = ((f.ax - f.x) / d) * 15;
    f.vz = ((f.az - f.z) / d) * 15;
    lands(W, 0.06);
    W.events.push({ type: 'jackyank', enemy: f.id, x: f.x, z: f.z });
  }
  unplug(W, f);
  f.wind = 0;
  become(f, 'reel');
}
function unplug(W, f) {
  const s = f.cable && stringOf(W, f.cable);
  if (s) dropString(W, s);
  const one = f.first && stringOf(W, f.first);
  if (one) dropString(W, one);
  f.first = 0;
  f.cable = 0;
  f.out = 0;
}
