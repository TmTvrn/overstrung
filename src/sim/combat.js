// Who hurts whom.
import { hyp } from '../shared/math.js';
import { ENEMIES } from './enemies/registry.js';
import { dropString, stringOf } from './strings/wire.js';

/** Everything stands still for a moment, because that landed. Seconds. */
export function lands(W, s) {
  W.hitstop = Math.max(W.hitstop, s);
}

/** Something at (x,z) hits you. False if it could not. */
export function hurtPlayer(W, x, z) {
  const p = W.player;
  if (p.safe > 0 || W.mode !== 'play') return false;
  if (W.shield) {
    W.shield = false;
    p.safe = W.rules.mercy;
    W.events.push({ type: 'shield', x: p.x, z: p.z });
    return true;
  }
  p.hp -= 1;
  p.safe = W.rules.mercy;
  W.hitstop = 0.12;
  const d = hyp(p.x - x, p.z - z) || 1;
  p.vx += ((p.x - x) / d) * 9;
  p.vz += ((p.z - z) / d) * 9;
  W.events.push({ type: 'hurt', x: p.x, z: p.z, hp: p.hp });
  if (p.hp <= 0) {
    W.mode = 'lost';
    const s = stringOf(W, p.string);
    if (s) dropString(W, s);
    W.events.push({ type: 'lost' });
  }
  return true;
}

/** One turn of wire back on the reel. */
export function mend(W) {
  const p = W.player;
  if (p.hp >= p.maxHp) return;
  p.hp++;
  W.events.push({ type: 'mend', x: p.x, z: p.z, hp: p.hp });
}

/** Every blow on an enemy lands here. True if it did any harm. `by`: 'shot', 'arrow', 'whip' or 'chord'. A kind may soften or refuse it with its own hit(). */
export function hitEnemy(W, f, dmg, dir, by) {
  if (f.dead) return false;
  const kind = ENEMIES[f.kind];
  if (kind.hit) dmg = kind.hit(W, f, dmg, dir, by);
  if (!(dmg > 0)) return false;
  f.hp -= dmg;
  f.hurt = 1;
  W.events.push({ type: 'hit', enemy: f.id, x: f.x, z: f.z, dmg, dir, by });
  if (f.hp <= 0 && !f.keep) {
    lands(W, 0.05);
    killEnemy(W, f, dir, by);
  }
  return true;
}
/** The boss is down. That is the end of the night, unless it is an encore. Everyone else goes with it. */
export function curtain(W, boss) {
  for (const q of W.shots) if (!q.mine) q.dead = true;
  for (const o of W.enemies) if (o !== boss && !o.dead) killEnemy(W, o, Math.PI / 2, 'end');
  if (W.encore || W.mode !== 'play') return;
  W.mode = 'won';
  W.events.push({ type: 'won' });
}
/** It falls apart into the ordinary thing it was. */
export function killEnemy(W, f, dir, by) {
  f.dead = true;
  ENEMIES[f.kind].fall?.(W, f, by);
  W.events.push({ type: 'die', enemy: f.id, kind: f.kind, champion: !!f.champion, x: f.x, z: f.z, dir, by });
}
