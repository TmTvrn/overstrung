// Snake Eyes, the mini boss of the Cutaway: two fuzzy dice off a rear-view mirror, on one cord. They take turns. One rattles, rolls at you,
// comes up with a number, and throws you that many. The other gets dragged along. Shut one in and its twin hauls it out over the wire by
// the cord. But lay a wire between the two and the cord catches on it: both sit down hard, one on either side, and nobody hauls anybody.
// Whoever is left alone is out to throw a six, and with a six it gets the other one back, once. A die that is showing its number can be
// knocked over on to the face underneath: a throw turns a six into a one, and a one into a six.
// A trap round the pair of them only ever costs one. Down to half their dots they stop taking turns, and whoever is left alone rolls twice.
import { hurtPlayer, lands } from '../../combat.js';
import { keepIn, sees, wayTo } from '../../../shared/arena.js';
import { hyp } from '../../../shared/math.js';
import { segmentCrossing } from '../../geometry.js';
import { shoot } from '../../shoot.js';
import { DT } from '../../tuning.js';
import { spawnEnemy } from '../spawn.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';

export const CORD = 6.2; // units of it
const RATTLE = 1.25; // the warning is this many times the usual one
const ROLL = { speed: 11.4, for: 0.72 };
const SHOW = 0.75; // seconds a number is up before it is paid out
const PAY = { speed: 7.8, one: 11, gap: 0.26 }; // units a second; radians between two of them
const FLIP = 0.12; // seconds of showing before it can be knocked: one handful of lead is one knock
const HOP = { speed: 3.6, beat: 0.5 };
const REST = [1.2, 1.9];
const SNAG = 3; // seconds the cord is caught
const WISE = 4.5; // seconds before it will catch again
const OVER = 2.4; // ...and after a trip over one
const HAUL = 0.7; // seconds over the wire
const BACK = 1; // dots on the one that a six brings back
const HALF = 6; // dots between them, out of ten
const LUCK = [1, 6, 3, 5, 2, 4]; // one of each before any comes round again, wherever it begins

const HERE = [0, 0], // the two ends of the cord, this tick
  THERE = [0, 0];

