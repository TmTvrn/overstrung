// What falls out of a lantern. An ember sits on the floor and glows. Tread on it and it burns you, and any wire it lies against it singes
// through. But a wire in your hands sweeps it up like anything else, and thrown, it goes off like a firework.
import { lands } from '../behaviour.js';
import { hurtPlayer } from '../../combat.js';
import { hyp } from '../../../shared/math.js';
import { keepIn } from '../../../shared/arena.js';
import { AMMO } from '../../ammo.js';
import { shoot } from '../../shots.js';
import { nearestOnString } from '../../strings/wire.js';
import { DT, TUNE } from '../../tuning.js';

export const GLOW = 6.5; // seconds one lasts
export const ROLL = 1.9; // how soon it rolls to a stop: thrown so many times faster than the distance, it gets there
const SINGE = 0.42; // of a wire's life, a second
const NEAR = 0.45; // from a wire, to be against it
const PICK = 0.75; // and to be swept up by one you hold
const BURST = { many: 7, speed: 17 };

/** Tossed out from (x, z), to roll a little way and lie. */
export function dropEmber(W, f, x, z, dir, speed) {
  shoot(W, x, z, dir, speed, { from: f.id, ammo: 'ember', lies: true, r: 0.3 });
}

AMMO.ember = {
  lie(W, q) {
    const p = W.player;
    const slow = Math.exp(-ROLL * DT);
    q.vx *= slow;
    q.vz *= slow;
    q.x += q.vx * DT;
    q.z += q.vz * DT;
    keepIn(q);
    if (q.age > GLOW) return void (q.dead = true);
    for (const s of W.strings) {
      if (s.mode !== 'set' && s.mode !== 'hold') continue;
      const n = nearestOnString(q.x, q.z, s);
      if (s.mode === 'hold') {
        if (n.d > PICK || s.loads >= TUNE.hold) continue;
        q.held = s.id;
        q.lies = false;
        s.loads++;
        s.amp = Math.max(s.amp, 0.22);
        W.events.push({ type: 'catch', string: s.id, x: n.x, z: n.z, count: s.loads, ammo: 'ember' });
        return;
      }
      if (n.d > NEAR || s.old) continue;
      s.wear += SINGE * DT;
      s.at = n.t;
      if (W.tick % 12 === 0) W.events.push({ type: 'emberSinge', string: s.id, x: n.x, z: n.z });
    }
    if (hyp(p.x - q.x, p.z - q.z) > q.r + p.r * 0.55) return;
    // A dash puts it out.
    if (p.mode === 'dash') {
      q.dead = true;
      W.events.push({ type: 'emberOut', x: q.x, z: q.z });
    } else if (hurtPlayer(W, q.x, q.z)) q.dead = true;
  },
  hit(W, q, f, dir) {
    lands(W, 0.04);
    W.events.push({ type: 'emberBurst', x: q.x, z: q.z });
    for (let i = 0; i < BURST.many; i++) {
      const a = dir + ((i + 0.5) / BURST.many) * Math.PI * 2;
      const s = shoot(W, q.x, q.z, a, BURST.speed, { mine: true, ammo: 'star', volley: q.volley, bounced: 1 });
      s.struck = [f.id]; // it has had its share
    }
  },
};
