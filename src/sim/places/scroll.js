// Scroll. The window sill is one sheet of ice. The lamp thaws it, and for a good second it runs with water; then the cold comes in under the sash and it
// freezes over, black and as smooth as glass. For a while nobody on it can stop or turn. Whoever slides hard into a wire or a wall goes down with a
// bump; and the draught that freezes it sends them all off down the sill to begin with. Give them something to slide into. Lead goes like a curling stone: whatever you throw gets faster the longer it runs. A wire in your hands
// is something to hold on to, and a dash goes where it is pointed.
import { keepIn } from '../../shared/arena.js';
import { hyp } from '../../shared/math.js';
import { TUNE, DT } from '../tuning.js';
import { adrift, carry, light, stands, strike } from './bodies.js';

const GRIP = { you: 0.055, them: 0.014 }; // how much of what your feet want comes true in a tick
const FRONT = 34; // units a second the frost runs
const SKID = 1.9; // times as fast as they walk, once they are going
const HARD = 3; // coming up against something faster than this hurts
const FAST = { gain: 1.1, most: 1.55 }; // what the ice does for a shot of yours: more a second, up to this many times what it had
const DRAUGHT = { you: 3.5, them: 7.5 }; // units a second it has everybody going at, away from the window
const FRESH = 30; // units the frost has run, by when the draught has blown itself out
const TOP = 11; // units a second, and nobody slides faster

export const scroll = {
  tell: 1.7,
  on: 6.2,
  rest: [8, 12],
  shows: 2.4,
  init(P) {
    P.ice = 0; // units it has frozen, out from (x, z)
    P.vx = P.vz = 0; // how you were sliding
    P.on = false; // you are on it
  },
  /** The draught comes in at the window, in one place or another. */
  pick(W, P) {
    P.x = W.odds(-9, 9);
    P.z = -6;
  },
  begins(W, P) {
    P.ice = 0;
    P.on = false;
    for (const f of W.enemies) f.slip = null;
  },
  runs(W, P) {
    P.ice += FRONT * DT;
    you(W, P);
    for (const f of W.enemies) {
      if (!stands(f) || !light(f) || !frozen(P, f)) f.slip = null;
      else slide(W, P, f);
    }
    for (const q of W.shots) skim(P, q);
  },
  ends(W, P) {
    P.ice = 0;
    for (const f of W.enemies) f.slip = null;
  },
};
const frozen = (P, o) => hyp(o.x - P.x, o.z - P.z) < P.ice;

/** Your feet go; you follow. What they have already done this tick is mostly taken back, and what you were doing goes on instead. */
function you(W, P) {
  const p = W.player;
  if (!frozen(P, p) || p.mode === 'hold' || W.mode !== 'play') {
    P.on = false;
    return;
  }
  if (P.on && p.mode !== 'dash') {
    const vx = P.vx + (p.vx - P.vx) * GRIP.you;
    const vz = P.vz + (p.vz - P.vz) * GRIP.you;
    const fast = hyp(vx, vz);
    const k = fast > TOP ? TOP / fast : 1;
    const wantX = p.x + (vx * k - p.vx) * DT;
    const wantZ = p.z + (vz * k - p.vz) * DT;
    p.vx = vx * k;
    p.vz = vz * k;
    p.x = wantX;
    p.z = wantZ;
    keepIn(p);
    // Off the wall you come, a little.
    if (hyp(p.x - wantX, p.z - wantZ) > 0.01) {
      p.vx = p.vx * 0.5 + (p.x - wantX) * 30;
      p.vz = p.vz * 0.5 + (p.z - wantZ) * 30;
    }
  }
  if (!P.on && p.mode !== 'dash' && P.ice < FRESH) {
    const d = hyp(p.x - P.x, p.z - P.z) || 1;
    p.vx += ((p.x - P.x) / d) * DRAUGHT.you;
    p.vz += ((p.z - P.z) / d) * DRAUGHT.you;
  }
  P.on = true;
  // Out of a dash you keep a good part of it: that is the fun of ice.
  const most = p.mode === 'dash' ? Math.min(1, (TUNE.speed * 1.5) / (hyp(p.vx, p.vz) || 1)) : 1;
  P.vx = p.vx * most;
  P.vz = p.vz * most;
}
/** The same for them. Whatever moved them, legs or a blow, it is the going that lasts. */
function slide(W, P, f) {
  const o = f.slip;
  if (!o) {
    const d = hyp(f.x - P.x, f.z - P.z) || 1;
    const k = P.ice < FRESH ? DRAUGHT.them / d : 0;
    f.slip = { x: f.x, z: f.z, vx: (f.x - P.x) * k, vz: (f.z - P.z) * k, again: 0 };
    return;
  }
  const mx = (f.x - o.x) / DT;
  const mz = (f.z - o.z) / DT;
  // A blow has them going at once. Legs don't, and then they have twice the way on them that they meant.
  const blow = hyp(f.vx, f.vz) > TUNE.speed;
  const grip = blow ? 0.5 : GRIP.them;
  const more = blow ? 1 : SKID;
  let vx = o.vx + (mx * more - o.vx) * grip;
  let vz = o.vz + (mz * more - o.vz) * grip;
  const v = hyp(vx, vz);
  if (v > TOP) {
    vx *= TOP / v;
    vz *= TOP / v;
  }
  carry(W, f, (vx - mx) * DT, (vz - mz) * DT);
  // Along a wall it goes on sliding; what went into the wall is what it feels.
  const lostX = vx - (f.x - o.x) / DT;
  const lostZ = vz - (f.z - o.z) / DT;
  if (hyp(lostX, lostZ) > HARD) {
    if (W.t >= o.again) bump(W, f, Math.atan2(lostZ, lostX));
    vx -= lostX * 0.9;
    vz -= lostZ * 0.9;
  }
  o.x = f.x;
  o.z = f.z;
  o.vx = vx;
  o.vz = vz;
}
function bump(W, f, dir) {
  const x = f.x + Math.cos(dir) * f.r;
  const z = f.z + Math.sin(dir) * f.r;
  f.slip.again = W.t + 1.2;
  strike(W, f, 1, dir + Math.PI, 4, 1.1);
  W.events.push({ type: 'placehit', place: 'scroll', x, z, enemy: f.id });
}
function skim(P, q) {
  if (!adrift(q) || !q.mine || q.lies || !frozen(P, q)) return;
  q.skim ||= 1;
  if (q.skim >= FAST.most) return;
  const k = 1 + FAST.gain * DT;
  q.skim *= k;
  q.vx *= k;
  q.vz *= k;
}
