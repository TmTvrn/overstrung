// The Dust Bunny: lint. Hit it and it comes apart into smaller ones, each as lively as the last. Shut the whole family in and it is swept
// up at one stroke. Only a whole one will jump at you. Its young just run, and when they are not running they
// huddle, because lint clings: so chase them together, then draw the line. Nobody can run for ever, though. After a while they would sooner
// know who you are, and come and sit in front of you.
import { rimAt } from '../../../shared/arena.js';
import { hurtPlayer } from '../../combat.js';
import { clamp, hyp, turn } from '../../../shared/math.js';
import { DT } from '../../tuning.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';
import { nearestOnSegment } from '../../geometry.js';
import { spawnEnemy } from '../spawn.js';

/* By size, smallest first. `far`: units a hop covers. `rest`: seconds between them. */
const WALL = 2.4; // this near a wall it thinks of turning
const SIZES = [
  { r: 0.65, far: 2.4, rest: [0.7, 1.3] },
  { r: 0.95, far: 2.4, rest: [0.8, 1.4] },
  { r: 1.3, far: 2.4, rest: [0.8, 1.5] },
];
const BIG = SIZES.length - 1;
const GATHER = 0.3; // seconds of crouching before an ordinary hop
const AIR = 0.42; // seconds in one
const WAKE = 0.35; // seconds nothing can hurt a new one: a shot that goes on through must not meet the same bunny twice
const NEAR = 5; // units. The young run from you inside this, a whole one jumps at you
const POUNCE = { far: 5.5, rest: [2.6, 3.6] };
const BORED = 40; // seconds a family runs before it is more curious than afraid
const SNIFF = 2.6; // units it comes up to you, and sits
const WIRE = 2.2; // units from one that it lays its ears back

export const bunny = {
  r: SIZES[BIG].r,
  hp: 1,
  weight: 0.6,
  init(W, f) {
    f.size = BIG;
    f.wind = 0; // 0..1, gathering for a hop
    f.leap = 0; // 0..1, through it
    f.fear = 0; // 0..1
    f.pounce = false;
    f.out = 0; // seconds the family has been about
    f.tame = false; // it has stopped running, and comes to look at you
    f.safe = 0;
    f.goal = f.face; // which way the hop goes
    f.wait = W.rand(0.3, 1);
    f.next = W.rand(1.2, 2.4); // seconds until it will next jump at you
    become(f, 'sit');
  },
  hit(W, f, dmg, dir) {
    if (f.ghost || f.safe > 0) return 0;
    f.struck = dir;
    return dmg;
  },
  step(W, f) {
    const p = W.player,
      { rest } = SIZES[f.size];
    f.safe = Math.max(0, f.safe - DT);
    f.next -= DT;
    f.out += DT;
    f.tame = f.out > BORED;
    f.fear += ((wireNear(W, f) && !f.tame ? 1 : 0) - f.fear) * 0.12;
    if (f.mode === 'sit') {
      go(f, 0, 0, 0.3);
      if (f.tame && hyp(p.x - f.x, p.z - f.z) < NEAR) face(f, Math.atan2(p.z - f.z, p.x - f.x), 5);
      f.wait -= DT;
      if (f.wait <= 0) gather(W, f);
    } else if (f.mode === 'wind') {
      const wind = f.pounce ? TELL * W.rules.tell : GATHER;
      go(f, 0, 0, 0.3);
      // It has made up its mind before it goes: that is when to step aside.
      if (f.pounce && f.modeT < wind - 0.2) f.goal = Math.atan2(p.z - f.z, p.x - f.x);
      face(f, f.goal, 9);
      f.wind = Math.min(1, f.modeT / wind);
      if (f.modeT < wind) return;
      become(f, 'leap');
      f.wind = 0;
      const far = f.pounce ? POUNCE.far : SIZES[f.size].far;
      const v = (f.tame && !f.pounce ? clamp(hyp(p.x - f.x, p.z - f.z) - SNIFF, 0.9, far) : far) / AIR;
      f.vx = Math.cos(f.goal) * v;
      f.vz = Math.sin(f.goal) * v;
    } else if (f.mode === 'leap') {
      f.leap = Math.min(1, f.modeT / AIR);
      if (f.pounce && p.mode !== 'dash' && hyp(p.x - f.x, p.z - f.z) < f.r + p.r && hurtPlayer(W, f.x, f.z))
        f.pounce = false;
      if (f.modeT < AIR) return;
      f.leap = 0;
      f.pounce = false;
      f.wait = W.rand(rest[0], rest[1]) * W.rules.rest;
      become(f, 'sit');
    } else {
      // Knocked silly, or off its feet.
      f.wind = f.leap = 0;
      f.pounce = false;
      f.wait = 0.4;
      become(f, 'sit');
    }
  },
  /** Two of the next size down, thrown out to either side of the blow. Not out of a trap: that has all of it. */
  fall(W, f, by) {
    if (!f.size || by === 'chord' || by === 'territory') return;
    const across = f.struck ?? f.face + Math.PI / 2;
    for (const side of [-1, 1]) {
      const a = across + side * 1.2,
        kid = spawnEnemy(W, 'bunny', f.x + Math.cos(a) * 0.1, f.z + Math.sin(a) * 0.1);
      kid.size = f.size - 1;
      kid.r = SIZES[kid.size].r;
      kid.enter = 0;
      kid.ghost = false;
      kid.safe = WAKE;
      kid.out = f.out;
      kid.face = kid.goal = a;
      kid.vx = (Math.cos(a) * kid.r * 5) / AIR;
      kid.vz = (Math.sin(a) * kid.r * 5) / AIR;
      become(kid, 'leap');
    }
  },
};

/** Where to, this time. */
function gather(W, f) {
  const p = W.player,
    at = Math.atan2(p.z - f.z, p.x - f.x),
    near = hyp(p.x - f.x, p.z - f.z) < NEAR;
  f.pounce = f.size === BIG && near && f.next <= 0 && mayStrike(W, 0.9);
  if (f.pounce) {
    f.next = W.rand(POUNCE.rest[0], POUNCE.rest[1]) * W.rules.rest;
    f.goal = at;
  } else if (f.tame) {
    // As near as it dares; and once there, a little way round you, to see the other side.
    const there = hyp(p.x - f.x, p.z - f.z) < SNIFF + 0.8;
    f.goal = at + (there ? (W.rand() < 0.5 ? -1.4 : 1.4) : W.rand(-0.3, 0.3));
  } else {
    const kin = near ? null : nearestKin(W, f);
    f.goal = near
      ? at + Math.PI + W.rand(-0.7, 0.7)
      : (kin ? Math.atan2(kin.z - f.z, kin.x - f.x) : f.face) + W.rand(-1, 1) * (kin ? 0.4 : 1.3);
    // Rabbits don't jump at walls.
    const { d, nx, nz } = rimAt(f.x, f.z),
      in0 = Math.atan2(nz, nx);
    if (d < WALL) f.goal += turn(f.goal, in0) * (near ? 0.55 : 0.85);
  }
  become(f, 'wind');
}
function nearestKin(W, f) {
  let best = null,
    least = Infinity;
  for (const o of W.enemies) {
    if (o === f || o.kind !== 'bunny' || o.dead) continue;
    const d = hyp(o.x - f.x, o.z - f.z);
    if (d < least) [best, least] = [o, d];
  }
  return best;
}
function wireNear(W, f) {
  for (const s of W.strings) if (s.mode === 'set' && nearestOnSegment(f.x, f.z, s.a, s.b).d < f.r + WIRE) return true;
  return false;
}
