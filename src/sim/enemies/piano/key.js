// The Metronome's winding key, loose. It runs the rim like a mouse along a skirting board, and turns back at wire.
// Shot only knocks it still for a moment. Shut it in.
import { depthInside, nearestEdge } from '../../../shared/arena.js';
import { hyp } from '../../../shared/math.js';
import { DT } from '../../tuning.js';
import { become, go, kindOf } from '../behaviour.js';

const RUN = { speed: 7.5, for: 2.1, tire: 0.86, least: 0.6 }; // each run is that much shorter than the last
const REST = { for: 0.9, more: 1.18, most: 2.4 }; // and each rest that much longer
const REEL = 1.3;
const OFF = 1.35; // it keeps this far from the rim
const TURN = 0.35; // least seconds between one change of mind and the next
const SHY = 3.4; // it won't run past you nearer than this
const SPIN = 38; // radians a second, fresh

export const key = {
  r: 0.8,
  hp: 1,
  weight: 0.5,
  trapOnly: true,
  init(W, f) {
    f.mode = 'run';
    f.way = f.x < 0 ? 1 : -1; // round the rim, as nearestEdge runs or against it
    f.runs = RUN.for;
    f.rests = REST.for;
    f.turned = 0;
    f.spin = SPIN;
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost) return 0;
    if (by === 'chord') return dmg;
    f.vx = Math.cos(dir) * 6;
    f.vz = Math.sin(dir) * 6;
    become(f, 'reel');
    W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 10, heavy: false });
    return 0;
  },
  step(W, f) {
    f.turned = Math.max(0, f.turned - DT);
    if (f.mode === 'run') run(W, f);
    else {
      go(f, 0, 0, f.mode === 'rest' ? 0.12 : 0.05);
      f.spin *= f.mode === 'rest' ? 0.985 : 0.95;
      if (f.modeT > (f.mode === 'rest' ? f.rests : REEL)) off(W, f);
    }
  },
};

function run(W, f) {
  const e = nearestEdge(f.x, f.z);
  if (f.turned <= 0 && stopped(W, f, e)) {
    f.way *= -1;
    f.turned = TURN;
  }
  const left = 1 - f.modeT / f.runs;
  const inward = (OFF - depthInside(f.x, f.z)) * 1.2;
  const a = Math.atan2(e.tz * f.way + e.nz * inward, e.tx * f.way + e.nx * inward);
  go(f, a, RUN.speed * Math.min(1, 0.35 + left * 2), 0.18);
  f.face = Math.atan2(f.vz, f.vx);
  f.spin += (SPIN * (0.4 + 0.6 * left) - f.spin) * 0.1;
  if (left > 0) return;
  become(f, 'rest');
  f.runs = Math.max(RUN.least, f.runs * RUN.tire);
  f.rests = Math.min(REST.most, f.rests * REST.more);
}
/** Wire, the case, or you, in the way it is going. */
function stopped(W, f, e) {
  if (f.leans) return true;
  const boss = kindOf(W, 'metronome');
  return (!!boss && ahead(f, e, boss, boss.r + f.r + 0.4)) || ahead(f, e, W.player, SHY);
}
function ahead(f, e, o, near) {
  const dx = o.x - f.x;
  const dz = o.z - f.z;
  return hyp(dx, dz) < near && (dx * e.tx + dz * e.tz) * f.way > 0;
}
/** Off again, away from you. */
function off(W, f) {
  const e = nearestEdge(f.x, f.z);
  const p = W.player;
  become(f, 'run');
  f.way = (f.x - p.x) * e.tx + (f.z - p.z) * e.tz < 0 ? -1 : 1;
  f.spin = SPIN;
}
