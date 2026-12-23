// Things lost in the piano. Each is one idea about string:
//   thimble  - shot worth catching           marble    - a cannonball, if you are holding when it arrives
//   scissors - the end of your best string   metronome - all of it, on the beat
import { hyp, keepIn } from './geometry.js';
import { KINDS } from './foes/kinds.js';
import { become, blocked } from './foes/common.js';
import { crowd } from './foes/crowd.js';
import { marble, metYourWire, ranDown, ride } from './foes/marble.js';
import { metronome } from './foes/metronome.js';
import { scissors } from './foes/scissors.js';
import { thimble } from './foes/thimble.js';
import { DT } from './tuning.js';

Object.assign(KINDS, { thimble, marble, scissors, metronome });

export function stepFoes(W) {
  const n = W.foes.length; // whoever joins during this tick begins on the next
  for (let i = 0; i < n; i++) {
    const f = W.foes[i];
    if (f.dead) continue;
    const kind = KINDS[f.kind];
    f.modeT += DT;
    f.hurt = Math.max(0, f.hurt - DT * 4);
    if (kind.fixed) kind.step(W, f);
    else if (f.enter > 0 && falling(W, f)) continue;
    else if (f.shot) ride(W, f);
    else move(W, f, kind);
  }
  crowd(W);
  if (W.player.mode === 'dash') return; // through everything
  for (const f of W.foes) if (!f.ghost && !f.dead && !KINDS[f.kind].fixed) jostle(W, f, KINDS[f.kind]);
}

/** Still in the air? The tick it lands, it begins. */
function falling(W, f) {
  f.enter -= DT;
  if (f.enter > 0) return true;
  f.enter = 0;
  f.ghost = false;
  f.modeT = 0;
  W.events.push({ type: 'bump', x: f.x, z: f.z, speed: 9, heavy: f.kind !== 'thimble' });
  return false;
}

function move(W, f, kind) {
  if (f.stun > 0) shaken(f, kind);
  else kind.step(W, f);
  f.x += f.vx * DT;
  f.z += f.vz * DT;
  if (!kind.rolls && f.mode !== 'snip') blocked(W, f);
  const rim = keepIn(f);
  kind.after?.(W, f, rim);
}

function shaken(f, kind) {
  f.stun -= DT;
  f.vx *= 0.88;
  f.vz *= 0.88;
  if (f.mode === 'reel') return;
  if (kind.rolls) become(f, 'roll');
  else if (f.mode !== 'stuck' && f.mode !== 'snip') become(f, 'reel');
  if (f.kind === 'thimble') f.tilt = 0;
}

/** A rolling marble hurts; anything else only shoulders you aside. */
function jostle(W, f, kind) {
  const p = W.player;
  const dx = p.x - f.x;
  const dz = p.z - f.z;
  const d = hyp(dx, dz) || 1;
  const gap = f.r + p.r * 0.7;
  if (kind.rolls && d < gap + 0.1 && metYourWire(W, f, dx, dz)) return;
  if (d >= gap || (kind.rolls && ranDown(W, f, dx / d, dz / d))) return;
  p.x += (dx / d) * (gap - d);
  p.z += (dz / d) * (gap - d);
  if (!keepIn(p)) return;
  // your back is to the rim, so it is the other one that has to give
  const left = gap - hyp(p.x - f.x, p.z - f.z);
  if (left <= 0) return;
  f.x -= (dx / d) * left;
  f.z -= (dz / d) * left;
  keepIn(f);
}
