// The Coconut: nothing you throw gets through the husk, but it hasn't much sense. It rocks, picks a line, and comes down it like a bowling ball.
// Step aside and it is the wall that cracks it. Catch it on a held string and you can do that part yourself. Three knocks and it comes in two, and
// the halves go off spinning like tops. Each of those is a bowl, and a bowl on a held string is yours to throw: it claps down over somebody and
// keeps them there. Shut a whole one in, and it opens neatly, with both halves left for you.
import { sees, wayTo } from '../../../shared/arena.js';
import { killEnemy } from '../../combat.js';
import { clamp, hyp, lerp } from '../../../shared/math.js';
import { nearestOnString, stringOf } from '../../strings/wire.js';
import { shoot } from '../../shots.js';
import { DT } from '../../tuning.js';
import { TELL, become, face, go, mayStrike, lands } from '../behaviour.js';
import { AMMO } from '../../ammo.js';
import { ENEMIES } from '../registry.js';
import { bounceAbout, bowlsOver } from '../rolling.js';
import { spawnEnemy } from '../spawn.js';

const WADDLE = 1.9;
const BOWL = { speed: 15, slow: 0.34, spent: 6.5, bend: 0.42 }; // units a second, how fast it loses them, when it gives up; and it isn't round
const HARD = 7; // units a second into a wall that will crack it
const TIRED = 1.1; // seconds sitting there afterwards
const REST = [1.3, 2.2];

export const coconut = {
  r: 1.15,
  hp: 3,
  weight: 2.6,
  flies: f => f.mode === 'roll',
  init(W, f) {
    f.spin = f.twist = 0;
    f.held = 0;
    f.wind = 0; // 0..1, rocking
    f.bend = 0; // which way it curves
    f.cracked = false; // this time down
    f.primed = false; // thrown back by one of your strings: the next knock counts twice
    f.wait = W.rand(0.8, 1.5);
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost && by !== 'throw') return 0;
    if (by === 'chord') return dmg * 3;
    if (dmg >= 2) return Math.min(dmg, 2);
    f.vx += Math.cos(dir) * 5;
    f.vz += Math.sin(dir) * 5;
    if (f.mode === 'aim') {
      become(f, 'walk');
      f.wait = 0.8;
    }
    W.events.push({ type: 'bump', x: f.x, z: f.z, heavy: true, speed: 8 });
    return 0;
  },
  step(W, f) {
    const p = W.player,
      at = Math.atan2(p.z - f.z, p.x - f.x),
      seen = sees(f.x, f.z, p.x, p.z);
    if (f.mode === 'walk') {
      f.wind = 0;
      face(f, at, 3);
      go(f, seen ? at : wayTo(f.x, f.z, p.x, p.z), WADDLE, 0.08);
      f.wait -= DT;
      if (f.wait <= 0 && seen && mayStrike(W, 1)) become(f, 'aim');
    } else if (f.mode === 'aim') {
      const wind = TELL * 1.3 * W.rules.tell;
      go(f, 0, 0, 0.25);
      if (f.modeT < wind - 0.22) face(f, at, 6);
      f.wind = Math.min(1, f.modeT / wind);
      if (f.modeT < wind) return;
      become(f, 'roll');
      f.leans = f.twist = 0;
      f.cracked = f.primed = false;
      f.bend = (W.rand() < 0.5 ? -1 : 1) * BOWL.bend;
      // It leaves a little wide, and curves in.
      const a = f.face - f.bend * 0.35;
      f.vx = Math.cos(a) * BOWL.speed * W.rules.shot;
      f.vz = Math.sin(a) * BOWL.speed * W.rules.shot;
    } else if (f.mode === 'roll') {
      f.wind = 0;
      const v = hyp(f.vx, f.vz),
        a = Math.atan2(f.vz, f.vx) + f.bend * DT,
        n = lerp(v, 0, BOWL.slow * DT);
      f.vx = Math.cos(a) * n;
      f.vz = Math.sin(a) * n;
      f.spin += (v * DT) / f.r;
      f.face = a;
      if (v < BOWL.spent) become(f, 'reel');
    } else {
      go(f, 0, 0, 0.07);
      f.wind = 0;
      if (f.modeT < TIRED) return;
      become(f, 'walk');
      f.wait = W.rand(REST[0], REST[1]) * W.rules.rest;
    }
  },
  after(W, f, rim) {
    if (f.mode !== 'roll') return;
    const sx = f.vx,
      sz = f.vz,
      into = bounceAbout(W, f, rim, 0.72);
    if (f.ghost) return; // you have it
    if (!into && sx * f.vx + sz * f.vz < 0) f.primed = true;
    if (into > HARD && !f.cracked) {
      f.cracked = true;
      return crack(W, f, f.primed ? 2 : 1);
    }
    bowlsOver(W, f);
  },
  settled(W, f, thrown) {
    become(f, 'reel');
    if (thrown) crack(W, f, 2);
  },
  fall(W, f, by) {
    if (by === 'end' || by === 'territory') return;
    for (const side of [-1, 1]) {
      const a = Math.atan2(f.vz, f.vx) + side * 1.5;
      if (by === 'chord') leave(W, f.x + Math.cos(a) * 0.5, f.z + Math.sin(a) * 0.5, a, 3, 'bowl');
      else {
        const half = spawnEnemy(W, 'husk', f.x + Math.cos(a) * 0.45, f.z + Math.sin(a) * 0.45);
        half.enter = 0;
        half.ghost = false;
        half.half = side;
        half.vx = Math.cos(a) * 7;
        half.vz = Math.sin(a) * 7;
        half.face = a;
      }
    }
  },
};

