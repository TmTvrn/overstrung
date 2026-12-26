// The Umbrella. Oiled paper on bamboo, one eye, one foot. Shut, it hops straight over any wire you string. Open, it is another matter: it
// whirls, flings off the rain in two long curls, and comes at you on its rim, and whatever wall it runs along steers it. Meet a wire or the
// end of a wall and it blows inside out, and an umbrella inside out can only sit and be embarrassed. The narrow end is the place for that: every
// wall there leads into it. With a tear in it, it takes to the air as well, and rains on you from above; its shadow says where it will come down, and
// a wire under that is the end of it. Catch its rain and throw it back, and the splash shoves it wherever you want it.
import { hurtPlayer, lands } from '../../combat.js';
import { sees, wayTo } from '../../../shared/arena.js';
import { clamp, hyp, lerp } from '../../../shared/math.js';
import { AMMO } from '../../ammo.js';
import { shoot } from '../../shoot.js';
import { isTaut, nearestOnString, stringOf } from '../../strings/wire.js';
import { DT } from '../../tuning.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';
import { leapTo, leaping } from '../leap.js';
import { ENEMIES } from '../registry.js';

const SIZE = [0.95, 1.95]; // shut, and open
const HOP = { speed: 6.4, beat: 0.5 };
const WHIRL = { for: 1.45, every: 0.13, turn: 2.6, speed: 7.2 };
const RIDE = { tell: 0.48, speed: 14, for: 1.8 };
const OUT = { blade: 2.7, handle: 4.2 }; // seconds inside out: in the open, and in the narrow end
const HANDLE = -4.6; // left of this is the narrow end
const HEAD_ON = 0.72; // how squarely it must meet a wall to be stopped by it
const REST = [1.15, 1.7];
const LEAP = 1.5; // it comes down slowly, as umbrellas do
const FLOAT = { up: 0.55, for: 2.9, speed: 4, every: 0.5, hang: 0.7, fall: 0.22, drops: 5 }; // seconds; units a second
const SPLASH = { shove: 13, reach: 2.2 };

