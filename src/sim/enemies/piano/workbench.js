// A sideways roll, a lane to stand in, and a bell that needs ringing twice.
import { hyp, turn } from '../../../shared/math.js';
import { sees, wayTo } from '../../../shared/arena.js';
import { shoot } from '../../shots.js';
import { DT } from '../../tuning.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';
import { leapTo, leaping } from '../leap.js';
import { spawnEnemy } from '../spawn.js';

const DAZED = 0.15; // seconds, and then it is off, before you can ring the trap again
const HOP = 0.75; // seconds in the air, over the wire
const STAFF = ['thimble', 'bobbin']; // who comes when the bell is rung
const AGAIN = 0.58; // from the Conductor's bolt to the next pair, in the second movement

function init(W, f) {
  f.turn = f.x < 0 ? 1 : -1;
  f.wait = W.rand(0.85, 1.35);
  f.wind = 0;
  f.second = false;
  f.clapper = false;
  f.movement = 0; // the Conductor's: 1 once it has been shut in, and has thrown away the slow one
  f.repeats = 0;
  f.due = ''; // what the trap has just made it do
}

function hit(W, f, dmg, dir, by) {
  if (f.ghost) return 0;
  if (by === 'chord' && f.kind === 'bell') {
    // It has been rung. So it rings.
    if (!f.movement && dmg < f.hp) {
      f.movement = 1;
      f.due = 'service';
      f.stun = DAZED;
    }
    return dmg;
  }
  if (f.champion && !f.movement && (by === 'chord' ? dmg * 2 : dmg) >= f.hp) {
    f.movement = 1;
    f.due = 'movement';
    f.stun = DAZED;
    return f.hp - 0.5;
  }
  if (by === 'chord') return dmg * 2;
  // Knock the bell into a corner. Its skirt takes the blow and saves the clapper.
  if (f.mode !== 'reel') {
    const push = f.kind === 'bell' ? 6 : 8;
    f.vx = Math.cos(dir) * push;
    f.vz = Math.sin(dir) * push;
    if (f.kind === 'bell') W.events.push({ type: 'bump', x: f.x, z: f.z, heavy: true, speed: 9 });
    become(f, 'reel');
    f.wind = 0;
  }
  return f.kind === 'bell' ? 0 : dmg;
}

// A bobbin runs across your line of fire. It must stop to unwind, and rolls back
// the other way after the second tooth. Both shots follow the same sight line.
function orbit(f, at, d) {
  const angle = d < 5 ? 2.38 : d > 9 ? 0.8 : Math.PI / 2;
  go(f, at + f.turn * angle, 4.7, 0.16);
}

// The tuning fork backs straight away. Its two tines leave the middle clear.
function retreat(f, at, d) {
  go(f, at, d < 7 ? -2.5 : d > 10 ? 2.1 : 0);
}

// Heavy enough to make for the rim under its own recoil. After the first
// trap, it sits still long enough to dash across the wire and ring it again.
function march(f, at, d) {
  go(f, at + 0.4 * f.turn, d > 6 ? 1.65 : -1.2, 0.06);
}

function fire(W, f) {
  const c = Math.cos(f.face);
  const s = Math.sin(f.face);
  const x = f.x + c * f.r;
  const z = f.z + s * f.r;
  const speed = W.rules.shot;
  if (f.kind === 'fork' && f.second) {
    shoot(W, x, z, f.face, 10 * speed, { from: f.id, ammo: 'bolt' });
  } else if (f.kind === 'fork') {
    for (const side of [-1, 1]) {
      shoot(W, x - s * side * 1.13, z + c * side * 1.13, f.face, 10 * speed, { from: f.id, ammo: 'bolt' });
    }
  } else if (f.kind === 'bobbin') {
    shoot(W, x, z, f.face, 8.5 * speed, { from: f.id, ammo: 'gear' });
  } else if (f.clapper) {
    shoot(W, x, z, f.face, 10 * speed, { from: f.id, ammo: 'bolt' });
  } else {
    for (let i = -2; i <= 2; i++) {
      const a = f.face + 0.38 * i;
      shoot(W, f.x + Math.cos(a) * f.r, f.z + Math.sin(a) * f.r, a, 6.4 * speed, { from: f.id });
    }
  }
  const ammo = f.kind === 'bobbin' ? 'gear' : f.kind === 'fork' || f.clapper ? 'bolt' : 'lead';
  W.events.push({ type: 'spit', enemy: f.id, kind: f.kind, ammo, x, z, dir: f.face });
  const recoil = f.kind === 'bell' ? 5.6 : 2;
  f.vx -= c * recoil;
  f.vz -= s * recoil;
}

