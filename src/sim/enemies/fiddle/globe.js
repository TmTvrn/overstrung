// The Globe, mini boss of the Bouts: a snow globe with a cabin in it, and somebody who will not have the place disturbed. It knows one trick, and
// it is yours: it shuts things in. Shaken, it snows on the whole floor, and nobody's feet are their own. Then it lifts its glass off, looks for you
// with it, and brings it down.
//   Under the glass, dash: it goes over on its side, and the Globe has to come and get it. Or let it come down on a wire, and it tips by itself.
//   While its glass is off it is only a cabin on a plinth, and cold. That is when to shut it in. With it on, a trap costs it a crack and no more.
//   Half gone, somebody comes out of the scene to help; and near the end it tries twice running.
import { hurtPlayer } from '../../combat.js';
import { keepIn, sees, wayTo } from '../../../shared/arena.js';
import { clamp, hyp } from '../../../shared/math.js';
import { shoot } from '../../shots.js';
import { DT } from '../../tuning.js';
import { isTaut, nearestOnString } from '../../strings/wire.js';
import { TELL, become, face, go, lands, mayStrike } from '../behaviour.js';
import { glide, spill } from './icicle.js';
import { leapTo, leaping } from '../leap.js';
import { spawnEnemy } from '../spawn.js';

export const DOME = 1.75; // how much floor the glass covers, units from its middle
const WALK = 2.7;
const SHAKE = 1.35; // the warning, against the usual one
const SNOW = { for: 5.2, arms: 2, gap: 0.3, speed: 5.6, turn: 0.36, grip: 0.1 };
const LIFT = 0.85;
const SEEK = { for: 1.05, speed: 8.4, still: 0.42, fall: 0.16 }; // over the floor with it: seconds, units a second, and how long it hangs still before it drops
const HELD = 1.5; // seconds you have, once it is over you
const OFF = { empty: 2.7, over: 4.6 }; // seconds before it has its glass back: set down for nothing, and lying on its side
const COLD = 3.4; // units a second it runs about at, without
const REST = [1.1, 1.8];
const LEAP = 0.95;
const ENDS = [-8.4, 8];
const HALF = 4;
const LATE = 2;

export const globe = {
  r: 1.45,
  hp: 6,
  weight: 4,
  steady: true,
  trapOnly: true,
  cold: true,
  flies: f => f.mode === 'vault',
  alone: f => f.mode === 'seek' || f.mode === 'lift',
  init(W, f) {
    f.lid = 'on'; // 'on', 'up' (over the floor), 'down' (standing on it), 'tipped' (on its side), 'home' (on its way back)
    f.lidX = f.x;
    f.lidZ = f.z;
    f.lidT = 0; // seconds of that
    f.lidH = 0; // 0..1, how far up
    f.jar = false; // you are in it
    f.wind = 0; // 0..1
    f.snow = 0; // seconds of it left
    f.twirl = 0;
    f.flakes = 0;
    f.leap = 0;
    f.cracks = 0;
    f.lost = false;
    f.guest = false;
    f.again = false;
    f.next = 'shake';
    f.feet = { vx: 0.5, vz: 0.5, on: false }; // yours, while it snows
    f.turn = W.rand() < 0.5 ? -1 : 1;
    f.wait = 1.5;
  },
  hit(W, f, dmg, dir, by) {
    f.stun = 0;
    if (f.ghost || f.lost) return 0;
    if (by === 'chord') {
      f.lost = true;
      if (bare(f)) return 2;
      f.cracks++;
      W.events.push({ type: 'globecrack', enemy: f.id, x: f.x, z: f.z });
      return 1;
    }
    f.vx += Math.cos(dir) * 5;
    f.vz += Math.sin(dir) * 5;
    W.events.push({ type: 'globeknock', enemy: f.id, x: f.x, z: f.z });
    return 0;
  },
  /** Ice on glass: it stands there and creaks. */
  chill(W, f, long) {
    f.wind = 0;
    if (f.mode === 'shake') become(f, 'walk');
    f.cold = W.t + long * 0.6;
  },
  step(W, f) {
    snowing(W, f);
    glass(W, f);
    if (f.lost) return flyOff(W, f);
    if (f.mode === 'vault') {
      if (!leaping(W, f, LEAP)) return;
      rested(W, f, 0.6);
      if (f.hp <= HALF && !f.guest) {
        f.guest = true;
        const kid = spawnEnemy(W, 'snowman', f.x * 0.55, f.z < 0 ? 2.5 : -2.5);
        keepIn(kid);
        W.events.push({ type: 'globeguest', enemy: f.id, x: f.x, z: f.z });
      }
      return;
    }
    if (f.cold > W.t) return go(f, 0, 0, 0.3);
    MIND[f.mode]?.(W, f, Math.atan2(W.player.z - f.z, W.player.x - f.x));
  },
};
const bare = f => f.lid !== 'on';
const setLid = (f, lid) => {
  f.lid = lid;
  f.lidT = 0;
};
function rested(W, f, k = 1) {
  f.wind = 0;
  f.turn *= -1;
  f.wait = W.rand(REST[0], REST[1]) * W.rules.rest * k;
  become(f, 'walk');
}

