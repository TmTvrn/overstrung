// The Lid. A steel castor has come off the leg of the piano, and it is still rolling. It rumbles along behind the rim for a moment, and then it is in: it
// goes where it was going, off walls and off wire, and bowls over whoever is in the way. When it has slowed down it is the best thing to throw in
// the whole house. Take it on your wire, or dash into it and kick it.
import { lands } from '../combat.js';
import { FLOOR, keepIn, toRim } from '../../shared/arena.js';
import { hyp } from '../../shared/math.js';
import { AMMO } from '../ammo.js';
import { ENEMIES } from '../enemies/registry.js';
import { createSpot, nearestOnSegment, segmentCrossing } from '../geometry.js';
import { shoot } from '../shoot.js';
import { nearestOnString, stringOf } from '../strings/wire.js';
import { DT, TUNE } from '../tuning.js';
import { sound, stands, strike, strikeYou } from './bodies.js';

const SIZE = 0.62;
const ROLL = { speed: 9.5, drag: 0.16, rim: 0.86, wire: 0.92 }; // units a second as it comes in; what is lost a second, and what is kept off a wall
const HARD = 4.2; // slower than this it only nudges
const STILL = 13; // seconds it lies about before it has rolled off under something
const KICK = 21; // units a second, off your boot

export const soundboard = {
  tell: 1.4,
  on: 40,
  rest: [10, 15],
  init(P) {
    P.dir = 0;
    P.ball = 0;
  },
  /** In at one end or the other, and slantwise across. */
  pick(W, P) {
    if (W.wave <= 1 && W.script.group < 2 && !W.road && !W.encore) return false; // one new thing at a time
    const side = W.player.x > 0 ? -1 : 1;
    P.z = W.odds(-4.2, 4.5);
    P.x = side * (toRim(0, P.z, side, 0) - SIZE);
    P.dir = Math.atan2(W.odds(-3.4, 3.4) - P.z, -side * FLOOR.half * 0.5 - P.x);
  },
  begins(W, P) {
    aim(W, P);
    P.ball = shoot(W, P.x, P.z, P.dir, ROLL.speed, { ammo: 'castor', lies: true, stay: true, r: SIZE }).id;
  },
  runs(W, P) {
    for (const q of W.shots)
      if (q.id === P.ball && !q.dead) {
        P.x = q.x;
        P.z = q.z;
        return false;
      }
    return true;
  },
  ends(W, P) {
    for (const q of W.shots) if (q.id === P.ball && !q.held) q.dead = true;
  },
};

/** Never at you. But if somebody is standing about in front of it, that is the way it was going. */
function aim(W, P) {
  let least = Infinity;
  for (const f of W.enemies) {
    if (!stands(f) || Math.abs(f.x - P.x) < 3) continue;
    const off = hyp(f.x - P.x, f.z - P.z);
    if (off < least) [least, P.dir] = [off, Math.atan2(f.z - P.z, f.x - P.x)];
  }
}

const FROM = [0.5, 0.5];
const TO = [0.5, 0.5];
const AT = createSpot();

AMMO.castor = { power: 3, rolls: true, bounces: 3, lie: roll };