/** Out over the wire to the emptier end of the floor, and whatever goes with that. */
function start(W, f) {
  const says = f.due;
  f.due = '';
  f.wind = f.pinch = 0;
  if (says === 'movement') f.hp = f.maxHp;
  leapTo(W, f, f.x > 0 ? -5 : 5, f.z > 0 ? -2.5 : 2.5);
  W.events.push({ type: says, enemy: f.id, x: f.x, z: f.z });
  if (says !== 'service') return;
  for (let i = 0; i < STAFF.length; i++) spawnEnemy(W, STAFF[i], (i ? 4 : -4) * W.rand(0.8, 1.2), W.rand(-4, -2));
}

function step(W, f) {
  if (f.due) return start(W, f);
  if (f.mode === 'vault') {
    if (!leaping(W, f, HOP)) return;
    f.wait = 0.9;
    f.second = false;
    return become(f, 'walk');
  }
  const boss = f.kind === 'bell';
  const double = f.kind === 'fork' && f.champion;
  if (f.mode === 'reel') {
    f.wind = 0;
    go(f, 0, 0, 0.055);
    if (f.modeT > (boss && f.hp < f.maxHp ? 2.2 : 0.8)) {
      f.wait = 0.7;
      become(f, 'walk');
    }
    return;
  }
  const dx = W.player.x - f.x;
  const dz = W.player.z - f.z;
  const at = Math.atan2(dz, dx);
  if (f.mode === 'walk') {
    const d = hyp(dx, dz);
    const seen = sees(f.x, f.z, W.player.x, W.player.z);
    face(f, at, boss ? 2.5 : 5);
    if (!seen) go(f, wayTo(f.x, f.z, W.player.x, W.player.z), boss ? 1.65 : 3, 0.1);
    else if (boss) march(f, at, d);
    else if (f.kind === 'fork') retreat(f, at, d);
    else orbit(f, at, d);
    f.wait -= DT;
    const gap = double ? 1.65 : boss ? 1.2 : 0.85;
    if (f.wait <= 0 && seen && d > f.r + 1.7 && Math.abs(turn(f.face, at)) < 0.25 && mayStrike(W, gap)) {
      if (double) f.pinch = 0;
      f.repeats = f.movement;
      become(f, 'aim');
      f.second = false;
    }
  } else if (f.mode === 'aim') {
    go(f, 0, 0, 0.25);
    const wind = (TELL + (boss ? 0.2 : 0) - (double && f.movement ? 0.12 : 0)) * W.rules.tell;
    f.wind = Math.min(1, f.modeT / wind);
    if (f.modeT < wind - 0.22) face(f, at, 5);
    if (f.modeT >= wind) {
      become(f, 'spit');
      fire(W, f);
    }
  } else {
    go(f, 0, 0, boss ? 0.065 : 0.14);
    f.wind = Math.max(0, 1 - f.modeT * 4);
    if (f.kind === 'bobbin' && !f.second && f.modeT >= 0.29) {
      f.second = true;
      fire(W, f);
    }
    // The fork closes on the gap. No further tracking once the first pair
    // leaves, so a sidestep into either spent lane beats the delayed bolt.
    const delay = double ? 0.86 * W.rules.tell : 0;
    if (double) {
      if (!f.second && f.modeT >= delay) {
        f.second = true;
        fire(W, f);
      }
      f.pinch = f.second ? Math.max(0, 1 - (f.modeT - delay) * 4) : Math.min(1, f.modeT / (delay - 0.14));
    }
    // The second movement is marked da capo: the same two bars, straight away, at wherever you have got to.
    if (double && f.second && f.repeats && f.modeT > delay + 0.2) {
      face(f, at, 6);
      f.wind = Math.min(1, (f.modeT - delay - 0.2) / (AGAIN - 0.2));
      if (f.modeT < delay + AGAIN * W.rules.tell) return;
      f.repeats--;
      f.second = false;
      become(f, 'spit');
      fire(W, f);
      return;
    }
    if (f.modeT > delay + 0.62) {
      become(f, 'walk');
      f.turn *= -1;
      if (boss) f.clapper = !f.clapper;
      f.wait = (boss ? 1.05 : 1.65) * W.rules.rest;
    }
  }
}

export const bobbin = { r: 0.86, hp: 3, weight: 0.85, init, hit, step };
export const fork = { r: 1.05, hp: 4, weight: 1.2, init, hit, step };
export const bell = { r: 1.42, hp: 3, weight: 3, trapOnly: true, init, hit, step };
