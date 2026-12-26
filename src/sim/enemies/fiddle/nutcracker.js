// The Nutcracker: a wooden soldier who takes everything at the walk, and everything in step. However many of them there are, they put down the
// same foot. To him a wire is a nut: he marches up to it, takes it in his jaw, and cracks it. While it is in his teeth it is still your wire,
// though. Let one go in there, or dash through it, and it rattles him so that he can't tell left from right.
//   He has walnuts too, and spits them. A walnut that you send back cracks on whoever it hits, and the two halves go on.
//   The Drum Major is a champion of them. With him about they march at the double, and the first trap only teaches him where the wire is thin.
import { sees, wayTo } from '../../../shared/arena.js';
import { clamp, hyp, turn } from '../../../shared/math.js';
import { AMMO } from '../../ammo.js';
import { shoot } from '../../shoot.js';
import { DT } from '../../tuning.js';
import { dropString, isTaut, nearestOnString, stringOf } from '../../strings/wire.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';
import { lands } from '../../combat.js';

const BEAT = 0.44; // seconds to a step
const DOUBLE = 0.31; // and at the double
const WHEEL = 4; // steps before he may turn, and then by an eighth of the compass
const STRIDE = 1.25; // units to a step
const NUT = { speed: 10.4, wind: 1.05, rest: [2.2, 3.4], spread: 0.3 };
const JAW = 1.15; // to crack a wire, against the usual warning
const CHEW = 0.6; // seconds of enjoying it
const RATTLED = 2.3; // seconds with his teeth going
const KNOCKED = 0.9;
const EIGHTH = Math.PI / 4;

/** Which step the whole company is on, and how far through it: all of them go by the same clock. */
function drill(W) {
  let beat = BEAT;
  for (const f of W.enemies) if (f.kind === 'nutcracker' && f.champion && !f.dead) beat = DOUBLE;
  STEP.beat = beat;
  STEP.n = Math.floor(W.t / beat);
  STEP.k = W.t / beat - STEP.n;
  return STEP;
}
const STEP = { n: 0, k: 0.5, beat: BEAT };

export const nutcracker = {
  r: 0.95,
  hp: 2,
  weight: 1.6,
  init(W, f) {
    f.jaw = 0; // 0..1, how far open
    f.prey = 0; // the wire in it
    f.way = f.face; // which way he is marching
    f.foot = 0; // the step he is on, for the eye
    f.turn = W.rand() < 0.5 ? -1 : 1;
    f.dizzy = 0; // seconds of it
    f.wiser = false;
    f.wait = W.rand(1, 1.8);
  },
  crown(W, f) {
    f.hp = f.maxHp = 5;
    f.r = 1.15;
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost) return 0;
    if (by === 'chord') {
      if (!f.champion || f.wiser) return f.hp;
      // He was in the last war. Out through the nearest side of it.
      f.wiser = true;
      f.stun = 0;
      f.out = true;
      return 2;
    }
    f.vx = Math.cos(dir) * 8;
    f.vz = Math.sin(dir) * 8;
    if (f.mode !== 'reel') f.dizzy = KNOCKED;
    f.jaw = 0;
    become(f, 'reel');
    return f.champion ? Math.min(1, dmg) : Math.min(dmg, by === 'arrow' ? 2 : dmg);
  },
  step(W, f) {
    const p = W.player,
      { n, k, beat } = drill(W),
      at = Math.atan2(p.z - f.z, p.x - f.x);
    f.foot = n;
    if (f.out) return breakOut(W, f);
    if (f.mode === 'walk') {
      f.jaw = Math.max(0, f.jaw - DT * 6);
      const d = hyp(p.x - f.x, p.z - f.z),
        seen = sees(f.x, f.z, p.x, p.z);
      if (n !== f.last) {
        f.last = n;
        W.events.push({ type: 'nutstep', enemy: f.id, x: f.x, z: f.z, n });
        // Only on the first of the bar, and only by the book.
        if (n % WHEEL === 0) {
          const want = seen ? at + f.turn * (d < 4.5 ? 2 : d > 8 ? 0 : 0.8) : wayTo(f.x, f.z, p.x, p.z);
          f.way = Math.round(want / EIGHTH) * EIGHTH;
          if (d < 4.5) f.turn *= -1;
        }
      }
      face(f, f.way, 11);
      // Up on the one, and down: he goes in jerks, like all clockwork.
      go(f, f.way, (STRIDE / beat) * 1.7 * Math.max(0, Math.sin(k * Math.PI)), 0.5);
      f.wait -= DT;
      const s = f.leans && stringOf(W, f.leans);
      if (s && s.mode === 'set' && !s.old && f.modeT > 0.3) return bite(W, f, s);
      if (f.wait <= 0 && seen && d > 3.4 && mayStrike(W, 0.6)) become(f, 'aim');
    } else if (f.mode === 'aim') {
      const wind = TELL * NUT.wind * W.rules.tell;
      go(f, 0, 0, 0.3);
      if (f.modeT < wind - 0.18) face(f, at, 8);
      f.jaw = clamp(f.modeT / (wind * 0.6));
      if (f.modeT < wind) return;
      const many = f.champion ? 3 : 1;
      for (let i = 0; i < many; i++) {
        const a = f.face + (i - (many - 1) / 2) * NUT.spread;
        shoot(W, f.x + Math.cos(a) * f.r, f.z + Math.sin(a) * f.r, a, NUT.speed * W.rules.shot, {
          from: f.id,
          ammo: 'walnut',
          r: 0.33,
        });
      }
      W.events.push({ type: 'spit', enemy: f.id, x: f.x, z: f.z, dir: f.face });
      f.wait = W.rand(NUT.rest[0], NUT.rest[1]) * W.rules.rest;
      become(f, 'walk');
    } else if (f.mode === 'bite') chewOn(W, f);
    else if (f.mode === 'chew') {
      go(f, 0, 0, 0.3);
      f.jaw = 0.35 + 0.35 * Math.sin(f.modeT * 22);
      if (f.modeT > CHEW) become(f, 'walk');
    } else {
      // Rattled, or knocked over.
      go(f, 0, 0, 0.08);
      f.prey = 0;
      f.jaw = 0.3 + 0.3 * Math.sin(f.modeT * 34);
      if (f.modeT < f.dizzy) return;
      f.wait = Math.max(f.wait, 0.7);
      become(f, 'walk');
    }
  },
};

