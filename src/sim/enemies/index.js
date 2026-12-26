// Things lost in the piano. Each is one idea about string:
//   thimble  - shot worth catching           marble    - a cannonball, if you are holding when it arrives
//   cushion  - nothing but a trap will do    scissors  - the end of your best string
//   metronome - all of it, on the beat       key      - its key, which has to be caught
//   bunny    - two of it for every shot, and none for a trap    moth - eats the string you leave standing
//   cymbal   - a crash that any string will stop
//   mother   - eats her young to grow back, unless a string stands between them
import { keepIn, keepOver } from '../../shared/arena.js';
import { hyp } from '../../shared/math.js';
import { ENEMIES } from './registry.js';
import { become, blocked, squeezed } from './behaviour.js';
import { separateEnemies } from './collisions.js';
import { marble, marbleMeetsString, runDownPlayer, carryMarble } from './piano/marble.js';
import { key } from './piano/key.js';
import { metronome } from './piano/metronome.js';
import { cushion } from './piano/pincushion.js';
import { bunny } from './piano/bunny.js';
import { moth } from './piano/moth.js';
import { cymbal } from './piano/cymbal.js';
import { mother } from './piano/mother.js';
import { scissors } from './piano/scissors.js';
import { thimble } from './piano/thimble.js';
import { bobbin, fork, bell } from './piano/workbench.js';
import { tossed } from '../places/bodies.js';
import { wading } from '../road/fittings.js';
import { NIGHTS } from '../instruments/index.js';
import { DT } from '../tuning.js';

Object.assign(ENEMIES, {
  thimble,
  marble,
  cushion,
  scissors,
  metronome,
  key,
  bobbin,
  fork,
  bell,
  bunny,
  moth,
  cymbal,
  mother,
  ...Object.assign({}, ...NIGHTS.map(night => night.enemies)),
});

export function stepEnemies(W) {
  const n = W.enemies.length; // whoever joins during this tick begins on the next
  for (let i = 0; i < n; i++) {
    const f = W.enemies[i];
    if (f.dead || (W.playing.fermata && !(f.enter > 0))) continue; // held, but nobody hangs in the air
    const kind = ENEMIES[f.kind];
    f.modeT += DT;
    f.hurt = Math.max(0, f.hurt - DT * 4);
    if (kind.fixed) kind.step(W, f);
    else if (f.enter > 0 && falling(W, f)) continue;
    else if (f.toss && tossed(W, f)) continue;
    else if (f.shot) carryMarble(W, f);
    else move(W, f, kind);
  }
  if (W.playing.fermata) return;
  separateEnemies(W);
  if (W.player.mode === 'dash') return; // through everything
  for (const f of W.enemies) if (!f.ghost && !f.dead && !ENEMIES[f.kind].fixed) jostle(W, f, ENEMIES[f.kind]);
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
  if (f.stun > 0 && !kind.steady) shaken(f, kind);
  else kind.step(W, f);
  const k = f.ghost || kind.flies?.(f) ? 1 : wading(W, f);
  f.x += f.vx * DT * k;
  f.z += f.vz * DT * k;
  if (!kind.rolls && f.mode !== 'snip' && !kind.flies?.(f)) blocked(W, f);
  // what is up in the air passes over a wall as it does over a wire
  const rim = f.ghost && kind.flies?.(f) ? keepOver(f) : keepIn(f);
  squeezed(W, f, rim);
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
  if (kind.rolls && d < gap + 0.1 && marbleMeetsString(W, f, dx, dz)) return;
  if (d >= gap || (kind.rolls && runDownPlayer(W, f, dx / d, dz / d))) return;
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
