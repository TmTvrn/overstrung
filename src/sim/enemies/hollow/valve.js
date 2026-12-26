// The Valve: a glass valve out of an amplifier, and its temper. It ambles about getting hotter. White hot, it picks its line and goes off
// down it like a firework. On a standing wire or the rim it bursts, and takes the wire with it; it is only soot and nerves after that, and
// begins again. Shut in, it goes out with a tink. Caught on a wire in your hands it is the best thing you will ever throw: it goes off
// where it lands. But it goes off in your hands too, if you admire it for long.
import { hitEnemy, hurtPlayer } from '../../combat.js';
import { rimAt, sees, wayTo } from '../../../shared/arena.js';
import { clamp, hyp } from '../../../shared/math.js';
import { soundRun } from '../../../shared/shelter.js';
import { AMMO } from '../../ammo.js';
import { shoot } from '../../shots.js';
import { DT, TUNE } from '../../tuning.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';
import { dropString, nearestOnString, stringOf } from '../../strings/wire.js';

const HEAT = 5.6; // seconds from cold to white hot
const HOT = 0.66; // from here a knock sets it off
const FUSE = 1.35; // the warning is this many times the usual one
const LOCK = 0.24; // seconds before it goes that it stops following you
const RUSH = { speed: 13.6, for: 1.7 };
const SOOT = 2.5; // seconds of being sorry afterwards
const BLAST = { reach: 3.4, big: 5.2, dmg: 2 }; // units; `big` with a trap's charge in it
const SHARDS = { n: 6, wide: 2.2, speed: 6.6 };
const PATIENCE = 3.4; // seconds it will sit on your wire

export const valve = {
  r: 0.9,
  hp: 2,
  weight: 0.7,
  init(W, f) {
    f.heat = W.rand(0.05, 0.3); // 0..1
    f.wind = 0; // 0..1, about to go
    f.turn = W.rand() < 0.5 ? -1 : 1;
    f.popped = false;
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost || f.popped) return 0;
    if (by === 'chord') return dmg * 2;
    // Hot glass doesn't take a knock. Whoever is standing by has it too.
    if (f.heat > HOT || f.mode === 'rush') {
      f.popped = true;
      burst(W, f.x, f.z, BLAST.reach);
      return f.hp;
    }
    f.vx = Math.cos(dir) * 7;
    f.vz = Math.sin(dir) * 7;
    f.heat = Math.min(HOT - 0.02, f.heat + 0.2);
    return dmg;
  },
  step(W, f) {
    const p = W.player,
      dx = p.x - f.x,
      dz = p.z - f.z,
      at = Math.atan2(dz, dx),
      d = hyp(dx, dz);
    if (f.mode === 'walk') {
      const seen = sees(f.x, f.z, p.x, p.z);
      f.wind = 0;
      f.heat = Math.min(1, f.heat + DT / (HEAT * W.rules.rest));
      // Cool it keeps its distance; warmed up it fancies its chances.
      const way = seen ? at + f.turn * (d < 5 ? 2.5 : d > 9 ? 0.5 : 1.5) : wayTo(f.x, f.z, p.x, p.z);
      go(f, way, (1.7 + 2 * f.heat) * (0.75 + 0.25 * Math.sin(f.modeT * 9)), 0.1);
      face(f, at, 4);
      if (f.leans) f.turn = Math.sin(W.t * 0.8 + f.id) < 0 ? -1 : 1;
      if (f.heat >= 1 && seen && mayStrike(W, 0.8)) become(f, 'aim');
    } else if (f.mode === 'aim') {
      const wind = TELL * FUSE * W.rules.tell;
      go(f, 0, 0, 0.3);
      f.wind = Math.min(1, f.modeT / wind);
      if (f.modeT < wind - LOCK) face(f, at, 9);
      if (f.modeT < wind) return;
      become(f, 'rush');
      W.events.push({ type: 'valverush', enemy: f.id, x: f.x, z: f.z, dir: f.face });
    } else if (f.mode === 'rush') {
      const v = RUSH.speed * W.rules.shot;
      f.vx = Math.cos(f.face) * v;
      f.vz = Math.sin(f.face) * v;
      if (p.mode !== 'dash' && d < f.r + p.r * 0.8 && !caught(W, f)) {
        hurtPlayer(W, f.x, f.z);
        goOff(W, f, f.face + Math.PI, false);
      } else if (f.modeT > RUSH.for) goOff(W, f, f.face + Math.PI, true);
    } else {
      f.wind = 0;
      go(f, 0, 0, 0.09);
      if (f.mode === 'reel' ? f.modeT < 0.5 : f.modeT < SOOT) return;
      become(f, 'walk');
      f.turn *= -1;
    }
  },
  /** What it runs into. Your wire first: in your hands it is a catch, in the air a parry, and standing it is one wire less. */
  after(W, f, rim) {
    if (f.mode !== 'rush' || f.dead || caught(W, f)) return;
    const from = Math.atan2(-f.vz, -f.vx);
    for (const s of W.strings) {
      if (s.mode !== 'set' && s.mode !== 'fly') continue;
      const n = nearestOnString(f.x, f.z, s);
      if (n.d > f.r * 0.75) continue;
      if (s.mode === 'fly') return void toShot(W, f, s, Math.atan2(f.z - W.player.z, f.x - W.player.x));
      if (!s.old) dropString(W, s, n.x, n.z);
      return goOff(W, f, from, true);
    }
    if (rim) goOff(W, f, Math.atan2(rim.nz, rim.nx), true);
  },
};

