// The Hermit: a small soft crab in a big hard shell. It goes about sideways, and pulls in when anything comes near it, so what you throw rolls off.
// Then it tucks its feet up and comes at you shell first, spinning along the floor like a curling stone. Catch that, and you have a shell in your
// sling and a crab with nothing on. Shut it in, or hit it hard enough, and it jumps out of its shell as well. A shell thrown goes on
// rolling through a whole crowd. But any shell left lying is a home to somebody, and a hermit with nothing on wants one badly.
// The champion is the Landlord, who has three, one on top of another. Each thing that costs a hermit its shell costs him the top one.
import { rimAt, sees, wayTo } from '../../../shared/arena.js';
import { clamp, hyp, turn } from '../../../shared/math.js';
import { soundRun } from '../../../shared/shelter.js';
import { DT } from '../../tuning.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';
import { lands } from '../../combat.js';
import { AMMO } from '../../ammo.js';
import { gift } from '../../charms.js';
import { leave } from './coconut.js';
import { bounceAbout, bowlsOver } from '../rolling.js';
import { shoot } from '../../shoot.js';

const DRESSED = { r: 1.05, hp: 2 };
const BARE = { r: 0.62, hp: 1, run: 5, flee: 3.6, near: 4.5 };
const SCUTTLE = 3.4;
const SLIDE = { speed: 14.5, slow: 0.45, spent: 5 };
const TUCK = 1; // seconds it stays in after a knock
const DIZZY = 1.3; // and seconds it hangs out of the door after a slide
const HARD = 2; // a blow that shakes it out of its shell
const SAFE = 0.4; // seconds nothing can hurt one that has just lost its shell: whatever knocked it off goes on by
const DIG = 13; // seconds before one with nowhere to go digs up a shell of its own
const REST = [1.3, 2.2];
const LANDLORD = { storeys: 3, r: 1.25 };

export const hermit = {
  ...DRESSED,
  weight: 1.4,
  trapOnly: true, // near enough: the room helps after a while
  flies: f => f.mode === 'slide',
  init(W, f) {
    f.bare = false;
    f.storeys = 1; // shells it has on
    f.spin = f.twist = 0;
    f.wind = 0; // 0..1, winding up to slide
    f.tuck = 0; // 0..1, how far in it has pulled
    f.safe = 0;
    f.lost = 0; // seconds with nothing on
    f.turn = W.rand() < 0.5 ? -1 : 1;
    f.wait = W.rand(1, 1.8);
  },
  crown(W, f) {
    f.storeys = LANDLORD.storeys;
    f.r = LANDLORD.r;
  },
  fall(W, f) {
    if (f.champion) gift(W, f.x, f.z);
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost || f.safe > 0) return 0;
    if (f.bare) return dmg;
    if (by === 'chord' || dmg >= HARD || f.mode === 'reel') {
      if (evict(W, f, dir, by !== 'chord')) return 0;
      undress(W, f, dir, true);
      return DRESSED.hp - BARE.hp;
    }
    become(f, 'tuck');
    f.vx = Math.cos(dir) * 6;
    f.vz = Math.sin(dir) * 6;
    W.events.push({ type: 'bump', x: f.x, z: f.z, heavy: true, speed: 7 });
    return 0;
  },
  step(W, f) {
    f.safe = Math.max(0, f.safe - DT);
    if (f.bare) return bareStep(W, f);
    const p = W.player,
      at = Math.atan2(p.z - f.z, p.x - f.x),
      d = hyp(p.x - f.x, p.z - f.z),
      seen = sees(f.x, f.z, p.x, p.z);
    if (f.mode === 'walk') {
      f.tuck = Math.max(0, f.tuck - DT * 4);
      f.wind = 0;
      face(f, at, 5);
      // Sideways, always, in little runs.
      const run = Math.sin(f.modeT * 3.1 + f.id) > -0.45 ? SCUTTLE : 0;
      go(f, seen ? at + f.turn * (d > 8 ? 0.95 : d < 5 ? 2.1 : 1.57) : wayTo(f.x, f.z, p.x, p.z), run, 0.2);
      if (rimAt(f.x, f.z).d < f.r + 0.2 && W.rand() < 0.03) f.turn *= -1;
      f.wait -= DT;
      if (f.wait <= 0 && seen && mayStrike(W, 0.9)) become(f, 'aim');
    } else if (f.mode === 'aim') {
      const wind = TELL * 1.15 * W.rules.tell;
      go(f, 0, 0, 0.3);
      if (f.modeT < wind - 0.2) face(f, at, 8);
      f.tuck = clamp(f.modeT / (wind * 0.4));
      f.wind = Math.min(1, f.modeT / wind);
      f.spin += DT * 26 * f.wind;
      if (f.modeT < wind) return;
      become(f, 'slide');
      f.leans = f.twist = 0;
      f.vx = Math.cos(f.face) * SLIDE.speed * W.rules.shot;
      f.vz = Math.sin(f.face) * SLIDE.speed * W.rules.shot;
    } else if (f.mode === 'slide') {
      const slow = Math.exp(-SLIDE.slow * DT),
        v = hyp(f.vx, f.vz);
      f.tuck = 1;
      f.wind = 0;
      f.vx *= slow;
      f.vz *= slow;
      f.spin += DT * v * 1.9;
      if (v < SLIDE.spent) become(f, 'reel');
    } else if (f.mode === 'tuck') {
      f.tuck = 1;
      f.wind = 0;
      go(f, 0, 0, 0.06);
      if (f.modeT > TUCK) become(f, 'walk');
    } else {
      // Half out of the door, seeing stars.
      f.tuck = Math.max(0, f.tuck - DT * 5);
      f.wind = 0;
      go(f, 0, 0, 0.08);
      if (f.modeT < DIZZY) return;
      f.turn *= -1;
      f.wait = W.rand(REST[0], REST[1]) * W.rules.rest;
      become(f, 'walk');
    }
  },
  after(W, f, rim) {
    if (f.mode !== 'slide') return;
    bounceAbout(W, f, rim, 0.85);
    if (f.mode === 'slide') bowlsOver(W, f);
  },
  /** The wire takes the shell. The crab goes on without it. */
  caught(W, f, s) {
    const dir = Math.atan2(f.vz, f.vx);
    s.loads++;
    s.amp = Math.max(s.amp, 0.5);
    lands(W, 0.04);
    shoot(W, f.x, f.z, 0, 0, { ammo: 'shell', held: s.id, r: 0.5 });
    W.events.push({ type: 'catch', string: s.id, x: f.x, z: f.z, count: s.loads, ammo: 'shell' });
    if (evict(W, f, dir + Math.PI, true, false)) return;
    undress(W, f, dir + Math.PI, false);
    f.hp = BARE.hp;
  },
};

