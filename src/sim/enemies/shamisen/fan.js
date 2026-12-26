// The Fan. Shut, it struts about sidelong and jabs at whoever comes close. Open, it is a gale: what you throw at it turns round in the air
// and comes home, you are blown along the floor, wires sway, and three hairpins ride in on it. But wind stops at a wire. Behind one it
// can't blow at you at all, and a wire in your hands is something to hold on to. When it has blown itself out it hangs there gasping.
// The champion is the Leading Lady. She blows, and is up on her own wind and over your head, and blows again from behind you.
import { hurtPlayer } from '../../combat.js';
import { keepIn, sees, wayTo } from '../../../shared/arena.js';
import { clamp, hyp, turn } from '../../../shared/math.js';
import { soundRun } from '../../../shared/shelter.js';
import { shoot } from '../../shots.js';
import { isTaut, nearestOnString, stringOf } from '../../strings/wire.js';
import { DT } from '../../tuning.js';
import { gift } from '../../charms.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';
import { leapTo, leaping } from '../leap.js';

export const GALE = { wide: 0.56, reach: 11.5, you: 7.5, turn: 0.95, sway: 0.34, for: 1.35 };
//   wide, reach  radians either side of where it faces, and how far
//   you          units a second it blows you, close to
//   turn         what a shot keeps of its speed, turned round
//   sway         how wide it sets a wire swinging
const RIDE = { push: 9, most: 9 }; // what she puts behind somebody else's shot: units a second, a second; and as fast as that gets
const PINS = { many: 3, apart: 0.24, speed: 9 };
const STRUT = 3.7;
const NEAR = 4.4; // closer than this it stabs
const STAB = { speed: 19, for: 0.34, tell: 0.72 };
const GASP = 1.7; // seconds open and out of breath, or bent double after a stab
const REST = [1, 1.8];

const LADY = { hp: 6, r: 1.2, over: 0.75, past: 6.2, wind: 0.62 }; // seconds over your head, units beyond you she comes down, and how much of a warning the second one is

export const fan = {
  flies: f => f.mode === 'vault',
  r: 1,
  hp: 3,
  weight: 0.9,
  init(W, f) {
    f.open = 0; // 0..1, how far spread
    f.blow = 0; // 0..1, how hard it is blowing
    f.wind = 0; // 0..1, winding up to either
    f.leap = 0; // 0..1, over your head
    f.twice = false; // she has blown once already
    f.turn = W.rand() < 0.5 ? -1 : 1;
    f.wait = W.rand(1, 1.6);
  },
  crown(W, f) {
    f.hp = LADY.hp;
    f.r = LADY.r;
    f.wait = 0.4;
  },
  fall(W, f) {
    if (f.champion) gift(W, f.x, f.z);
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost) return 0;
    if (f.champion) {
      // Shutting her in is an insult, and she leaves by the ceiling. The last time she can't.
      if (by !== 'chord') return Math.min(dmg, 1);
      if (f.hp > 2) {
        f.twice = true;
        f.blow = 0;
        leapTo(W, f, f.x > 0 ? f.x - 8 : f.x + 8, -f.z * 0.5);
      }
      return 2;
    }
    if (by === 'chord') return dmg * 2;
    f.vx = Math.cos(dir) * 6;
    f.vz = Math.sin(dir) * 6;
    if (f.mode === 'poise' || f.mode === 'aim') become(f, 'gasp');
    return dmg;
  },
  step(W, f) {
    const p = W.player,
      dx = p.x - f.x,
      dz = p.z - f.z,
      d = hyp(dx, dz),
      at = Math.atan2(dz, dx);
    if (f.mode !== 'blow') f.blow = Math.max(0, f.blow - DT * 5);
    if (f.mode === 'vault') {
      if (leaping(W, f, LADY.over)) become(f, 'aim');
    } else if (f.mode === 'walk') {
      f.twice = false;
      f.open = Math.max(0, f.open - DT * 6);
      f.wind = Math.max(0, f.wind - DT * 6);
      face(f, at, 6);
      const seen = sees(f.x, f.z, p.x, p.z);
      // Two quick steps and a pause, never straight at you.
      const step = Math.sin(f.modeT * 5) > -0.35 ? 1 : 0.1;
      go(f, seen ? at + f.turn * (d > 8.5 ? 0.7 : d < 5 ? 2.2 : 1.5) : wayTo(f.x, f.z, p.x, p.z), STRUT * step, 0.16);
      f.wait -= DT;
      if (f.wait <= 0 && seen && mayStrike(W, 1)) become(f, d < NEAR ? 'poise' : 'aim');
    } else if (f.mode === 'aim') {
      const wind = TELL * (f.twice ? LADY.wind : 1) * W.rules.tell;
      go(f, 0, 0, 0.25);
      if (f.modeT < wind - 0.15) face(f, at, 5);
      f.wind = Math.min(1, f.modeT / wind);
      f.open = clamp(f.modeT / 0.16); // snap!
      if (f.modeT < wind) return;
      become(f, 'blow');
      W.events.push({ type: 'fanBlow', enemy: f.id, x: f.x, z: f.z, dir: f.face });
      for (let i = 0; i < PINS.many; i++) {
        const a = f.face + (i - (PINS.many - 1) / 2) * PINS.apart;
        const [x, z] = [f.x + Math.cos(a) * f.r, f.z + Math.sin(a) * f.r];
        shoot(W, x, z, a, PINS.speed * W.rules.shot, { from: f.id, pin: true });
      }
    } else if (f.mode === 'blow') {
      f.wind = 0;
      f.open = 1;
      f.blow = Math.min(1, f.blow + DT * 7);
      face(f, at, 0.7);
      go(f, f.face + Math.PI, 0.6, 0.1); // its own wind shoves it
      gale(W, f);
      if (f.modeT < GALE.for * (f.champion ? 0.8 : 1)) return;
      if (!f.champion || f.twice) return become(f, 'gasp');
      f.twice = true;
      f.blow = 0;
      leapTo(W, f, p.x + (dx / (d || 1)) * LADY.past, p.z + (dz / (d || 1)) * LADY.past, 'fanOver');
    } else if (f.mode === 'poise') {
      const wind = TELL * STAB.tell * W.rules.tell;
      go(f, at + Math.PI, 1.6, 0.2);
      if (f.modeT < wind - 0.14) face(f, at, 9);
      f.wind = Math.min(1, f.modeT / wind);
      if (f.modeT < wind) return;
      become(f, 'stab');
      f.vx = Math.cos(f.face) * STAB.speed;
      f.vz = Math.sin(f.face) * STAB.speed;
      W.events.push({ type: 'fanStab', enemy: f.id, x: f.x, z: f.z, dir: f.face });
    } else if (f.mode === 'stab') {
      f.wind = 1;
      if (p.mode !== 'dash' && d < f.r * 0.75 + p.r && hurtPlayer(W, f.x, f.z)) become(f, 'gasp');
      else if (f.leans || f.modeT >= STAB.for) become(f, 'gasp');
    } else {
      go(f, 0, 0, 0.12);
      f.wind = Math.max(0, f.wind - DT * 4);
      if (f.modeT < GASP) return;
      become(f, 'walk');
      f.turn *= -1;
      f.wait = W.rand(REST[0], REST[1]) * W.rules.rest;
    }
  },
};