export const kasa = {
  r: SIZE[0],
  hp: 3,
  weight: 1.6,
  rooted: true,
  trapOnly: true,
  flies: f => f.mode === 'hop' || f.mode === 'vault' || f.high > 0,
  init(W, f) {
    f.open = 0; // 0..1
    f.wind = 0;
    f.leap = 0;
    f.high = 0; // 0..1, over your head
    f.floats = false; // it is this one's turn
    f.fromX = f.toX = f.x;
    f.fromZ = f.toZ = f.z;
    f.flung = 0; // drops thrown in this whirl
    f.start = 0; // where its curls began
    f.rides = 0; // still to come
    f.stuck = OUT.blade; // seconds it will be inside out
    f.lost = false;
    f.turn = 1;
    f.wait = 1.6;
    become(f, 'hop');
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost || f.lost) return 0;
    if (by === 'chord') {
      // Caught the right way out, it only turns inside out. Caught like that already, or rung again, it loses some paper.
      if (f.mode !== 'flipped' && f.mode !== 'reel') {
        f.open = 1;
        f.rides = 0;
        flip(W, f);
        return 0;
      }
      f.lost = f.hp > 1;
      return 1;
    }
    const push = f.mode === 'flipped' ? 8 : 3;
    f.vx += Math.cos(dir) * push;
    f.vz += Math.sin(dir) * push;
    W.events.push({ type: 'kasaPat', enemy: f.id, x: f.x, z: f.z, dir });
    return 0;
  },
  step(W, f) {
    const p = W.player,
      dx = p.x - f.x,
      dz = p.z - f.z,
      d = hyp(dx, dz),
      at = Math.atan2(dz, dx);
    if (f.lost) {
      f.lost = false;
      leapTo(W, f, f.x < 0 ? 7.5 : 1, W.rand(-3, 3));
      f.open = 1;
      return;
    }
    if (f.mode === 'vault') {
      if (!leaping(W, f, LEAP)) return;
      become(f, 'hop');
      f.wait = 0.8 * W.rules.rest;
      return;
    }
    f.r = lerp(SIZE[0], SIZE[1], f.open);
    if (f.mode === 'hop') {
      f.open = Math.max(0, f.open - DT * 5);
      f.wind = 0;
      face(f, at, 5);
      const seen = sees(f.x, f.z, p.x, p.z),
        up = Math.sin(((f.modeT / HOP.beat) % 1) * Math.PI);
      go(f, seen ? at + f.turn * (d > 8 ? 0.4 : d < 5.5 ? 2.5 : 1.5) : wayTo(f.x, f.z, p.x, p.z), HOP.speed * up, 0.3);
      f.wait -= DT;
      if (f.wait > 0 || !seen || d < 3 || !mayStrike(W, 1.5)) return;
      f.rides = f.hp > 1 ? 1 : 2;
      f.floats = f.hp < kasa.hp && !f.floats;
      f.turn *= -1;
      become(f, 'aim');
    } else if (f.mode === 'aim') {
      const wind = TELL * 1.2 * W.rules.tell;
      go(f, 0, 0, 0.25);
      face(f, at, 6);
      f.wind = Math.min(1, f.modeT / wind);
      f.open = f.wind ** 2;
      if (f.modeT < wind) return;
      if (f.floats) return rise(W, f);
      become(f, 'whirl');
      f.flung = 0;
      f.start = at + 0.5;
      W.events.push({ type: 'kasaWhirl', enemy: f.id, x: f.x, z: f.z });
    } else if (f.mode === 'float') drift(W, f, at, d);
    else if (f.mode === 'whirl') {
      f.open = 1;
      f.wind = 0;
      go(f, at, 1.2, 0.05);
      face(f, at, 6);
      while (f.flung * WHIRL.every < f.modeT) rain(W, f);
      if (f.modeT >= WHIRL.for) become(f, 'lean');
    } else if (f.mode === 'lean') {
      const wind = RIDE.tell * W.rules.tell;
      go(f, at + Math.PI, 1.5, 0.2);
      if (f.modeT < wind - 0.15) face(f, at, 9);
      f.wind = Math.min(1, f.modeT / wind);
      if (f.modeT < wind) return;
      become(f, 'ride');
      f.rides--;
      W.events.push({ type: 'kasaRide', enemy: f.id, x: f.x, z: f.z, dir: f.face });
    } else if (f.mode === 'ride') {
      const v = RIDE.speed * W.rules.shot ** 0.5;
      f.vx = Math.cos(f.face) * v;
      f.vz = Math.sin(f.face) * v;
      if (p.mode !== 'dash' && d < f.r + p.r * 0.6 && hurtPlayer(W, f.x, f.z)) return shut(W, f);
      if (f.modeT >= RIDE.for) shut(W, f);
    } else {
      // Inside out.
      go(f, 0, 0, 0.035);
      f.wind = 0;
      if (f.modeT < f.stuck) return;
      shut(W, f);
    }
  },
  after(W, f, rim) {
    if (f.mode !== 'ride') return;
    const s = f.leans && stringOf(W, f.leans);
    if (s) {
      if (!s.old) s.wear += 0.4;
      s.amp = 1;
      return flip(W, f);
    }
    if (!rim) return;
    // Square on, that is that. At a slant the wall only shows it the way.
    const into = -(Math.cos(f.face) * rim.nx + Math.sin(f.face) * rim.nz);
    if (into > HEAD_ON) return flip(W, f);
    if (into <= 0) return;
    const x = Math.cos(f.face) + rim.nx * into * 1.02,
      z = Math.sin(f.face) + rim.nz * into * 1.02;
    f.face = Math.atan2(z, x);
    if (W.tick % 5 === 0)
      W.events.push({ type: 'kasaScrape', x: f.x - rim.nx * f.r, z: f.z - rim.nz * f.r, dir: f.face });
  },
};

