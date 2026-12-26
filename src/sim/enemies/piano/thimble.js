// The Thimble: keeps its distance and spits lead. Shot worth catching.
import { sees, wayTo } from '../../../shared/arena.js';
import { clamp, hyp, turn } from '../../../shared/math.js';
import { shoot } from '../../shoot.js';
import { DT } from '../../tuning.js';
import { stringOf } from '../../strings/wire.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';
import { leapTo, leaping } from '../leap.js';
import { spawnEnemy } from '../spawn.js';

const SPIT = { count: 3, gap: 0.12, speed: 8, rest: [1.5, 2.4] };
const SWEEP = { gap: 0.16, angle: 0.24, wind: 0.98, kick: 8 };
const REEL = 1.7;
const SCUTTLE = 0.5; // seconds
const SHY = 1.7; // seconds before it will scuttle again, counting that

const DUCK = 1; // seconds under its own cup, when a friend of it has just been shut in

/** The Silver Captain is a set of three. Shut the big one in and there is another in it; and in that one the last, who only wants to get away. */
const SET = [
  { r: 0.62, hp: 2, runs: 4.6 },
  { r: 0.8, hp: 3, count: 3, wind: 0.74 },
  { r: 1.05, hp: 4, count: 5, wind: SWEEP.wind },
];
const POP = 0.62; // seconds in the air, out of the one it was in
const SPRUNG = 6.5; // units

export const thimble = {
  r: 0.95,
  hp: 4,
  weight: 1,
  tinny: true,
  init(W, f) {
    f.tilt = 0;
    f.wait = W.rand(0.5, 1.2);
    f.turn = W.rand() < 0.5 ? -1 : 1; // which way round you it goes
    f.shy = 0;
    f.left = 0;
    f.nest = 0; // how many more there are inside it
    f.dazed = 0; // seconds of going round in circles, before it knows you are there
  },
  shaken(f) {
    f.tilt = 0;
  },
  /** The first of the three. */
  crown(W, f) {
    measure(f, 2);
  },
  // lead only dents it, but sends it skidding back toward the rim with its legs in the air: now box it in
  hit(W, f, dmg, dir, by) {
    if (f.ghost) return 0;
    if (f.mode === 'duck' && by !== 'chord') {
      // There is nothing to hit but cup. It rings, and goes for a slide.
      f.vx = Math.cos(dir) * 7;
      f.vz = Math.sin(dir) * 7;
      W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 9, heavy: true });
      return 0;
    }
    if (by === 'chord') dmg *= 3;
    else if (by === 'shot' && dmg < 4) dmg = 1;
    if (dmg < f.hp) {
      if (f.mode !== 'reel') {
        f.vx = Math.cos(dir) * 9;
        f.vz = Math.sin(dir) * 9;
      }
      become(f, 'reel');
      f.tilt = 0;
    }
    return dmg;
  },
  step(W, f) {
    const p = W.player;
    const at = Math.atan2(p.z - f.z, p.x - f.x);
    f.shy -= DT;
    if (f.mode === 'vault') {
      if (leaping(W, f, POP)) become(f, 'walk');
      return;
    }
    if (!f.champion && f.mode !== 'reel' && f.dazed <= 0 && somebodyShutIn(W)) become(f, 'duck');
    if (f.mode === 'duck') {
      f.tilt = 0;
      go(f, 0, 0, 0.06);
      if (f.modeT > DUCK) become(f, 'walk');
    } else if (f.runs) flee(W, f, at);
    else if (f.mode === 'walk') walk(W, f, at);
    else if (f.mode === 'aim') {
      go(f, 0, 0, 0.2);
      const wind = (f.champion ? SET[f.nest].wind : TELL) * W.rules.tell;
      f.tilt = Math.min(1, f.modeT / (wind - 0.1));
      if (f.modeT < wind - (f.champion ? 0.38 : 0.2)) face(f, at, 5);
      if (f.champion) f.sweep = -edge(f) * SWEEP.angle * f.turn * f.tilt;
      if (f.modeT >= wind) {
        become(f, 'spit');
        f.left = f.champion ? SET[f.nest].count : SPIT.count;
      }
    } else if (f.mode === 'spit') {
      if (f.champion) sweep(W, f);
      else spit(W, f);
    } else {
      go(f, 0, 0, 0.045);
      if (f.modeT > REEL) {
        become(f, 'walk');
        f.wait = Math.max(f.wait, 0.5);
      }
    }
  },
  fall(W, f, by) {
    if (!f.nest || by === 'end') return;
    const next = spawnEnemy(W, 'thimble', f.x, f.z);
    next.enter = 0;
    next.champion = true;
    measure(next, f.nest - 1);
    // Over your head, or at least over your wire: it will not be had in the same trap.
    const p = W.player;
    const out = Math.atan2(p.z - f.z, p.x - f.x) + W.rand(-0.5, 0.5);
    const far = hyp(p.x - f.x, p.z - f.z) + SPRUNG;
    leapTo(W, next, f.x + Math.cos(out) * far, f.z + Math.sin(out) * far, 'hatch');
    if (next.nest === 1) spawnEnemy(W, 'thimble', -f.x * 0.5, f.z < 0 ? 2 : -2); // and somebody to salute it
  },
};