function bite(W, f, s) {
  f.prey = s.id;
  f.jaw = 0;
  f.vx = f.vz = 0;
  become(f, 'bite');
  W.events.push({ type: 'nutbite', enemy: f.id, x: f.x, z: f.z, string: s.id });
}
/** The handle goes down, and down. */
function chewOn(W, f) {
  const s = stringOf(W, f.prey),
    p = W.player,
    wind = TELL * JAW * W.rules.tell * (f.champion ? 0.75 : 1);
  f.vx = f.vz = 0;
  f.jaw = clamp(1 - f.modeT / wind);
  if (!isTaut(s)) return become(f, 'walk');
  const n = nearestOnString(f.x, f.z, s);
  if (n.d > f.r + 0.7) return become(f, 'walk'); // pulled out from between his teeth
  face(f, Math.atan2(n.z - f.z, n.x - f.x), 9);
  for (const e of W.events)
    if (
      e.string === s.id &&
      ((e.type === 'loose' && e.power > 0.15) || (e.type === 'pluck' && e.amp >= 0.6 && p.mode === 'dash'))
    ) {
      f.dizzy = RATTLED;
      become(f, 'reel');
      lands(W, 0.07);
      W.events.push({ type: 'nutrattle', enemy: f.id, x: f.x, z: f.z });
      return;
    }
  if (f.modeT < wind) return;
  dropString(W, s, n.x, n.z);
  become(f, 'chew');
  W.events.push({ type: 'nutcrack', enemy: f.id, x: n.x, z: n.z });
}
/** Through the side of the trap that is nearest, at the double. */
function breakOut(W, f) {
  f.out = false;
  let best = null,
    least = Infinity;
  for (const s of W.strings) {
    if (s.mode !== 'set') continue;
    const { d } = nearestOnString(f.x, f.z, s);
    if (d < least) [best, least] = [s, d];
  }
  become(f, 'walk');
  f.wait = 1;
  if (!best) return;
  const n = nearestOnString(f.x, f.z, best);
  f.way = f.face = Math.atan2(n.z - f.z, n.x - f.x);
  dropString(W, best, n.x, n.z);
  W.events.push({ type: 'nutcrack', enemy: f.id, x: n.x, z: n.z, salute: true });
}

const HALVES = 0.62; // radians either side
AMMO.walnut = {
  hit(W, q, f, dir) {
    if (q.chip || q.dead) return; // or caught in a mitten
    const v = hyp(q.vx, q.vz) * 0.8;
    for (const side of [-1, 1])
      shoot(W, f.x, f.z, turn(0, dir + side * HALVES), v, {
        mine: true,
        chip: true,
        ammo: 'walnut',
        r: 0.24,
        volley: q.volley,
        struck: [f.id],
      });
    W.events.push({ type: 'nutsplit', x: q.x, z: q.z, dir });
  },
};
