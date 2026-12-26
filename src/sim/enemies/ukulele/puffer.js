// The Puffer: a blow-up fish, let off somebody's pool party, and the largest thing at the round end of the floor or the small one. Empty, it
// bobs after you. Then it breathes in until it is tight as a drum and comes down on you, three times. All the air in the world is held in by one
// skin, and a wire is sharp: let it land on a string, or throw something at it while it is full, and it goes off round the room like a
// let-go balloon and ends up flat. A flat one is easily shut in. Each trap costs it a patch, and it leaves over the waist for the other end.
// Patched once, it shakes the sand up wherever it lands, and doesn't sit there full any more: it blows a raspberry, and comes at you on it.
import { FLOOR, keepIn, sees, wayTo } from '../../../shared/arena.js';
import { hurtPlayer } from '../../combat.js';
import { clamp, hyp, lerp, smooth } from '../../../shared/math.js';
import { isTaut, nearestOnString, stringOf } from '../../strings/wire.js';
import { shoot } from '../../shots.js';
import { DT } from '../../tuning.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';

const EMPTY = 1.3; // units across the middle, half
const FULL = 2.05;
const FLAT = 1.1;
const BOB = 2.3;
const FILL = 1.7; // the warning is this many times the usual one
const SQUAT = 0.42; // seconds between two jumps: it is looking at where you are now
const AIR = 0.7; // seconds in each
const LEAD = 0.38; // seconds ahead of you that it aims: keep running straight and you run under it
const JUMPS = 3; // and one more for every patch
const TIGHT = 2.1; // seconds it sits there full, wondering what to do about it
const LOOSE = { for: 1.7, speed: [17, 7], curl: 5.5 }; // let go: seconds, units a second from and to, radians a second
const LIE = 3.6; // seconds flat out
const OVER = 1.15; // seconds going over the waist
const PEBBLES = 7;
const JET = { tell: 0.75, speed: 18.5, for: 1.05, bounces: 2 }; // a raspberry: seconds of puckering, units a second, seconds of it
const SPENT = 1.5; // seconds flat out after one: its own doing, so not for long
const REST = [1.6, 2.4];

export const puffer = {
  r: EMPTY,
  hp: 3,
  weight: 3,
  trapOnly: true,
  big: true,
  flies: f => f.mode === 'leap' || f.mode === 'away',
  init(W, f) {
    f.air = 0.35; // 0 flat .. 1 full
    f.leap = 0; // 0..1 through a jump
    f.jumps = 0;
    f.fromX = f.toX = f.x;
    f.fromZ = f.toZ = f.z;
    f.spin = 0;
    f.wind = 0; // 0..1 how far its lips are out
    f.lie = LIE;
    f.knocks = 0;
    f.lost = false; // shut in: it is about to leave
    f.wait = 1.5;
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost || f.lost) return 0;
    if (by === 'chord') {
      f.lost = f.hp > 1;
      return 1;
    }
    if (f.air > 0.8) letGo(W, f, dir);
    else {
      f.vx += Math.cos(dir) * 5;
      f.vz += Math.sin(dir) * 5;
      W.events.push({ type: 'pufferboing', enemy: f.id, x: f.x, z: f.z });
    }
    return 0;
  },
  step(W, f) {
    const p = W.player,
      at = Math.atan2(p.z - f.z, p.x - f.x),
      seen = sees(f.x, f.z, p.x, p.z);
    if (f.lost) return leaveOver(W, f);
    if (f.mode === 'away') return flyOver(W, f);
    if (f.mode === 'walk') {
      swell(f, 0.35, 1.2);
      face(f, at, 3);
      const bob = Math.max(0, Math.sin(f.modeT * 5.2));
      go(f, seen ? at : wayTo(f.x, f.z, p.x, p.z), BOB * (0.35 + bob), 0.12);
      f.wait -= DT;
      if (f.wait <= 0 && mayStrike(W, 1.8)) {
        become(f, 'aim');
        f.jumps = 0;
      }
    } else if (f.mode === 'aim') {
      const wind = TELL * FILL * W.rules.tell;
      go(f, 0, 0, 0.2);
      face(f, at, 4);
      f.air = Math.max(f.air, lerp(0.35, 1, smooth(f.modeT / wind)));
      f.r = lerp(EMPTY, FULL, (f.air - 0.35) / 0.65);
      if (f.modeT >= wind) become(f, 'squat');
    } else if (f.mode === 'squat') {
      go(f, 0, 0, 0.3);
      face(f, at, 7);
      if (f.modeT >= SQUAT * W.rules.tell) jump(W, f);
    } else if (f.mode === 'leap') fall(W, f);
    else if (f.mode === 'tight') {
      go(f, 0, 0, 0.2);
      face(f, at, 2);
      // Mended once already, it has had enough of sitting there.
      if (f.hp < puffer.hp) {
        const wind = JET.tell * W.rules.tell;
        f.wind = clamp((f.modeT - 0.5) / wind);
        if (f.modeT < 0.5 + wind - 0.15) face(f, at, 8);
        if (f.wind < 1) return;
        return jet(W, f);
      }
      if (f.modeT < TIGHT * W.rules.rest) return;
      become(f, 'walk');
      f.wait = W.rand(REST[0], REST[1]) * W.rules.rest;
    } else if (f.mode === 'loose') whizz(W, f);
    else if (f.mode === 'jet') blurt(W, f);
    else {
      // Flat, or shaken.
      swell(f, 0, 6);
      f.spin = 0;
      go(f, 0, 0, 0.1);
      if (f.modeT < f.lie) return;
      become(f, 'walk');
      f.wait = W.rand(REST[0], REST[1]) * W.rules.rest;
    }
  },
  after(W, f, rim) {
    if (f.mode !== 'jet') return;
    // A wire it runs into is as sharp as one it lands on.
    const s = f.leans && stringOf(W, f.leans);
    if (s) {
      if (!s.old) s.wear += 0.34;
      s.amp = 1;
      return letGo(W, f, f.face + Math.PI);
    }
    if (!rim) return;
    const into = Math.cos(f.face) * rim.nx + Math.sin(f.face) * rim.nz;
    if (into >= 0) return;
    f.face = Math.atan2(Math.sin(f.face) - 2 * into * rim.nz, Math.cos(f.face) - 2 * into * rim.nx);
    W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 13, heavy: true });
    if (++f.knocks > JET.bounces) f.modeT = JET.for;
  },
};