function roll(W, q) {
  const slow = Math.exp(-ROLL.drag * (hyp(q.vx, q.vz) < 2 ? 5 : 1) * DT);
  q.vx *= slow;
  q.vz *= slow;
  FROM[0] = q.x;
  FROM[1] = q.z;
  TO[0] = q.x += q.vx * DT;
  TO[1] = q.z += q.vz * DT;
  if (taken(W, q)) return;
  offWire(W, q);
  const rim = keepIn(q);
  if (rim) {
    const into = q.vx * rim.nx + q.vz * rim.nz;
    if (into < 0) {
      q.vx = (q.vx - 2 * into * rim.nx) * ROLL.rim;
      q.vz = (q.vz - 2 * into * rim.nz) * ROLL.rim;
      if (into < -1.5) W.events.push({ type: 'bump', x: q.x, z: q.z, speed: -into, heavy: true });
    }
  }
  bowl(W, q);
  meet(W, q);
  if (q.age > STILL + 6) q.dead = true;
}
/** Into the crook of your wire, if you are holding one across its way. */
function taken(W, q) {
  const s = stringOf(W, W.player.string);
  if (!s || s.mode !== 'hold' || s.loads >= TUNE.hold || q.age < 0.25) return false;
  const n = nearestOnString(q.x, q.z, s);
  if (n.d >= q.r + 0.75) return false; // well before it gets to you, standing at it
  q.lies = false;
  q.held = s.id;
  s.loads++;
  s.amp = Math.max(s.amp, 0.5);
  W.events.push({ type: 'catch', string: s.id, x: q.x, z: q.z, count: s.loads, ammo: q.ammo });
  return true;
}
function offWire(W, q) {
  for (const s of W.strings) {
    if (s.mode !== 'set') continue;
    const hit = segmentCrossing(FROM, TO, s.a, s.b);
    const n = nearestOnSegment(q.x, q.z, s.a, s.b, AT);
    if (!hit && n.d >= q.r * 0.7) continue;
    // back to the side it came from
    let nx = -(s.b[1] - s.a[1]) / s.L;
    let nz = (s.b[0] - s.a[0]) / s.L;
    if ((FROM[0] - s.a[0]) * nx + (FROM[1] - s.a[1]) * nz < 0) [nx, nz] = [-nx, -nz];
    q.x = n.x + nx * q.r * 0.75;
    q.z = n.z + nz * q.r * 0.75;
    const into = q.vx * nx + q.vz * nz;
    if (into >= 0) continue;
    q.vx = (q.vx - 2 * into * nx) * ROLL.wire;
    q.vz = (q.vz - 2 * into * nz) * ROLL.wire;
    if (into < -1) sound(W, s, n.x, n.z, Math.min(0.8, -into / 9), into < -HARD);
  }
}
function bowl(W, q) {
  const speed = hyp(q.vx, q.vz);
  for (const f of W.enemies) {
    if (f.dead || f.ghost || f.enter > 0) continue;
    const dx = f.x - q.x;
    const dz = f.z - q.z;
    const d = hyp(dx, dz) || 1;
    if (d >= f.r + q.r) continue;
    const big = ENEMIES[f.kind].weight > 2;
    if (speed > HARD && stands(f) && W.t > (f.bowled || 0)) {
      f.bowled = W.t + 0.8;
      strike(W, f, 1, Math.atan2(dz, dx), Math.min(10, speed), 1.1);
      W.events.push({
        type: 'placehit',
        place: 'soundboard',
        x: q.x,
        z: q.z,
        enemy: f.id,
        dir: Math.atan2(q.vz, q.vx),
      });
    }
    if (big || speed <= HARD) {
      const into = (q.vx * dx + q.vz * dz) / d;
      q.x = f.x - (dx / d) * (f.r + q.r);
      q.z = f.z - (dz / d) * (f.r + q.r);
      if (into > 0) {
        q.vx -= (1.8 * into * dx) / d;
        q.vz -= (1.8 * into * dz) / d;
      }
      keepIn(q);
    }
  }
}
/** You. Walk into it and it rolls ahead of you; dash into it, and it goes. */
function meet(W, q) {
  const p = W.player;
  const dx = q.x - p.x;
  const dz = q.z - p.z;
  const d = hyp(dx, dz) || 1;
  if (d >= q.r + p.r * 0.8) return;
  if (p.mode === 'dash') {
    if (q.kicked > W.t) return;
    q.kicked = W.t + 0.4;
    q.lies = false;
    q.mine = true;
    q.age = 0;
    q.bounced = 0;
    q.volley = { hits: 0, x: q.x, z: q.z };
    q.vx = p.dx * KICK;
    q.vz = p.dz * KICK;
    lands(W, 0.04);
    W.events.push({
      type: 'placehit',
      place: 'soundboard',
      x: q.x,
      z: q.z,
      enemy: 0,
      dir: Math.atan2(p.dz, p.dx),
      kick: true,
    });
    return;
  }
  const speed = hyp(q.vx, q.vz);
  const into = -(q.vx * dx + q.vz * dz) / d;
  if (into > HARD) strikeYou(W, q.x, q.z, Math.min(9, speed));
  const push = Math.max(into * 1.7, (p.vx * dx + p.vz * dz) / d + into + 1.5, 0);
  q.vx += (dx / d) * push;
  q.vz += (dz / d) * push;
  q.x = p.x + (dx / d) * (q.r + p.r * 0.8);
  q.z = p.z + (dz / d) * (q.r + p.r * 0.8);
  keepIn(q);
}