export const dice = {
  r: 1.15,
  hp: 5,
  weight: 1.5,
  rooted: true,
  trapOnly: true,
  flies: f => f.mode === 'haul',
  init(W, f) {
    f.pips = 1; // what is up
    f.luck = Math.floor(W.rand(0, 6));
    f.spin = 0; // radians rolled, the way it is facing
    f.wind = 0; // 0..1
    f.leap = 0; // 0..1, over the wire
    f.mate = 0;
    f.grief = false; // the other one has just gone
    f.back = false; // the pair of them have had their second chance
    f.rung = -1; // when a trap last had it
    f.rolls = 0; // still to come, this turn
    f.stuck = 0; // seconds the cord will still be caught
    f.free = 0; // seconds until the cord can catch again
    f.fromX = f.toX = f.x;
    f.fromZ = f.toZ = f.z;
    f.turn = W.rand() < 0.5 ? -1 : 1;
    f.wait = W.rand(0.8, 1.2);
    for (const o of W.enemies)
      if (o.kind === 'dice' && !o.mate) {
        o.mate = f.id;
        f.mate = o.id;
        f.wait += 1.4;
      }
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost) return 0;
    const o = twin(W, f);
    if (by === 'chord') {
      // Nobody to pull: nobody comes out, and it takes what anybody would.
      if (f.hauled) return 0; // on its way already
      if (o && o.rung === W.t) return 0; // its twin has paid
      f.rung = W.t;
      if (!o && !f.back) return 1; // it has something to live for
      if (!o || f.stuck > 0) return dmg;
      f.hauled = f.hp > 1;
      return 1;
    }
    if (f.mode === 'show') {
      // Over it goes. Opposite faces make seven.
      if (f.modeT < FLIP) return 0;
      f.pips = 7 - f.pips;
      become(f, 'show');
      W.events.push({ type: 'diceflip', enemy: f.id, x: f.x, z: f.z, n: f.pips });
      return 0;
    }
    if (f.mode !== 'snag') become(f, 'reel');
    f.wind = 0;
    f.vx = Math.cos(dir) * 8;
    f.vz = Math.sin(dir) * 8;
    W.events.push({ type: 'dicethud', x: f.x, z: f.z });
    return 0;
  },
  step(W, f) {
    const p = W.player,
      dx = p.x - f.x,
      dz = p.z - f.z,
      at = Math.atan2(dz, dx);
    f.free = Math.max(0, f.free - DT);
    f.stuck = Math.max(0, f.stuck - DT);
    if (f.grief) return bereaved(W, f);
    if (f.hauled && twin(W, f)) return haul(W, f);
    f.hauled = false;
    if (f.mode === 'haul') return over(W, f);
    if (f.mode === 'walk') {
      const d = hyp(dx, dz),
        seen = sees(f.x, f.z, p.x, p.z),
        way = seen ? at + f.turn * (d < 5 ? 2.2 : d > 8 ? 0.4 : 1.4) : wayTo(f.x, f.z, p.x, p.z);
      f.wind = 0;
      face(f, at, 4);
      go(f, way, HOP.speed * Math.max(0, Math.sin((f.modeT / HOP.beat) * Math.PI)), 0.25);
      f.wait -= DT;
      if (f.wait <= 0 && seen && mayStrike(W, twin(W, f) ? 1.5 : 1.1)) {
        const o = twin(W, f);
        become(f, 'aim');
        f.rolls = o ? 0 : 1;
        // Doubles: both at once, and from two sides.
        if (o && o.mode === 'walk' && f.hp + o.hp <= HALF) become(o, 'aim');
      }
    } else if (f.mode === 'aim') {
      const wind = TELL * RATTLE * W.rules.tell * nerves(W, f);
      go(f, 0, 0, 0.3);
      f.wind = Math.min(1, f.modeT / wind);
      if (f.modeT < wind - 0.2) face(f, at, 9);
      if (f.modeT < wind) return;
      become(f, 'roll');
      f.wind = 0;
      f.did = false;
      f.pips = LUCK[f.luck++ % LUCK.length];
      W.events.push({ type: 'diceroll', enemy: f.id, x: f.x, z: f.z, dir: f.face });
    } else if (f.mode === 'roll') {
      const v = ROLL.speed * W.rules.shot * Math.min(1, 2.4 * (1.08 - f.modeT / ROLL.for));
      f.vx = Math.cos(f.face) * v;
      f.vz = Math.sin(f.face) * v;
      f.spin += (v * DT) / f.r;
      if (!f.did && p.mode !== 'dash' && hyp(dx, dz) < f.r + p.r * 0.9) f.did = hurtPlayer(W, f.x, f.z);
      if (f.modeT < ROLL.for) return;
      become(f, 'show');
      W.events.push({ type: 'diceshow', enemy: f.id, x: f.x, z: f.z, n: f.pips });
    } else if (f.mode === 'show') {
      const wait = SHOW * W.rules.tell * nerves(W, f);
      go(f, 0, 0, 0.3);
      face(f, at, 6);
      f.wind = Math.min(1, f.modeT / wait);
      if (f.modeT < wait) return;
      pay(W, f);
      if (f.pips === 6 && !f.back && !twin(W, f)) fetch(W, f);
      f.wind = 0;
      if (f.rolls-- > 0) return become(f, 'aim');
      f.turn *= -1;
      f.wait = W.rand(REST[0], REST[1]) * W.rules.rest * (twin(W, f) ? 1 : 0.7);
      become(f, 'walk');
    } else {
      // Caught by the cord, or bowled over.
      f.wind = 0;
      go(f, 0, 0, 0.1);
      if (f.stuck > 0 || f.modeT < 0.9) return;
      f.wait = Math.max(f.wait, 0.8);
      become(f, 'walk');
    }
  },
  /** The other one is out of there, and has the throw of its life to make. */
  fall(W, f) {
    const o = twin(W, f);
    if (o && !o.back && o.enter <= 0) o.grief = true;
  },
  after(W, f) {
    const o = twin(W, f);
    if (!o || o.id < f.id || o.enter > 0 || f.ghost || o.ghost) return; // once for the pair
    const dx = o.x - f.x,
      dz = o.z - f.z,
      d = hyp(dx, dz) || 1;
    if (!f.free && !o.free) {
      HERE[0] = f.x;
      HERE[1] = f.z;
      THERE[0] = o.x;
      THERE[1] = o.z;
      for (const s of W.strings) {
        if (s.mode !== 'set') continue;
        const at = segmentCrossing(HERE, THERE, s.a, s.b);
        if (!at) continue;
        const [x, z] = at;
        sit(W, f, x, z, dx / d, dz / d);
        sit(W, o, x, z, -dx / d, -dz / d);
        s.amp = 1;
        lands(W, 0.06);
        W.events.push({ type: 'dicesnag', string: s.id, x, z });
        return;
      }
    }
    // The cord only stretches so far, and whoever is rolling does the pulling.
    if (d <= CORD) return;
    const mine = f.mode === 'roll' ? 0.15 : o.mode === 'roll' ? 0.85 : 0.5,
      k = Math.min(0.35, d - CORD) / d;
    f.x += dx * k * mine;
    f.z += dz * k * mine;
    o.x -= dx * k * (1 - mine);
    o.z -= dz * k * (1 - mine);
    keepIn(f);
    keepIn(o);
  },
};

