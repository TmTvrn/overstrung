// How a creature arrives.
import { ENEMIES } from './registry.js';

/** Drops in from above: harmless and untouchable until it lands (f.enter counts down to 0). */
const DROP = 0.8;

export function spawnEnemy(W, kind, x, z) {
  const k = ENEMIES[kind];
  const f = {
    id: W.id++,
    kind,
    x,
    z,
    vx: 0,
    vz: 0,
    r: k.r,
    face: Math.PI / 2,
    hp: k.hp,
    maxHp: k.hp,
    mode: 'walk',
    modeT: 0,
    stun: 0,
    hurt: 0,
    born: W.t,
    wait: 1, // seconds until it will next attack
    ghost: !k.fixed, // nothing touches it, and it touches nothing
    enter: k.fixed ? 0 : DROP,
    shot: 0,
    leans: 0, // the string it is up against
    dead: false,
    keep: false, // it does not die of having no health left: it has its own way to go
  };
  k.init(W, f);
  W.enemies.push(f);
  return f;
}