/** Up on the draught, over any wire, and after you: it is only ever as quick as you are. */
function rise(W, f) {
  f.wind = 0;
  f.flung = 0;
  f.start = W.rand(0, 6);
  f.ghost = true;
  become(f, 'float');
  W.events.push({ type: 'kasaFloat', enemy: f.id, x: f.x, z: f.z });
}
function drift(W, f, at, d) {
  const p = W.player,
    hang = FLOAT.up + FLOAT.for,
    fall = hang + FLOAT.hang * W.rules.tell,
    t = f.modeT;
  f.open = 1;
  if (t < fall) {
    f.high = Math.min(1, t / FLOAT.up);
    const chase = t < hang ? FLOAT.speed * Math.min(1, d / 2) : 0;
    go(f, at, chase, t < hang ? 0.06 : 0.3);
    f.wind = clamp((t - hang) / (fall - hang)); // it holds still, and that is the warning
    if (t < FLOAT.up || t > hang || t < FLOAT.up + f.flung * FLOAT.every) return;
    const a = f.start + f.flung * 2.4;
    f.flung++;
    shoot(W, f.x + Math.cos(a) * 1.2, f.z + Math.sin(a) * 1.2, a, WHIRL.speed * 0.6 * W.rules.shot, {
      from: f.id,
      ammo: 'drop',
    });
    return;
  }
  f.vx = f.vz = 0;
  f.high = Math.max(0, 1 - (t - fall) / FLOAT.fall);
  if (f.high > 0) return;
  f.wind = 0;
  f.ghost = false;
  f.rides = 0;
  W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 12, heavy: true });
  for (const s of W.strings) {
    if (!isTaut(s)) continue;
    const n = nearestOnString(f.x, f.z, s);
    if (n.d > f.r * 0.8) continue;
    s.amp = 1;
    s.at = n.t;
    if (!s.old && s.mode === 'set') s.wear += 0.34;
    return flip(W, f);
  }
  if (p.mode !== 'dash' && d < f.r + p.r * 0.4) hurtPlayer(W, f.x, f.z);
  for (let i = 0; i < FLOAT.drops; i++) {
    const a = f.start + (i / FLOAT.drops) * Math.PI * 2;
    shoot(W, f.x + Math.cos(a) * f.r, f.z + Math.sin(a) * f.r, a, WHIRL.speed * 0.8 * W.rules.shot, {
      from: f.id,
      ammo: 'drop',
    });
  }
  shut(W, f);
}

function rain(W, f) {
  const arms = f.hp === 1 ? 3 : 2;
  for (let i = 0; i < arms; i++) {
    const a = f.start + f.flung * WHIRL.every * WHIRL.turn + (i / arms) * Math.PI * 2;
    shoot(W, f.x + Math.cos(a) * f.r, f.z + Math.sin(a) * f.r, a, WHIRL.speed * W.rules.shot, {
      from: f.id,
      ammo: 'drop',
    });
  }
  f.flung++;
}
/** Every rib the wrong way, with a noise like a sail. */
export function flip(W, f) {
  f.vx = -Math.cos(f.face) * 2.5;
  f.vz = -Math.sin(f.face) * 2.5;
  f.stuck = f.x < HANDLE ? OUT.handle : OUT.blade;
  become(f, 'flipped');
  lands(W, 0.06);
  W.events.push({ type: 'kasaFlip', enemy: f.id, x: f.x, z: f.z, dir: f.face });
}
function shut(W, f) {
  if (f.rides > 0) return become(f, 'lean');
  become(f, 'hop');
  f.wait = W.rand(REST[0], REST[1]) * W.rules.rest;
}

/** Rain, thrown back. It hurts no more than lead does, but it takes everybody standing there off their feet. */
AMMO.drop = {
  hit(W, q, first, dir) {
    for (const f of W.enemies) {
      if (f.dead || f.ghost || ENEMIES[f.kind].fixed) continue;
      if (f !== first && hyp(f.x - q.x, f.z - q.z) > SPLASH.reach + f.r) continue;
      const k = SPLASH.shove / Math.max(1, ENEMIES[f.kind].weight ** 0.5);
      f.vx = Math.cos(dir) * k;
      f.vz = Math.sin(dir) * k;
    }
    W.events.push({ type: 'dropSplash', x: q.x, z: q.z, dir });
  },
};
