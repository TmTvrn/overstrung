// Who hurts whom.
import { hyp } from './geometry.js';
import { KINDS } from './foes/kinds.js';
import { letGo, stringOf } from './wire.js';

/** Something at (x,z) hits you. False if it could not. */
export function hurt(W, x, z) {
  const p = W.player;
  if (p.safe > 0 || W.mode !== 'play') return false;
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
    if (s) letGo(W, s);
    W.events.push({ type: 'lost' });
  }
  return true;
}

/** Every blow on a foe lands here. True if it did any harm. `by`: 'shot', 'arrow', 'whip' or 'chord'. A kind may soften or refuse it with its own hit(). */
export function hitFoe(W, f, dmg, dir, by) {
  if (f.dead) return false;
  const kind = KINDS[f.kind];
  if (kind.hit) dmg = kind.hit(W, f, dmg, dir, by);
  if (!(dmg > 0)) return false;
  f.hp -= dmg;
  f.hurt = 1;
  W.events.push({ type: 'hit', foe: f.id, x: f.x, z: f.z, dmg, dir, by });
  if (f.hp <= 0 && !f.keep) {
    W.hitstop = Math.max(W.hitstop, 0.05);
    fell(W, f, dir, by);
  }
  return true;
}
/** It falls apart into the ordinary thing it was. */
export function fell(W, f, dir, by) {
  f.dead = true;
  W.events.push({ type: 'die', foe: f.id, kind: f.kind, x: f.x, z: f.z, dir, by });
}
