// The Top. It lives on being knocked about: every wire it glances off whips it up faster, and at full spin lead only skips off it. Left
// alone it runs down, wobbles and goes to sleep on its side. Where there is no room it knocks itself silly. Caught on a wire you are
// holding and thrown, it goes on spinning where it comes down, and for a while everything it bowls over is on your side of the bill.
import { killEnemy, hitEnemy } from '../combat.js';
import { keepIn, sees } from '../../shared/arena.js';
import { hyp, lerp } from '../../shared/math.js';
import { DT } from '../tuning.js';
import { ENEMIES } from './registry.js';
import { TELL, become, mayStrike } from './behaviour.js';
import { offRim, offWire } from './marble.js';

const CALM = 0.8; // seconds after landing before it can hurt you
const REV = { first: 0.72, wire: 0.2, wanes: 0.07, dart: 0.17, asleep: 0.14, fast: 0.5, lead: 0.3 };
//    first   as it lands. All of these are shares of flat out
//    wire    what a wire gives it
//    wanes   a second, on its own
//    dart    and that each time it comes at you
//    asleep  under this it is over on its side
//    fast    over this lead does it no harm,
//    lead    but takes this much off it
const PACE = [2.6, 8.4]; // units a second, from nearly asleep to flat out
const DART = 15;
const REST = [1.3, 2.3];
const NAP = 2.8; // seconds asleep
const SILLY = { knocks: 4.4, forget: 1.5, for: 1.9 }; // so many knocks, forgotten so many a second, and it is dizzy this long
const YOURS = { for: 4.5, speed: 10.5, dmg: 2, steer: 5 }; // seconds it runs for you, how fast, what it does, and how it hunts

export const top = {
  r: 0.95,
  hp: 3,
  weight: 1.7,
  rolls: true,
  init(W, f) {
    f.rev = REV.first; // 0..1, how fast it spins
    f.twist = 0;
    f.held = 0;
    f.calm = CALM;
    f.yours = 0; // seconds it goes on bowling for you
    f.bowled = null; // who it has been through meanwhile
    f.knocks = 0;
    f.turn = W.rand() < 0.5 ? -1 : 1;
    f.wait = W.rand(1.2, 2);
    f.mode = 'roll';
    const a = W.rand(0.4, 2.7);
    f.vx = Math.cos(a) * 5;
    f.vz = Math.sin(a) * 5;
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost || f.yours > 0) return 0;
    if (by === 'chord') return dmg * 2;
    f.vx = Math.cos(dir) * 7;
    f.vz = Math.sin(dir) * 7;
    if (f.mode === 'sleep' || f.stun > 0 || by !== 'shot' || dmg > 2 || f.rev < REV.fast) return dmg;
    f.rev -= REV.lead;
    if (f.mode === 'wind') become(f, 'roll');
    W.events.push({ type: 'topSkip', enemy: f.id, x: f.x, z: f.z, dir });
    return 0;
  },
  step(W, f) {
    const p = W.player;
    f.calm = Math.max(0, f.calm - DT);
    f.knocks = Math.max(0, f.knocks - SILLY.forget * DT);
    if (f.yours > 0) return bowl(W, f);
    if (f.mode === 'sleep') {
      f.rev = 0;
      f.vx *= 0.93;
      f.vz *= 0.93;
      f.calm = 0.3;
      if (f.modeT < NAP * W.rules.rest) return;
      wake(W, f);
    }
    if (f.mode === 'wind') return windUp(W, f);
    f.rev = Math.max(0, f.rev - REV.wanes * DT);
    if (f.rev < REV.asleep) {
      return nap(W, f);
    }
    // It wanders in curls, as a top does, and tighter the slower it goes.
    const want = lerp(PACE[0], PACE[1], f.rev),
      v = hyp(f.vx, f.vz) || 1,
      n = lerp(v, want, Math.min(1, (v > want ? 0.9 : 2) * DT)),
      a = Math.atan2(f.vz, f.vx) + (v > want + 2 ? 0 : f.turn * lerp(1.5, 0.35, f.rev) * DT);
    f.vx = Math.cos(a) * n;
    f.vz = Math.sin(a) * n;
    f.face = a;
    f.wait -= DT;
    if (f.wait <= 0 && f.rev > 0.3 && sees(f.x, f.z, p.x, p.z) && mayStrike(W, 0.9)) become(f, 'wind');
  },
  after(W, f, rim) {
    const v = hyp(f.vx, f.vz);
    if (rim && v > 1) {
      offRim(W, f, rim);
      knock(W, f, 0.8);
    }
    if (offWire(W, f)) {
      if (f.mode !== 'sleep') f.rev = Math.min(1, f.rev + REV.wire);
      f.turn *= -1;
      W.events.push({ type: 'topWhip', enemy: f.id, x: f.x, z: f.z, rev: f.rev });
      knock(W, f, 1);
    }
  },
  /** Down again. If it was you that threw it, it isn't finished. */
  settle(W, f, thrown) {
    f.ghost = false;
    f.shot = f.held = 0;
    f.calm = CALM;
    f.knocks = f.twist = 0;
    f.wait = W.rand(REST[0], REST[1]) * W.rules.rest;
    keepIn(f);
    become(f, 'roll');
    f.rev = thrown ? 1 : 0.5;
    if (!thrown) return;
    f.yours = f.calm = YOURS.for;
    f.bowled = [];
    const a = Math.atan2(-f.z, -f.x);
    f.vx = Math.cos(a) * YOURS.speed;
    f.vz = Math.sin(a) * YOURS.speed;
    W.events.push({ type: 'topYours', enemy: f.id, x: f.x, z: f.z });
  },
};