function crack(W, f, n) {
  f.hp -= n;
  f.hurt = 1;
  lands(W, 0.06);
  W.events.push({ type: 'cococrack', enemy: f.id, x: f.x, z: f.z, left: Math.max(0, f.hp) });
  if (f.hp <= 0) killEnemy(W, f, Math.atan2(f.vz, f.vx), 'crack');
}

/** Something for you, left on the floor. */
export function leave(W, x, z, dir, speed, ammo, more) {
  return shoot(W, x, z, dir, speed, { ammo, lies: true, r: 0.5, ...more });
}

const TOP = { speed: 6.4, home: 1.1, wander: 1.7, for: [5, 7] }; // units a second, radians a second toward you and round about, seconds
const LIE = 3.4; // seconds one lies there, rocking, before it finds its feet

/** Half of one: a top while it lasts, and then a bowl. */
export const husk = {
  r: 0.85,
  hp: 1,
  weight: 0.9,
  flies: f => f.mode === 'walk',
  init(W, f) {
    f.spin = f.twist = 0;
    f.half = 1; // 1 has the face, -1 the back of the head
    f.wind = 0; // 0..1, getting up speed
    f.tip = 0; // 0..1, falling over
    f.wait = W.rand(TOP.for[0], TOP.for[1]);
  },
  hit: (W, f, dmg) => (f.ghost ? 0 : dmg),
  step(W, f) {
    const p = W.player;
    if (f.mode === 'walk') {
      f.tip = f.wind = 0;
      f.wait -= DT;
      const v = hyp(f.vx, f.vz) || 1,
        now = Math.atan2(f.vz, f.vx),
        off = Math.atan2(p.z - f.z, p.x - f.x) - now,
        a = now + (Math.sin(off) * TOP.home + Math.sin(f.modeT * 2.3 + f.id) * TOP.wander) * DT,
        n = lerp(v, TOP.speed * W.rules.shot, 0.05);
      f.vx = Math.cos(a) * n;
      f.vz = Math.sin(a) * n;
      f.spin += DT * 16;
      if (f.wait <= 0) become(f, 'tip');
    } else if (f.mode === 'tip') {
      go(f, 0, 0, 0.05);
      f.tip = clamp(f.modeT / 0.8);
      f.spin += DT * 16 * (1 - f.tip);
      if (f.tip === 1) become(f, 'lie');
    } else if (f.mode === 'aim') {
      const wind = TELL * 1.2 * W.rules.tell;
      f.wind = f.modeT / wind;
      f.tip = clamp(1 - f.wind * 1.5);
      f.spin += DT * 16 * f.wind;
      if (f.wind < 1) return;
      const a = W.rand(0, 6.28);
      f.vx = Math.cos(a) * 3;
      f.vz = Math.sin(a) * 3;
      f.wait = W.rand(TOP.for[0], TOP.for[1]);
      become(f, 'walk');
    } else {
      f.tip = 1;
      f.wind = 0;
      go(f, 0, 0, 0.1);
      if (f.modeT > LIE) become(f, 'aim');
    }
  },
  after(W, f, rim) {
    if (f.mode === 'walk') {
      bounceAbout(W, f, rim, 1);
      if (!f.dead) bowlsOver(W, f);
      return;
    }
    const s = stringOf(W, W.player.string);
    if (s?.mode === 'hold' && nearestOnString(f.x, f.z, s).d < f.r + 0.2) husk.caught(W, f, s);
  },
  /** The wire takes it: no more a creature, only half a coconut. */
  caught(W, f, s) {
    f.dead = true;
    s.loads++;
    s.amp = Math.max(s.amp, 0.4);
    shoot(W, f.x, f.z, 0, 0, { ammo: 'bowl', held: s.id, r: 0.5 });
    W.events.push({ type: 'catch', string: s.id, x: f.x, z: f.z, count: s.loads, ammo: 'bowl' });
  },
};

const UNDER = { most: 3, big: 1.3 }; // seconds under a bowl, and for something that lifts it off
AMMO.bowl = {
  bounces: 2,
  /** Clapped over: it can only blunder about underneath. */
  hit(W, q, f) {
    const kind = ENEMIES[f.kind];
    if (f.dead || kind.fixed) return;
    f.stun = Math.max(f.stun, kind.big ? UNDER.big : UNDER.most);
    f.capped = W.t + f.stun;
    f.vx = f.vz = 0;
    lands(W, 0.05);
    W.events.push({ type: 'bowlcap', enemy: f.id, x: f.x, z: f.z });
  },
};