function swell(f, to, rate) {
  f.air += clamp(to - f.air, -rate * DT, rate * DT);
  f.r = f.air < 0.35 ? lerp(FLAT, EMPTY, f.air / 0.35) : lerp(EMPTY, FULL, (f.air - 0.35) / 0.65);
}

/** Up, over any wire, and down on where you are going. */
function jump(W, f) {
  const p = W.player,
    spot = { x: p.x + p.vx * LEAD, z: p.z + p.vz * LEAD, r: FULL };
  keepIn(spot);
  f.fromX = f.x;
  f.fromZ = f.z;
  f.toX = spot.x;
  f.toZ = spot.z;
  f.vx = f.vz = 0;
  f.air = 1;
  f.r = FULL;
  f.ghost = true;
  f.jumps++;
  become(f, 'leap');
  W.events.push({ type: 'pufferjump', enemy: f.id, x: f.toX, z: f.toZ, n: f.jumps });
}
function fall(W, f) {
  f.leap = Math.min(1, f.modeT / (AIR * W.rules.tell));
  f.x = lerp(f.fromX, f.toX, f.leap);
  f.z = lerp(f.fromZ, f.toZ, f.leap);
  f.vx = f.vz = 0;
  if (f.leap < 1) return;
  f.leap = 0;
  f.ghost = false;
  const p = W.player;
  W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 14, heavy: true });
  const under = hyp(p.x - f.x, p.z - f.z) < f.r + p.r * 0.5 && p.mode !== 'dash';
  // It is the wire that decides, even one in your hands.
  for (const s of W.strings) {
    if (!isTaut(s)) continue;
    const n = nearestOnString(f.x, f.z, s);
    if (n.d > f.r * 0.85) continue;
    s.amp = Math.max(s.amp, 0.9);
    s.at = n.t;
    if (!s.old && s.mode === 'set') s.wear += 0.34;
    W.events.push({ type: 'pluck', string: s.id, x: n.x, z: n.z, amp: s.amp });
    return letGo(W, f, Math.atan2(f.z - n.z, f.x - n.x));
  }
  if (under) hurtPlayer(W, f.x, f.z);
  const more = f.jumps < JUMPS + puffer.hp - f.hp,
    // The last one shakes the sand up; and by and by, so do the others.
    n = more ? (puffer.hp - f.hp) * 2 + (f.hp < puffer.hp ? 1 : 0) : PEBBLES;
  become(f, more ? 'squat' : 'tight');
  if (!n) return;
  const at = Math.atan2(p.z - f.z, p.x - f.x);
  for (let i = 0; i < n; i++) {
    const a = at + (i - (n - 1) / 2) * 0.42;
    shoot(W, f.x + Math.cos(a) * f.r, f.z + Math.sin(a) * f.r, a, 7 * W.rules.shot, { from: f.id });
  }
  W.events.push({ type: 'spit', enemy: f.id, kind: f.kind, ammo: 'lead', x: f.x, z: f.z, dir: at });
}