/** Is (x, z) in the wind, with nothing between? How hard, 0..1. */
export function inGale(W, f, x, z) {
  const dx = x - f.x,
    dz = z - f.z,
    d = hyp(dx, dz) || 1;
  if (d > GALE.reach || Math.abs(turn(f.face, Math.atan2(dz, dx))) > GALE.wide) return 0;
  if (soundRun(W.strings, f.x, f.z, dx / d, dz / d, d) < d - 0.05) return 0;
  return f.blow * clamp(1.35 - d / GALE.reach);
}

function gale(W, f) {
  const p = W.player,
    c = Math.cos(f.face),
    n = Math.sin(f.face);
  if (p.mode !== 'dash' && !(p.mode === 'hold' && isTaut(stringOf(W, p.string)))) {
    const k = inGale(W, f, p.x, p.z) * GALE.you * DT;
    p.x += c * k;
    p.z += n * k;
    keepIn(p);
  }
  for (const q of W.shots) {
    // Theirs ride in on it, and hurry.
    if (!q.mine && !q.held && !q.spent && !q.pin && !q.lies) {
      const k = inGale(W, f, q.x, q.z) * RIDE.push * DT,
        v = hyp(q.vx, q.vz);
      if (!k || v < 1 || v > RIDE.most) continue;
      q.vx += c * k;
      q.vz += n * k;
      continue;
    }
    // Lead turns. Something heavy, or a throw a trap has paid for, goes straight through it.
    if (!q.mine || q.held || q.spent || q.heavy || q.charged || q.vx * c + q.vz * n > 0 || !inGale(W, f, q.x, q.z))
      continue;
    const v = Math.max(9, hyp(q.vx, q.vz) * GALE.turn * 0.7),
      a = Math.atan2(-q.vz, -q.vx);
    q.vx = Math.cos(a) * v;
    q.vz = Math.sin(a) * v;
    q.mine = q.fierce = q.past = false;
    q.struck = null;
    q.age = 0.4;
    W.events.push({ type: 'fanTurn', enemy: f.id, x: q.x, z: q.z, dir: a });
  }
  for (const s of W.strings) {
    if (!isTaut(s)) continue;
    const at = nearestOnString(f.x + c * 3, f.z + n * 3, s);
    if (s.amp < GALE.sway && inGale(W, f, at.x - c * 0.3, at.z - n * 0.3)) {
      s.amp = GALE.sway;
      s.at = at.t;
    }
  }
}