function nap(W, f) {
  become(f, 'sleep');
  W.events.push({ type: 'topNap', enemy: f.id, x: f.x, z: f.z });
}
function wake(W, f) {
  become(f, 'roll');
  f.rev = REV.first;
  f.calm = CALM;
  f.wait = W.rand(0.8, 1.4) * W.rules.rest;
  const a = Math.atan2(W.player.z - f.z, W.player.x - f.x) + f.turn * 0.9;
  f.vx = Math.cos(a) * 4;
  f.vz = Math.sin(a) * 4;
}

/** Rises up on its point and hums, looking at you; then it comes. */
function windUp(W, f) {
  const p = W.player,
    wind = TELL * 0.95 * W.rules.tell;
  f.vx *= 0.86;
  f.vz *= 0.86;
  if (f.modeT < wind - 0.16) f.face = Math.atan2(p.z - f.z, p.x - f.x);
  if (f.modeT < wind) return;
  become(f, 'roll');
  f.rev = Math.max(REV.asleep, f.rev - REV.dart);
  f.vx = Math.cos(f.face) * DART;
  f.vz = Math.sin(f.face) * DART;
  f.wait = W.rand(REST[0], REST[1]) * W.rules.rest;
}

/** Wall, wire, wall, wire: too many of those in too short a time, and it can't tell which way is up. */
function knock(W, f, k) {
  if (f.stun > 0 || f.mode === 'sleep' || f.yours > 0) return;
  f.knocks += k;
  if (f.knocks < SILLY.knocks) return;
  f.knocks = 0;
  f.stun = SILLY.for;
  f.rev = 0.3;
  W.events.push({ type: 'topDizzy', enemy: f.id, x: f.x, z: f.z });
}

/** Yours for a few seconds: from one of them to the next, until it is spent and drops where it is. */
function bowl(W, f) {
  f.yours -= DT;
  f.rev = Math.max(0.3, f.yours / YOURS.for);
  let next = null,
    least = Infinity;
  for (const o of W.enemies) {
    if (o === f || o.dead || o.ghost || f.bowled.includes(o.id)) continue;
    const d = hyp(o.x - f.x, o.z - f.z);
    if (d < f.r + o.r + 0.25) {
      f.bowled.push(o.id);
      const dir = Math.atan2(o.z - f.z, o.x - f.x);
      hitEnemy(W, o, YOURS.dmg, dir, 'shot');
      if (!ENEMIES[o.kind].fixed) {
        o.vx += Math.cos(dir) * 7;
        o.vz += Math.sin(dir) * 7;
      }
      W.events.push({ type: 'bump', x: o.x, z: o.z, speed: 9, heavy: true });
    } else if (d < least) [next, least] = [o, d];
  }
  if (next) {
    const k = YOURS.steer * DT;
    f.vx += (((next.x - f.x) / least) * YOURS.speed - f.vx) * k;
    f.vz += (((next.z - f.z) / least) * YOURS.speed - f.vz) * k;
  }
  f.face = Math.atan2(f.vz, f.vx);
  if (f.yours > 0) return;
  f.yours = 0;
  f.bowled = null;
  f.rev = 0;
  if (--f.hp <= 0) killEnemy(W, f, f.face, 'throw');
  else {
    f.hurt = 1;
    nap(W, f);
  }
}
