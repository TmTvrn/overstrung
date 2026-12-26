// The Metronome, last of all: out of time and off its shelf. The case tears itself loose and waddles after you, tick, tock, and when it is
// near enough it leans, and falls flat on you. A thing that heavy takes a while to get up. Shut it in while it lies there, twice.
// Your wire is in its way: it trips over whatever is standing, and goes down on the far side of it. Throw enough at it and it goes over backwards.
import { hitEnemy, hurtPlayer } from '../../combat.js';
import { keepIn } from '../../../shared/arena.js';
import { clamp, hyp, turn } from '../../../shared/math.js';
import { nearestOnSegment, segmentCrossing } from '../../geometry.js';
import { shoot } from '../../shots.js';
import { BEAT, DT } from '../../tuning.js';
import { become, lands } from '../behaviour.js';

export const HALF = 3.3; // from its feet to its middle, once it is down
const TEAR = 1.7; // seconds of tearing
const HOP = 2.3; // and how far that takes it, out on to the floor
const STEP = 2.2; // units to a tick
const NEAR = 6.6; // it leans when you are nearer than this,
const LEAST = 2; // but not before it has taken so many steps,
const MOST = 7; // and in any case after so many
const LEAN = 0.85; // seconds, and that is your warning
const TOPPLE = 0.34; // seconds from upright to flat
const DOWN = [2.9, 3.9]; // seconds on its face: when it meant to, and when it did not
const TIRES = { after: 5, by: 0.4, most: 2.8 }; // after so many falls each leaves it lying that much longer: it is an old thing, and heavy
const WORN = 10; // and every so many, it does itself as much harm as a trap would
const RISE = 0.9;
const WIDTH = 1.75; // of what it comes down on, to either side
const TIPS = 4; // blows, and it goes over backwards
const STEADIES = 0.7; // how much of that it shrugs off in a second
const COUGH = { every: 3, count: 5, spread: 0.8, speed: 7 }; // on every third step, something to throw at it

export function tearLoose(W, f) {
  become(f, 'tear');
  Object.assign(f, {
    face: Math.PI / 2,
    down: 0, // 0..1, how far over it has gone. Its middle goes with it (x, z); its feet stay
    flat: false, // on its face: a trap can have it now, and only now
    steps: 0,
    u: 0, // of this step
    tips: 0,
    oops: false, // it did not mean to
    tumbles: 0, // how often it has been down at all
    falls: 0, // how many traps it has been in, lying down
    fromX: f.x,
    fromZ: f.z,
  });
}

export const LOOSE = {
  tear(W, f) {
    f.lift = Math.min(1, f.lift + DT * 2);
    const u = clamp((f.modeT - TEAR + 0.4) / 0.4, 0, 1);
    f.z = f.fromZ + HOP * u;
    if (f.modeT < TEAR) return;
    W.events.push({ type: 'slam', enemy: f.id, x: f.x, z: f.z, dir: f.face, feet: true });
    walk(f);
  },
  waddle(W, f) {
    const p = W.player;
    const beat = BEAT[4];
    const len = (beat.rest + beat.swing) * (f.falls ? 0.8 : 1) * W.rules.tell;
    const at = Math.atan2(p.z - f.z, p.x - f.x);
    f.arm += (Math.PI / 2 + (f.side ? 0.55 : -0.55) - f.arm) * 0.07; // still in time with itself, if with nothing else
    f.tips = Math.max(0, f.tips - STEADIES * DT);
    f.face += clamp(turn(f.face, at), -1.9 * DT, 1.9 * DT);
    f.u += DT / len;
    const stepping = (f.u * len - beat.rest * 0.8) / (len - beat.rest * 0.8);
    if (stepping > 0 && stepping < 1) {
      const v = (STEP / (len - beat.rest * 0.8)) * Math.sin(stepping * Math.PI) * 1.57 * DT;
      if (move(W, f, v)) return fall(W, f, true);
    }
    if (f.u < 1) return;
    f.u = 0;
    f.steps++;
    f.side = 1 - f.side;
    W.events.push({ type: 'tick', enemy: f.id, side: f.side, phase: 4 });
    if (f.steps % COUGH.every === 0) cough(W, f, at);
    const d = hyp(p.x - f.x, p.z - f.z);
    if ((f.steps >= LEAST && d < NEAR) || f.steps >= MOST) become(f, 'lean');
  },
  /** Right back on its heels first, and where it is looking then is where it is going. */
  lean(W, f) {
    const p = W.player;
    const wind = LEAN * W.rules.tell;
    if (f.modeT < wind - 0.3) {
      const at = Math.atan2(p.z - f.z, p.x - f.x);
      f.face += clamp(turn(f.face, at), -2.4 * DT, 2.4 * DT);
    }
    if (f.modeT >= wind) fall(W, f, false);
  },
  topple(W, f) {
    const u = Math.min(1, f.modeT / (TOPPLE * W.rules.tell));
    lie(f, u * u);
    if (u < 1) return;
    f.flat = true;
    become(f, 'flat');
    lands(W, 0.07);
    W.events.push({ type: 'slam', enemy: f.id, x: f.x, z: f.z, dir: f.face, oops: f.oops });
    under(W, f);
    if (f.tumbles % WORN === 0) hitEnemy(W, f, 1, f.face, 'fall');
  },
  flat(W, f) {
    const weary = Math.min(TIRES.most, Math.max(0, f.tumbles - TIRES.after) * TIRES.by);
    if (f.modeT > DOWN[f.oops ? 1 : 0] - (f.falls ? 0.4 : 0) + weary) up(f);
  },
  rise(W, f) {
    const u = Math.min(1, f.modeT / RISE);
    lie(f, 1 - u * u * (3 - 2 * u));
    if (u >= 1) walk(f);
  },
};

