// Drum. It is autumn, and the oak over the garden is dropping acorns. You see the shadow, and then it is down in the middle of the skin like a stick, and
// the skin does what skins do: a ring runs out from it, and everybody it passes under goes up in the air. Up there no wire is in their way. It sounds
// your wires as it goes by them, and the acorn is yours, if you want it.
import { depthInside } from '../../shared/arena.js';
import { hyp } from '../../shared/math.js';
import { AMMO } from '../ammo.js';
import { become } from '../enemies/behaviour.js';
import { shoot } from '../shots.js';
import { isTaut, nearestOnString } from '../strings/wire.js';
import { DT } from '../tuning.js';
import { armedAt, light, sound, stands, strike, strikeYou, toss } from './bodies.js';

const RING = { speed: 11, reach: 9.5 }; // units a second, and units
const UNDER = 1.35; // how near the middle of it is under it
const HOP = 2.4; // units it throws them, near to; less, further out
const LAND = 15; // and somebody very heavy coming down does the same, a little

AMMO.acorn = { power: 3, rolls: true, bounces: 2 };

export const drum = {
  tell: 1.5,
  on: RING.reach / RING.speed,
  rest: [8, 12],
  shows: true,
  init(P) {
    P.ring = 0; // how far out it has run
    P.reach = RING.reach;
    P.did = []; // whom it has thrown already
    P.you = 0;
  },
  /** Among them, if they are together; and never square on you. */
  pick(W, P) {
    const p = W.player;
    let most = -Infinity;
    for (let i = 0; i < 9; i++) {
      const x = W.odds(-8.5, 8.5);
      const z = W.odds(-5, 5);
      const you = hyp(x - p.x, z - p.z);
      let n = W.odds() * 0.6 - (you < 2.4 ? 3 : 0) - (depthInside(x, z) < 1.6 ? 9 : 0);
      for (const f of W.enemies) if (stands(f)) n += Math.max(0, 1 - hyp(f.x - x, f.z - z) / 5);
      if (n > most) [most, P.x, P.z] = [n, x, z];
    }
  },
  begins(W, P) {
    const p = W.player;
    P.ring = 0.1;
    P.reach = RING.reach;
    P.did.length = 0;
    P.hopped = false;
    for (const f of W.enemies)
      if (stands(f) && hyp(f.x - P.x, f.z - P.z) < UNDER + f.r * 0.6)
        strike(W, f, 2, Math.atan2(f.z - P.z, f.x - P.x), 5, 1);
    if (hyp(p.x - P.x, p.z - P.z) < UNDER) strikeYou(W, P.x, P.z);
    shoot(W, P.x, P.z, W.odds(0, 6.28), 2.5, { ammo: 'acorn', lies: true, r: 0.5 });
    W.events.push({ type: 'placehit', place: 'drum', x: P.x, z: P.z, enemy: 0 });
    W.events.push({ type: 'bump', x: P.x, z: P.z, speed: 15, heavy: true });
  },
  runs(W, P) {
    spread(W, P);
  },
  /** A daruma is sixteen times as heavy as an acorn. */
  always(W, P) {
    if (P.mode !== 'quiet') return;
    if (P.ring) {
      spread(W, P);
      if (P.ring > P.reach) P.ring = 0;
      return;
    }
    for (const e of W.events)
      if ((e.type === 'bump' && e.heavy && e.speed >= LAND - 1) || e.type === 'darumaDown') {
        P.x = e.x;
        P.z = e.z;
        P.ring = 0.6;
        P.reach = 5;
        P.hopped = false;
        P.did.length = 0;
        for (const f of W.enemies) if (hyp(f.x - e.x, f.z - e.z) < 0.5) P.did.push(f.id);
        W.events.push({ type: 'placehit', place: 'drum', x: e.x, z: e.z, enemy: 0, small: true });
        return;
      }
  },
  ends(W, P) {
    P.ring = 0;
  },
};

function spread(W, P) {
  const was = P.ring;
  P.ring += RING.speed * DT;
  const p = W.player;
  for (const s of W.strings) {
    if (!isTaut(s)) continue;
    const n = nearestOnString(P.x, P.z, s);
    if (n.d > was && n.d <= P.ring) sound(W, s, n.x, n.z, 0.7);
  }
  for (const f of W.enemies) {
    if (!stands(f) || P.did.includes(f.id)) continue;
    const dx = f.x - P.x;
    const dz = f.z - P.z;
    const d = hyp(dx, dz) || 1;
    if (d > P.ring) continue;
    P.did.push(f.id);
    if (!light(f)) {
      // On that round bottom, all it takes is a wobble.
      if (f.kind === 'daruma' && (f.mode === 'roll' || f.mode === 'aim' || f.mode === 'walk')) {
        f.tripped = true;
        become(f, 'down');
        W.events.push({ type: 'darumaDown', enemy: f.id, x: f.x, z: f.z, tripped: true });
      } else strike(W, f, 0, 0, 0, 0.4);
      continue;
    }
    const far = HOP * (1.25 - d / P.reach);
    let x = f.x + (dx / d) * far;
    let z = f.z + (dz / d) * far;
    // A little luck is allowed, when the trap is right there.
    for (let i = 1; i <= 3; i++) {
      const tx = f.x + (dx / d) * (far + i * 0.7);
      const tz = f.z + (dz / d) * (far + i * 0.7);
      if (armedAt(W, tx, tz)) {
        [x, z] = [tx, tz];
        break;
      }
    }
    toss(W, f, x, z, { high: 2.2 * (1.2 - d / (P.reach * 1.3)), seconds: 0.48, stun: 0.7 });
  }
  // Under your feet it is only a hop: but nobody can lay a wire with both feet off the floor.
  if (!P.hopped && hyp(p.x - P.x, p.z - P.z) <= P.ring) {
    P.hopped = true;
    if (p.mode === 'dash') return;
    p.hop = W.t;
    if (!W.place.gentle && p.mode === 'free') p.stagger = Math.max(p.stagger, 0.3);
  }
}