const MIND = {
  walk(W, f, at) {
    const p = W.player,
      d = hyp(p.x - f.x, p.z - f.z),
      seen = sees(f.x, f.z, p.x, p.z),
      way = seen ? at + f.turn * (d < 5 ? 2.3 : d > 8 ? 0.4 : 1.45) : wayTo(f.x, f.z, p.x, p.z);
    f.wind = 0;
    face(f, at, 3);
    go(f, way, WALK * (0.6 + 0.4 * Math.sin(f.modeT * 6)), 0.08);
    f.wait -= DT;
    if (f.wait > 0 || !mayStrike(W, 1.2)) return;
    f.again = f.hp <= LATE;
    become(f, f.next);
    f.next = f.next === 'shake' ? 'lift' : f.hp > HALF && W.rand() < 0.4 ? 'lift' : 'shake';
  },
  /** One way, and the other, and the other. */
  shake(W, f, at) {
    const wind = TELL * SHAKE * W.rules.tell;
    go(f, 0, 0, 0.2);
    face(f, at, 3);
    f.wind = Math.min(1, f.modeT / wind);
    if (f.modeT < wind) return;
    f.snow = SNOW.for;
    f.flakes = 0;
    f.twirl = at + Math.PI / SNOW.arms; // it begins where you are not
    f.feet.on = false;
    W.events.push({ type: 'globesnow', enemy: f.id, x: f.x, z: f.z });
    rested(W, f);
    f.wait += SNOW.for * 0.45;
  },
  lift(W, f, at) {
    const wind = TELL * LIFT * W.rules.tell;
    go(f, 0, 0, 0.2);
    face(f, at, 5);
    f.wind = Math.min(1, f.modeT / wind);
    if (f.modeT < wind) return;
    f.wind = 0;
    f.lidX = f.x;
    f.lidZ = f.z;
    setLid(f, 'up');
    become(f, 'shiver');
    W.events.push({ type: 'globelift', enemy: f.id, x: f.x, z: f.z });
  },
  /** Nothing on, and the door open. It keeps out of your way, and rubs its walls. */
  shiver(W, f, at) {
    const p = W.player,
      d = hyp(p.x - f.x, p.z - f.z),
      pull = f.lid === 'home' || d > 8 ? 0 : 1;
    // Away from you, but not into a wall and along it for ever.
    const x = Math.cos(at + Math.PI) * pull - f.x * 0.07,
      z = Math.sin(at + Math.PI) * pull - f.z * 0.12;
    face(f, at, 5);
    go(f, Math.atan2(z, x), COLD * pull * (0.55 + 0.45 * Math.sin(f.modeT * 5)), 0.1);
    if (f.lid === 'on') rested(W, f);
  },
  reel(W, f) {
    become(f, f.lid === 'on' ? 'walk' : 'shiver');
  },
};

/** Up and over: whichever it was, its glass goes with it. */
function flyOff(W, f) {
  f.lost = false;
  f.wind = 0;
  if (f.jar) f.jar = false;
  setLid(f, 'on');
  leapTo(W, f, ENDS[f.x < 0 ? 1 : 0], W.rand(-2, 2));
}

