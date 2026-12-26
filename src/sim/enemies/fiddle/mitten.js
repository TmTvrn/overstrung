// The Mittens: a pair of them on a string, as they are for small children, so that neither gets lost. They come up on either side of you, and
// clap. If you have gone by then they clap each other, and stand there with their palms stinging: two in one place, and one trap does for both.
// What you throw at a mitten it catches, and it throws it back; but it has only the one hand.
//   Left by itself, one slaps about, and looks for another that has been left by itself.
import { hurtPlayer } from '../../combat.js';
import { keepIn, sees, wayTo } from '../../../shared/arena.js';
import { hyp, turn } from '../../../shared/math.js';
import { shoot } from '../../shots.js';
import { DT } from '../../tuning.js';
import { spawnEnemy } from '../spawn.js';
import { TELL, become, face, go, lands, mayStrike } from '../behaviour.js';

export const YARN = 9.5; // units of it
const WIDE = 4.3; // how far off either side of you they like to be
const WALK = 5;
const CLAP = { wind: 1.3, speed: 19, lock: 0.22, most: 0.7, reach: 1.55 };
const STUNG = 2.3; // seconds
const REST = [1.3, 2.1];
const PALM = 1.35; // radians either side of where it faces that it can catch in
const THROW = { after: 0.75, speed: 11.5 };
const SLAP = { wind: 0.95, speed: 13, for: 0.42 };

export const mitten = {
  r: 0.9,
  hp: 2,
  weight: 0.9,
  init(W, f) {
    f.mate = 0;
    f.side = 1; // of you
    f.alone = false; // the other is gone
    f.full = ''; // what it has caught
    f.wind = 0; // 0..1
    f.midX = f.midZ = 0; // where they mean to meet
    f.met = false;
    f.about = W.rand(0, Math.PI); // the line the two of them stand on, through you
    f.wait = W.rand(1, 1.6);
    pairUp(W, f);
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost) return 0;
    if (by === 'chord') return dmg;
    const front = Math.abs(turn(f.face, dir + Math.PI)) < PALM,
      ready = f.mode === 'walk' || f.mode === 'aim';
    if (by === 'shot' && dmg < 4 && front && ready && !f.full) {
      const q = inPalm(W, f);
      if (q && q.ammo !== 'hot' && q.ammo !== 'ice') {
        f.full = q.ammo || 'lead';
        q.dead = true;
        f.catchT = THROW.after * W.rules.tell;
        W.events.push({ type: 'mittencatch', enemy: f.id, x: f.x, z: f.z });
        return 0;
      }
    }
    f.full = '';
    f.vx = Math.cos(dir) * 8;
    f.vz = Math.sin(dir) * 8;
    if (f.mode !== 'stung') become(f, 'reel');
    return dmg;
  },
  step(W, f) {
    const p = W.player,
      o = mateOf(W, f),
      at = Math.atan2(p.z - f.z, p.x - f.x);
    if (f.mate && !o) bereaved(W, f);
    if (f.alone && !f.mate) pairUp(W, f);
    if (!f.mate && !f.alone) second(W, f);
    if (f.full) giveBack(W, f, at);
    if (o) yarn(f, o);
    const lead = o && f.id < o.id;
    if (f.mode === 'walk') {
      f.wind = 0;
      if (o && !lead) f.about = o.about;
      else f.about += DT * 0.5;
      const x = o ? p.x + Math.cos(f.about) * WIDE * f.side : p.x - Math.cos(at) * 4.5,
        z = o ? p.z + Math.sin(f.about) * WIDE * f.side : p.z - Math.sin(at) * 4.5,
        d = hyp(x - f.x, z - f.z),
        way = sees(f.x, f.z, x, z) ? Math.atan2(z - f.z, x - f.x) : wayTo(f.x, f.z, p.x, p.z);
      go(f, way, WALK * Math.min(1, d * 0.6) * (0.75 + 0.25 * Math.sin(f.modeT * 11)), 0.12);
      face(f, at, 7);
      f.wait -= DT;
      if (f.wait > 0 || (o && (!lead || o.mode !== 'walk' || o.ghost || o.full)) || f.full) return;
      if (o && hyp(f.x - o.x, f.z - o.z) < 3.5) return; // no room to swing
      if (!mayStrike(W, o ? 1 : 0.7)) return;
      become(f, 'aim');
      if (o) become(o, 'aim');
    } else if (f.mode === 'aim') aim(W, f, o, at);
    else if (f.mode === 'clap') rush(W, f, o);
    else if (f.mode === 'slap') {
      f.vx = Math.cos(f.face) * SLAP.speed;
      f.vz = Math.sin(f.face) * SLAP.speed;
      if (p.mode !== 'dash' && !f.met && hyp(p.x - f.x, p.z - f.z) < f.r + p.r * 0.9) f.met = hurtPlayer(W, f.x, f.z);
      if (f.modeT < SLAP.for && !f.leans) return;
      become(f, 'reel');
    } else {
      f.wind = 0;
      go(f, 0, 0, f.mode === 'stung' ? 0.2 : 0.07);
      if (f.modeT < (f.mode === 'stung' ? STUNG : 1.1)) return;
      f.wait = W.rand(REST[0], REST[1]) * W.rules.rest;
      become(f, 'walk');
    }
  },
};