/** All of it at once, out of the wrong end, and it is off. Up on one wall and away off the next, unless there is a wire. */
function jet(W, f) {
  f.wind = 0;
  f.knocks = 0;
  become(f, 'jet');
  W.events.push({ type: 'pufferjet', enemy: f.id, x: f.x, z: f.z, dir: f.face });
}
function blurt(W, f) {
  const p = W.player,
    k = f.modeT / JET.for,
    v = JET.speed * W.rules.shot ** 0.5 * (1 - 0.45 * k);
  f.air = lerp(1, 0.4, k);
  f.r = lerp(FULL, EMPTY, k);
  f.vx = Math.cos(f.face) * v;
  f.vz = Math.sin(f.face) * v;
  if (!f.did && p.mode !== 'dash' && hyp(p.x - f.x, p.z - f.z) < f.r + p.r * 0.7) f.did = hurtPlayer(W, f.x, f.z);
  if (k < 1) return;
  f.did = false;
  f.lie = SPENT;
  become(f, 'flat');
  W.events.push({ type: 'pufferflat', enemy: f.id, x: f.x, z: f.z });
}

/** Out comes the stopper. */
function letGo(W, f, dir) {
  become(f, 'loose');
  f.lie = LIE;
  f.did = false;
  f.ghost = true; // too quick to be shut in, or hit, until it has run out
  f.curl = W.rand() < 0.5 ? -1 : 1;
  f.vx = Math.cos(dir) * LOOSE.speed[0];
  f.vz = Math.sin(dir) * LOOSE.speed[0];
  W.hitstop = Math.max(W.hitstop, 0.05);
  W.events.push({ type: 'pufferpop', enemy: f.id, x: f.x, z: f.z, dir });
}
function whizz(W, f) {
  const k = f.modeT / LOOSE.for,
    v = lerp(LOOSE.speed[0], LOOSE.speed[1], k),
    a = Math.atan2(f.vz, f.vx) + f.curl * LOOSE.curl * Math.sin(k * 9) * DT;
  f.air = Math.max(0, 1 - k);
  f.r = lerp(FULL, FLAT, Math.min(1, k * 2.5));
  f.vx = Math.cos(a) * v;
  f.vz = Math.sin(a) * v;
  f.face = a + Math.PI; // the wind comes out of its mouth
  f.spin += DT * 20 * (1 - k);
  if (k < 1) return;
  f.ghost = false;
  f.vx *= 0.3;
  f.vz *= 0.3;
  become(f, 'flat');
  W.events.push({ type: 'pufferflat', enemy: f.id, x: f.x, z: f.z });
}

/** Out through the top, a patch the worse for it, and over the waist. */
function leaveOver(W, f) {
  f.lost = false;
  const spot = { x: (f.x < FLOOR.half * 0.15 ? 1 : -1) * FLOOR.half * 0.62, z: W.rand(-2, 2), r: FULL };
  keepIn(spot);
  f.fromX = f.x;
  f.fromZ = f.z;
  f.toX = spot.x;
  f.toZ = spot.z;
  f.vx = f.vz = 0;
  f.ghost = true;
  become(f, 'away');
  W.events.push({ type: 'vault', enemy: f.id, x: f.x, z: f.z, hp: f.hp });
}
function flyOver(W, f) {
  const k = Math.min(1, f.modeT / OVER);
  f.leap = k;
  f.air = 0.35 + 0.45 * (1 - k);
  f.x = lerp(f.fromX, f.toX, k);
  f.z = lerp(f.fromZ, f.toZ, k) + Math.sin(k * Math.PI * 4) * 0.7 * (1 - k);
  f.face = Math.atan2(f.fromZ - f.toZ, f.fromX - f.toX);
  f.vx = f.vz = 0;
  if (k < 1) return;
  f.leap = 0;
  f.ghost = false;
  f.r = EMPTY;
  f.wait = W.rand(REST[0], REST[1]) * 0.7 * W.rules.rest;
  become(f, 'walk');
  W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 12, heavy: true });
}