/** One storey down, if there is more than one. A trap that took it has been a trap well made, whoever is still at home. */
function evict(W, f, dir, quiet, left = true) {
  if (f.storeys < 2) return false;
  f.storeys--;
  f.safe = SAFE;
  f.wind = 0;
  f.stun = 0;
  f.vx = Math.cos(dir) * 7;
  f.vz = Math.sin(dir) * 7;
  become(f, 'reel');
  lands(W, 0.05);
  if (left) leave(W, f.x, f.z, Math.atan2(W.player.z - f.z, W.player.x - f.x), 14, 'shell', { from: f.id });
  if (!quiet) W.events.push({ type: 'vault', enemy: f.id, x: f.x, z: f.z, hp: f.hp });
  W.events.push({ type: 'hermitout', enemy: f.id, x: f.x, z: f.z, dir });
  return true;
}
/** Out it pops. `left`: the shell stays on the floor, thrown clear toward you, over any wire. */
function undress(W, f, dir, left) {
  f.bare = true;
  f.r = BARE.r;
  f.maxHp = DRESSED.hp;
  f.safe = SAFE;
  f.lost = f.tuck = f.wind = 0;
  f.stun = Math.max(f.stun, 0.8);
  f.vx = Math.cos(dir) * 7;
  f.vz = Math.sin(dir) * 7;
  become(f, 'reel');
  if (left) {
    const p = W.player,
      d = hyp(p.x - f.x, p.z - f.z);
    leave(W, f.x, f.z, Math.atan2(p.z - f.z, p.x - f.x), clamp(d - 2, 2, 8) * 3, 'shell', { from: f.id });
  }
  W.events.push({ type: 'hermitout', enemy: f.id, x: f.x, z: f.z, dir });
}

/** The nearest shell nobody has, that it can get to from here. */
export function freeShell(W, f) {
  let best = null,
    least = Infinity;
  for (const q of W.shots) {
    if (q.ammo !== 'shell' || !q.lies || q.dead) continue;
    const dx = q.x - f.x,
      dz = q.z - f.z,
      d = hyp(dx, dz) || 1;
    if (d >= least || (d > 1 && soundRun(W.strings, f.x, f.z, dx / d, dz / d, d) < d - 0.2)) continue;
    least = d;
    best = q;
  }
  return best;
}

/** Which way to run, with nothing on: from you, and along a wall rather than into it. */
export function runAway(W, f) {
  const p = W.player,
    { d, nx, nz } = rimAt(f.x, f.z),
    from = Math.atan2(f.z - p.z, f.x - p.x);
  if (d > 2.4) return from;
  const along = Math.atan2(nx, -nz),
    way = Math.abs(turn(from, along)) < Math.PI / 2 ? along : along + Math.PI;
  return way + turn(way, Math.atan2(nz, nx)) * 0.2;
}

function bareStep(W, f) {
  const p = W.player,
    home = freeShell(W, f);
  f.lost += DT;
  f.tuck = f.wind = 0;
  if (f.mode === 'reel') become(f, 'walk');
  if (home && hyp(home.x - f.x, home.z - f.z) < 0.8) {
    home.dead = true;
    return dress(W, f);
  }
  let way;
  if (home) way = Math.atan2(home.z - f.z, home.x - f.x);
  else way = runAway(W, f);
  const near = hyp(p.x - f.x, p.z - f.z) < BARE.near;
  go(f, way, home ? BARE.run : near ? BARE.flee + 0.8 : BARE.flee * 0.5, 0.18);
  face(f, Math.atan2(f.vz, f.vx), 12);
  if (f.lost > DIG) dress(W, f);
}
function dress(W, f) {
  f.bare = false;
  f.r = DRESSED.r;
  f.hp = DRESSED.hp;
  f.tuck = 1;
  f.vx = f.vz = 0;
  f.wait = W.rand(REST[0], REST[1]) * W.rules.rest;
  become(f, 'tuck');
  W.events.push({ type: 'hermithome', enemy: f.id, x: f.x, z: f.z });
}

AMMO.shell = { power: 2, rolls: true, bounces: 4 };