// ── the glass ───────────────────────────────────────────────
function glass(W, f) {
  const p = W.player;
  f.lidT += DT;
  if (f.lid === 'on') {
    f.lidX = f.x;
    f.lidZ = f.z;
    f.lidH = Math.max(0, f.lidH - DT * 4);
    f.jar = false;
  } else if (f.lid === 'up') {
    const long = SEEK.for * W.rules.tell,
      left = long + SEEK.still * W.rules.tell - f.lidT,
      dx = p.x - f.lidX,
      dz = p.z - f.lidZ,
      d = hyp(dx, dz) || 1;
    f.lidH = Math.min(1, f.lidT * 3) * clamp(left / SEEK.fall);
    if (f.lidT < long) {
      const far = Math.min(d, SEEK.speed * DT);
      f.lidX += (dx / d) * far;
      f.lidZ += (dz / d) * far;
    }
    if (left <= 0) bringDown(W, f);
  } else if (f.lid === 'down') {
    f.lidH = 0;
    if (f.jar) return holding(W, f);
    if (f.lidT > OFF.empty) sendHome(W, f);
  } else if (f.lid === 'tipped') {
    f.lidH = 0;
    if (f.lidT > OFF.over) sendHome(W, f);
  } else {
    const dx = f.x - f.lidX,
      dz = f.z - f.lidZ,
      d = hyp(dx, dz),
      far = 15 * DT;
    f.lidH = Math.min(0.5, f.lidH + DT * 2);
    if (d > far) {
      f.lidX += (dx / d) * far;
      f.lidZ += (dz / d) * far;
      return;
    }
    setLid(f, 'on');
    W.events.push({ type: 'globeshut', enemy: f.id, x: f.x, z: f.z });
  }
}
function sendHome(W, f) {
  if (f.again && f.mode === 'shiver') {
    // Once more, from where it stands.
    f.again = false;
    setLid(f, 'up');
    return void W.events.push({ type: 'globelift', enemy: f.id, x: f.lidX, z: f.lidZ });
  }
  setLid(f, 'home');
}
function tip(W, f) {
  f.jar = false;
  setLid(f, 'tipped');
  W.events.push({ type: 'globetip', enemy: f.id, x: f.lidX, z: f.lidZ });
}
function bringDown(W, f) {
  const p = W.player;
  W.events.push({ type: 'globedown', enemy: f.id, x: f.lidX, z: f.lidZ });
  for (const s of W.strings) {
    if (!isTaut(s) || nearestOnString(f.lidX, f.lidZ, s).d > DOME * 0.8) continue;
    s.amp = 1;
    if (s.mode === 'set' && !s.old) s.wear += 0.34;
    lands(W, 0.07);
    return tip(W, f);
  }
  setLid(f, 'down');
  for (const o of W.enemies)
    if (o !== f && !o.dead && !o.ghost && hyp(o.x - f.lidX, o.z - f.lidZ) < DOME) o.stun = Math.max(o.stun, OFF.empty);
  if (p.mode === 'dash' || hyp(p.x - f.lidX, p.z - f.lidZ) > DOME) return;
  f.jar = true;
  lands(W, 0.06);
  W.events.push({ type: 'globejar', enemy: f.id, x: f.lidX, z: f.lidZ });
}
/** You, for once. */
function holding(W, f) {
  const p = W.player,
    dx = p.x - f.lidX,
    dz = p.z - f.lidZ,
    d = hyp(dx, dz) || 1,
    room = DOME - p.r * 0.8;
  if (p.mode === 'dash') {
    lands(W, 0.05);
    return tip(W, f);
  }
  if (d > room) {
    p.x = f.lidX + (dx / d) * room;
    p.z = f.lidZ + (dz / d) * room;
  }
  if (f.lidT < HELD * W.rules.tell) return;
  hurtPlayer(W, f.lidX, f.lidZ);
  f.jar = false;
  setLid(f, 'home');
}

// ── the snow ────────────────────────────────────────────────
function snowing(W, f) {
  if (f.snow <= 0) return;
  f.snow -= DT;
  glide(W.player, f.feet, SNOW.grip);
  f.twirl += SNOW.turn * DT * f.turn;
  f.flakes -= DT;
  if (f.flakes > 0 || f.snow < 0.8 || f.ghost) return;
  f.flakes = SNOW.gap;
  const x = bare(f) && f.lid !== 'home' ? f.x : f.lidX,
    z = bare(f) && f.lid !== 'home' ? f.z : f.lidZ;
  for (let i = 0; i < SNOW.arms; i++) {
    const a = f.twirl + (i / SNOW.arms) * Math.PI * 2;
    shoot(W, x + Math.cos(a) * f.r, z + Math.sin(a) * f.r, a, SNOW.speed * W.rules.shot, {
      from: f.id,
      ammo: 'flake',
      r: 0.26,
    });
  }
}
/** What was in it goes everywhere, and freezes. */
globe.fall = (W, f) => spill(W, f.x, f.z, 3.2, 7);