/** Is there a wire in your hands in its way? */
function caught(W, f) {
  const p = W.player,
    s = p.mode === 'hold' ? stringOf(W, p.string) : null;
  if (!s || s.mode !== 'hold') return false;
  const n = nearestOnString(f.x, f.z, s);
  // Hardly drawn, the wire lies against you, and what comes from in front of it meets it first.
  const front = (f.x - p.x) * s.dir[0] + (f.z - p.z) * s.dir[1] > 0;
  if (n.d > f.r * 0.8 && !(front && hyp(f.x - p.x, f.z - p.z) < f.r + p.r)) return false;
  toShot(W, f, s, 0);
  return true;
}
/** From here on it is something you have, and not somebody. */
function toShot(W, f, s, dir) {
  const held = s.mode === 'hold',
    v = held ? 0 : RUSH.speed * 1.9;
  f.dead = true;
  shoot(W, f.x, f.z, dir, v, { r: 0.42, ammo: 'hot', held: held ? s.id : 0, mine: !held, fierce: !held, fuse: 0 });
  s.amp = Math.max(s.amp, 0.6);
  if (held) {
    s.loads = Math.min(TUNE.hold, s.loads + 1);
    W.player.vx += f.vx * 0.25;
    W.player.vz += f.vz * 0.25;
    W.events.push({ type: 'catch', string: s.id, x: f.x, z: f.z, count: s.loads, ammo: 'hot' });
  } else W.events.push({ type: 'twang', string: s.id, x: f.x, z: f.z, speed: v, parry: true });
  W.hitstop = Math.max(W.hitstop, 0.05);
}

/** It blows its top, and is only a sooty glass with a headache. */
function goOff(W, f, back, shards) {
  become(f, 'soot');
  f.heat = f.wind = 0;
  f.vx = Math.cos(back) * 5;
  f.vz = Math.sin(back) * 5;
  W.events.push({ type: 'valveburst', x: f.x, z: f.z, reach: 1.6 });
  if (!shards) return;
  const { d, nx, nz } = rimAt(f.x, f.z),
    x = d < 0.8 ? f.x + nx * 0.4 : f.x,
    z = d < 0.8 ? f.z + nz * 0.4 : f.z;
  for (let i = 0; i < SHARDS.n; i++)
    shoot(W, x, z, back + (i / (SHARDS.n - 1) - 0.5) * SHARDS.wide, SHARDS.speed * W.rules.shot, { from: f.id });
}

/** Everything of theirs near enough to feel it, with no wire between. Another hot one near by goes too, and so on down the line. */
export function burst(W, x, z, reach) {
  W.events.push({ type: 'valveburst', x, z, reach });
  for (const o of W.enemies) {
    if (o.dead || o.ghost) continue;
    const d = hyp(o.x - x, o.z - z);
    if (d > reach + o.r * 0.5) continue;
    if (d > 0.5 && soundRun(W.strings, x, z, (o.x - x) / d, (o.z - z) / d, d) < d - o.r) continue;
    hitEnemy(W, o, BLAST.dmg, Math.atan2(o.z - z, o.x - x), 'blast');
  }
}

AMMO.hot = {
  land(W, q) {
    burst(W, q.x, q.z, q.charged ? BLAST.big : BLAST.reach);
  },
  held(W, q) {
    q.fuse += DT;
    q.near = clamp(q.fuse / PATIENCE); // for the eye: how long you have
    if (q.fuse < PATIENCE) return;
    q.dead = true;
    burst(W, q.x, q.z, BLAST.reach);
    hurtPlayer(W, q.x, q.z);
  },
};