function measure(f, nest) {
  f.nest = nest;
  f.r = SET[nest].r;
  f.hp = f.maxHp = SET[nest].hp;
  f.runs = SET[nest].runs || 0;
}
/** Has a trap finished somebody, this very tick? Traps ring before anybody moves. */
function somebodyShutIn(W) {
  for (let i = 0; i < W.events.length; i++) if (W.events[i].type === 'die' && W.events[i].by === 'chord') return true;
  return false;
}
/** The smallest has nothing to fire and nobody to hide in. It keeps the whole floor between you and it, and puffs when it is out of breath. */
function flee(W, f, at) {
  const p = W.player;
  f.tilt = 0;
  if (f.mode === 'reel') {
    go(f, 0, 0, 0.045);
    if (f.modeT > 0.9) become(f, 'walk');
    return;
  }
  const d = hyp(p.x - f.x, p.z - f.z);
  const winded = f.modeT % 3.2 > 2.3; // its little legs
  // along the wall, sooner than into it
  const edge = clamp((hyp(f.x, f.z * 1.6) - 6) / 4, 0, 1);
  const away = at + Math.PI;
  const round = Math.atan2(f.z, f.x) + (Math.PI / 2) * f.turn + 0.5 * f.turn;
  const heading = away + turn(away, round) * edge;
  if (f.modeT % 5 < DT) f.turn = turn(Math.atan2(f.z, f.x), away) > 0 ? 1 : -1;
  face(f, winded ? at : heading, 9);
  go(f, heading, winded ? 0.5 : d < 9 ? f.runs : 1.6, 0.14);
}
const edge = f => (SET[f.nest].count - 1) / 2; // steps from the middle to either end of the arc

function walk(W, f, at) {
  const p = W.player;
  const d = hyp(p.x - f.x, p.z - f.z);
  f.tilt = Math.max(0, f.tilt - DT * 4);
  if (f.dazed > 0) {
    f.dazed -= DT;
    face(f, f.modeT * 1.3, 5);
    return go(f, f.modeT * 1.3, 1);
  }
  face(f, at, 5);
  // it sees the string drawn on it, and scuttles; but only so often, and never once it has begun to spit
  const s = p.mode === 'hold' ? stringOf(W, p.string) : null;
  if (s && s.pull > 0.3 && f.shy <= 0) {
    const off = turn(Math.atan2(s.dir[1], s.dir[0]), at + Math.PI);
    if (Math.abs(off) < 0.22) {
      f.shy = SHY;
      f.turn = off < 0 ? 1 : -1;
    }
  }
  const seen = sees(f.x, f.z, p.x, p.z);
  const scuttling = f.shy > SHY - SCUTTLE;
  if (scuttling) go(f, at + (f.turn * Math.PI) / 2, 6, 0.25);
  else go(f, seen ? heading(W, f, at, d) : wayTo(f.x, f.z, p.x, p.z), 2.7);
  f.wait -= DT;
  if (f.wait <= 0 && d > 3 && !scuttling && seen && mayStrike(W, f.champion ? 1.5 : TELL)) {
    if (f.champion) f.sweep = 0;
    become(f, 'aim');
  }
}
/** Round you at middling range, and never two in one place. */
function heading(W, f, at, d) {
  for (const o of W.enemies)
    if (o !== f && !o.ghost && hyp(o.x - f.x, o.z - f.z) < 3) return Math.atan2(f.z - o.z, f.x - o.x);
  if (d > 9) return at + f.turn * 0.5;
  if (d < 6) return at + Math.PI - f.turn * 0.6;
  return at + f.turn * 1.45;
}

function spit(W, f) {
  go(f, 0, 0, 0.2);
  f.tilt = Math.max(0, 1 - f.modeT * 1.5);
  if (f.left > 0 && f.modeT >= (SPIT.count - f.left) * SPIT.gap) {
    const k = SPIT.count - f.left--;
    const c = Math.cos(f.face);
    const n = Math.sin(f.face);
    shoot(W, f.x + c * 1.1, f.z + n * 1.1, f.face + (k - 1) * 0.07, SPIT.speed * W.rules.shot, { from: f.id });
    W.events.push({ type: 'spit', enemy: f.id, x: f.x + c, z: f.z + n, dir: f.face });
    f.vx -= c * 1.5;
    f.vz -= n * 1.5;
  }
  if (f.modeT > 0.75) {
    become(f, 'walk');
    f.wait = W.rand(SPIT.rest[0], SPIT.rest[1]) * W.rules.rest;
    if (W.rand() < 0.5) f.turn *= -1;
  }
}

// The big cup commits to a broad arc. Its last kick bowls it towards the rim,
// leaving a whole get-up animation to close a trap.
function sweep(W, f) {
  go(f, 0, 0, 0.22);
  const gap = SWEEP.gap * W.rules.tell;
  const { count } = SET[f.nest];
  const k = count - f.left;
  f.sweep = (Math.min(count - 1, f.modeT / gap) - edge(f)) * SWEEP.angle * f.turn;
  if (f.modeT < k * gap) return;
  const dir = f.face + (k - edge(f)) * SWEEP.angle * f.turn;
  const x = f.x + Math.cos(dir) * 1.1;
  const z = f.z + Math.sin(dir) * 1.1;
  shoot(W, x, z, dir, SPIT.speed * W.rules.shot, { from: f.id });
  const last = --f.left === 0;
  W.events.push({ type: 'spit', enemy: f.id, x, z, dir, topple: last });
  const kick = last ? SWEEP.kick : 1.5;
  f.vx -= Math.cos(f.face) * kick;
  f.vz -= Math.sin(f.face) * kick;
  if (last) {
    f.turn *= -1;
    f.tilt = 0;
    f.wait = 0.95 * W.rules.rest;
    become(f, 'reel');
  }
}