/** Down hard, toward the wire at (x, z), which is (ux, uz) from here. */
function sit(W, f, x, z, ux, uz) {
  const pull = Math.min(8, 2.2 * hyp(x - f.x, z - f.z));
  f.vx = ux * pull;
  f.vz = uz * pull;
  f.stuck = SNAG * W.rules.tell;
  f.free = f.stuck + WISE;
  become(f, 'snag');
}

const twin = (W, f) => {
  for (const o of W.enemies) if (o.id === f.mate && !o.dead) return o;
  return null;
};

/** So much hangs on the one throw that it takes its time over it, which is time to knock it over in. */
const nerves = (W, f) => (f.back || twin(W, f) ? 1 : 1.5);

/** Up and away over whatever is round it, and the next it shows is a six. */
function bereaved(W, f) {
  const p = W.player;
  const spot = { x: p.x > 0 ? -5 : 5, z: W.rand(-2.5, 2.5), r: f.r + 0.3 };
  f.grief = false;
  f.luck = LUCK.indexOf(6);
  f.stuck = f.stun = 0;
  launch(W, f, spot);
}
/** Boxcars. Down comes the other one again, as good as new, or a fifth of it. */
function fetch(W, f) {
  const p = W.player;
  const o = spawnEnemy(W, 'dice', -Math.sign(p.x || 1) * W.rand(3, 6), f.z > 0 ? -2 : 2);
  o.hp = BACK;
  o.mate = f.id;
  f.mate = o.id;
  f.back = o.back = true;
  W.events.push({ type: 'dicetwin', enemy: f.id, x: o.x, z: o.z });
}
/** That many, abreast. A one is a single hard one, straight at you. */
function pay(W, f) {
  const n = f.pips,
    v = (n === 1 ? PAY.one : PAY.speed) * W.rules.shot;
  for (let i = 0; i < n; i++) {
    const a = f.face + (i - (n - 1) / 2) * PAY.gap;
    shoot(W, f.x + Math.cos(a) * f.r, f.z + Math.sin(a) * f.r, a, v, { from: f.id });
  }
  W.events.push({ type: 'spit', enemy: f.id, kind: 'dice', ammo: 'lead', x: f.x, z: f.z, dir: f.face });
}

/** Out by the cord, to the far side of its twin. */
function haul(W, f) {
  f.hauled = false;
  const o = twin(W, f),
    d = hyp(o.x - f.x, o.z - f.z) || 1,
    spot = { x: o.x + ((o.x - f.x) / d) * 3.6, z: o.z + ((o.z - f.z) / d) * 3.6, r: f.r + 0.3 };
  launch(W, f, spot);
}
function launch(W, f, spot) {
  keepIn(spot);
  f.fromX = f.x;
  f.fromZ = f.z;
  f.toX = spot.x;
  f.toZ = spot.z;
  f.vx = f.vz = 0;
  f.ghost = true;
  become(f, 'haul');
  W.events.push({ type: 'vault', enemy: f.id, x: f.x, z: f.z, hp: f.hp });
}
function over(W, f) {
  f.leap = Math.min(1, f.modeT / HAUL);
  f.x = f.fromX + (f.toX - f.fromX) * f.leap;
  f.z = f.fromZ + (f.toZ - f.fromZ) * f.leap;
  f.vx = f.vz = 0;
  if (f.leap < 1) return;
  f.leap = 0;
  f.ghost = false;
  f.wait = twin(W, f) ? 1.4 : 0.2;
  // The cord went over with it. It takes a new wire to catch it, or a while.
  f.free = OVER;
  // Alone, it is on its feet and rattling before it has stopped bouncing.
  if (!twin(W, f) && !f.back) f.rolls = 0;
  become(f, twin(W, f) || f.back ? 'reel' : 'aim');
  W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 9, heavy: true });
}
