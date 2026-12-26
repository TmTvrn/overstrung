// The Pincushion: a stuffed tomato. Lead sticks in it and only shoves it along. Shut it in, and it bursts, and the pins are yours.
import { hyp } from '../../../shared/math.js';
import { shoot } from '../../shots.js';
import { DT } from '../../tuning.js';
import { leapTo, leaping } from '../leap.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';

const PUFF = { count: 8, speed: 6.2, rest: [2.5, 3.5], over: 0.5 };
const BURST = { count: 10, speed: 20 };
const BOING = { every: 2, far: 6, seconds: 0.8 }; // it lets fly twice, and the second time it goes up with them
const REEL = 1.1; // seconds a shove keeps it from its business
const SHOVE = { shot: 8, else: 12 }; // toward the rim: now box it in
const NEAR = 9; // nearer than this it backs away from you: so it can be herded, and ends against the rim
const HEAVY = 8; // with this much lead in it, it takes half as long again to get its breath

export const cushion = {
  r: 1.15,
  hp: 1,
  weight: 2,
  soaks: true,
  trapOnly: true,
  init(W, f) {
    f.squash = 0; // 0..1, flat
    f.stuck = 0; // lead in it
    f.turn = W.rand() < 0.5 ? -1 : 1; // which way it sidles
    f.puffs = 0;
    f.wait = W.rand(1.2, 1.8);
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost) return 0;
    if (by === 'chord') return dmg;
    if (f.mode !== 'reel') {
      const v = by === 'shot' && dmg < 4 ? SHOVE.shot : SHOVE.else;
      f.vx = Math.cos(dir) * v;
      f.vz = Math.sin(dir) * v;
    }
    become(f, 'reel');
    f.squash = 0;
    return 0;
  },
  step(W, f) {
    const p = W.player;
    const at = Math.atan2(p.z - f.z, p.x - f.x);
    if (f.mode === 'walk') {
      face(f, at, 2);
      f.squash = Math.max(0, f.squash - 0.08);
      const near = hyp(p.x - f.x, p.z - f.z) < NEAR;
      go(f, at + Math.PI + f.turn * (near ? 0.5 : 1.6), near ? 1.8 : 0.9, 0.1);
      f.wait -= DT;
      if (f.wait <= 0 && mayStrike(W, 0.9)) become(f, 'squash');
    } else if (f.mode === 'squash') {
      const wind = TELL * W.rules.tell;
      go(f, 0, 0, 0.2);
      f.squash = Math.min(1, f.modeT / (wind - 0.1));
      if (f.modeT >= wind) puff(W, f);
    } else if (f.mode === 'puff') {
      f.squash = 0;
      go(f, 0, 0, 0.2);
      if (f.modeT <= PUFF.over) return;
      rest(W, f);
      if (++f.puffs % BOING.every === 0) boing(W, f);
    } else if (f.mode === 'vault') {
      if (leaping(W, f, BOING.seconds)) become(f, 'walk');
    } else {
      go(f, 0, 0, 0.045);
      if (f.modeT > REEL) rest(W, f);
    }
  },
  fall(W, f, by) {
    if (by !== 'chord') return;
    const volley = { hits: 0 };
    ring(W, f, BURST.count, BURST.speed, f.face, { mine: true, volley });
  },
};

const full = f => Math.min(1, f.stuck / HEAVY);
function rest(W, f) {
  become(f, 'walk');
  f.turn *= -1;
  f.wait = Math.max(f.wait, W.rand(PUFF.rest[0], PUFF.rest[1]) * W.rules.rest * (1 + full(f) / 2));
}
/** Up, over whatever is in the way, and down where it is not looking. Wire is no use against that; a trap left standing empty is. */
function boing(W, f) {
  const p = W.player;
  const a = Math.atan2(p.z - f.z, p.x - f.x) + f.turn * W.rand(0.5, 1);
  leapTo(W, f, f.x + Math.cos(a) * BOING.far, f.z + Math.sin(a) * BOING.far, 'boing');
}
/** A gap always faces you: stand still and it goes by on both sides, string up and you have two or three of them. */
function puff(W, f) {
  const p = W.player;
  become(f, 'puff');
  f.wait = 0;
  ring(W, f, PUFF.count, PUFF.speed * W.rules.shot, Math.atan2(p.z - f.z, p.x - f.x) + Math.PI / PUFF.count, {
    from: f.id,
  });
  W.events.push({ type: 'puff', enemy: f.id, x: f.x, z: f.z });
}
function ring(W, f, n, speed, dir, o) {
  for (let i = 0; i < n; i++) {
    const a = dir + (i / n) * Math.PI * 2;
    shoot(W, f.x + Math.cos(a) * f.r, f.z + Math.sin(a) * f.r, a, speed, { pin: true, ...o });
  }
}