const mateOf = (W, f) => {
  if (f.mate) for (const o of W.enemies) if (o.id === f.mate && !o.dead) return o;
  return null;
};
/** Whoever else is on its own. */
function pairUp(W, f) {
  for (const o of W.enemies) {
    if (o === f || o.kind !== 'mitten' || o.mate || o.dead) continue;
    if (f.alone && !o.alone) continue;
    f.mate = o.id;
    o.mate = f.id;
    f.side = -o.side;
    f.about = o.about;
    if (f.alone) W.events.push({ type: 'mittenpair', enemy: f.id, x: f.x, z: f.z, toX: o.x, toZ: o.z });
    f.alone = o.alone = false;
    return;
  }
}
/** Nobody loses one without the other turning up. */
function second(W, f) {
  const spot = { x: -f.x || 4, z: f.z, r: 1.2 };
  keepIn(spot);
  spawnEnemy(W, 'mitten', spot.x, spot.z);
}
function bereaved(W, f) {
  f.mate = 0;
  f.alone = true;
  f.wait = 1.4;
  if (f.mode !== 'reel' && f.mode !== 'stung') become(f, 'reel');
  W.events.push({ type: 'mittenlone', enemy: f.id, x: f.x, z: f.z });
}
/** It is only so long. */
function yarn(f, o) {
  const dx = o.x - f.x,
    dz = o.z - f.z,
    d = hyp(dx, dz) || 1;
  if (d < YARN) return;
  f.x += (dx / d) * (d - YARN) * 0.3;
  f.z += (dz / d) * (d - YARN) * 0.3;
}
/** Up, and wide, and the fingers going. */
function aim(W, f, o, at) {
  const wind = TELL * (f.alone ? SLAP.wind : CLAP.wind) * W.rules.tell,
    p = W.player;
  f.wind = Math.min(1, f.modeT / wind);
  if (f.modeT < wind - CLAP.lock) face(f, at, 9);
  go(f, at + Math.PI, 1.6, 0.15);
  if (f.modeT < wind - CLAP.lock) {
    f.midX = p.x;
    f.midZ = p.z;
  }
  if (f.modeT < wind) return;
  f.met = false;
  if (!o) return void become(f, 'slap');
  if (o.mode === 'clap') {
    // The two of them mean the same place.
    f.midX = o.midX;
    f.midZ = o.midZ;
  }
  become(f, 'clap');
}
function rush(W, f, o) {
  const dx = f.midX - f.x,
    dz = f.midZ - f.z,
    d = hyp(dx, dz) || 1,
    v = CLAP.speed * W.rules.shot ** 0.5;
  if (!o) return become(f, 'reel');
  f.face = Math.atan2(dz, dx);
  f.vx = (dx / d) * v;
  f.vz = (dz / d) * v;
  // Your wire is in the way: it claps that.
  if (f.leans && f.modeT > 0.05) {
    become(f, 'stung');
    f.modeT = 0.7;
    if (o.mode === 'clap') become(o, 'reel');
    return void W.events.push({ type: 'mittenwire', enemy: f.id, x: f.x, z: f.z });
  }
  if (d > f.r && f.modeT < CLAP.most) return;
  f.vx = f.vz = 0;
  if (o.mode === 'clap' && hyp(o.x - f.midX, o.z - f.midZ) > o.r + 0.9 && f.modeT < CLAP.most) return;
  if (o.mode !== 'clap') return become(f, 'reel');
  const p = W.player,
    x = (f.x + o.x) / 2,
    z = (f.z + o.z) / 2;
  become(f, 'stung');
  become(o, 'stung');
  o.vx = o.vz = 0;
  lands(W, 0.05);
  W.events.push({ type: 'mittenclap', enemy: f.id, x, z });
  if (p.mode !== 'dash' && hyp(p.x - x, p.z - z) < CLAP.reach) hurtPlayer(W, x, z);
}

/** Which of yours was it? */
function inPalm(W, f) {
  let best = null,
    least = 3;
  for (const q of W.shots) {
    if (!q.mine || q.held || q.lies || q.dead || q.spent || q.heavy) continue;
    const d = hyp(q.x - f.x, q.z - f.z);
    if (d < least) [best, least] = [q, d];
  }
  return best;
}
/** A mitten is brought up to give things back. */
function giveBack(W, f, at) {
  f.catchT -= DT;
  if (f.catchT > 0) return;
  shoot(W, f.x + Math.cos(at) * f.r, f.z + Math.sin(at) * f.r, at, THROW.speed * W.rules.shot, {
    from: f.id,
    ammo: f.full === 'lead' ? undefined : f.full,
    r: f.full === 'head' ? 0.5 : 0.3,
  });
  f.full = '';
  W.events.push({ type: 'mittentoss', enemy: f.id, x: f.x, z: f.z, dir: at });
}