/** A blow while it is on its feet rocks it. Returns what it costs it, which is nothing. */
export function rock(W, f, dmg, dir) {
  if (f.mode === 'waddle' || f.mode === 'lean') {
    f.tips += dmg;
    f.nudge = dir;
    if (f.tips >= TIPS) {
      f.face = dir; // away from wherever that came from
      fall(W, f, true);
    }
  }
  W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 14, heavy: true });
}
/** A trap has closed on it, lying there. True if that was the last it had in it. */
export function shutLying(W, f) {
  f.falls++;
  f.flat = false;
  if (f.falls > 1) return true;
  up(f);
  return false;
}

function walk(f) {
  become(f, 'waddle');
  f.u = f.steps = f.tips = 0;
  f.oops = false;
}
function up(f) {
  f.flat = false;
  become(f, 'rise');
}
function fall(W, f, oops) {
  f.oops = oops;
  f.tumbles++;
  f.feetX = f.x;
  f.feetZ = f.z;
  become(f, 'topple');
  W.events.push({ type: 'topple', enemy: f.id, x: f.x, z: f.z, dir: f.face, oops });
}
/** Its middle, `k` of the way down. Too near the wall and its feet go out from under it instead. */
export function lie(f, k) {
  f.down = k;
  f.x = f.feetX + Math.cos(f.face) * HALF * k;
  f.z = f.feetZ + Math.sin(f.face) * HALF * k;
  SPOT.x = f.x;
  SPOT.z = f.z;
  keepIn(SPOT);
  f.feetX += SPOT.x - f.x;
  f.feetZ += SPOT.z - f.z;
  f.x = SPOT.x;
  f.z = SPOT.z;
}
const SPOT = { x: 0.5, z: 0.5, r: 1.5 };
const WAS = [0.5, 0.5];
const NOW = [0.5, 0.5];
/** A bit of a step. True if there was a wire in it. */
function move(W, f, v) {
  WAS[0] = f.x;
  WAS[1] = f.z;
  f.x += Math.cos(f.face) * v;
  f.z += Math.sin(f.face) * v;
  keepIn(f);
  // Its toes are out in front of the middle of it.
  NOW[0] = f.x + Math.cos(f.face) * 0.9;
  NOW[1] = f.z + Math.sin(f.face) * 0.9;
  for (const s of W.strings) {
    if (s.mode !== 'set') continue;
    const at = segmentCrossing(WAS, NOW, s.a, s.b);
    if (!at) continue;
    s.amp = 1;
    W.events.push({ type: 'pluck', string: s.id, x: at[0], z: at[1], amp: 1 });
    return true;
  }
  return false;
}
/** Whoever is standing where it comes down. A dash is never standing. */
function under(W, f) {
  const p = W.player;
  if (p.mode === 'dash') return;
  WAS[0] = f.feetX;
  WAS[1] = f.feetZ;
  NOW[0] = f.x + Math.cos(f.face) * HALF;
  NOW[1] = f.z + Math.sin(f.face) * HALF;
  if (nearestOnSegment(p.x, p.z, WAS, NOW).d < WIDTH + p.r * 0.6) hurtPlayer(W, f.x, f.z);
}
function cough(W, f, dir) {
  const x = f.x + Math.cos(dir) * 1.6;
  const z = f.z + Math.sin(dir) * 1.6;
  for (let i = 0; i < COUGH.count; i++)
    shoot(W, x, z, dir + (i / (COUGH.count - 1) - 0.5) * COUGH.spread, COUGH.speed * W.rules.shot, { from: f.id });
  W.events.push({ type: 'spit', enemy: f.id, x, z, dir });
}
