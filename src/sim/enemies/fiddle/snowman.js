// The Snowman: a small one, in three balls, and rather brave. He throws snowballs. Hit him and his head comes off, and he goes after it with his
// arms out in front of him, because that is where his eyes are. It is a good head: have it in your sling before he gets there, and he has to roll
// himself another. Without it he can't throw, and he can't see a trap.
//   The big one, a champion of them, was built by more than one child, and they couldn't agree whose head to use.
import { sees, wayTo } from '../../../shared/arena.js';
import { hyp } from '../../../shared/math.js';
import { AMMO } from '../../ammo.js';
import { shoot } from '../../shots.js';
import { DT } from '../../tuning.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';

const WALK = 2.7;
const BALLS = { many: 3, gap: 0.3, speed: 9, wind: 1.05, rest: [1.7, 2.6] };
const HEAD = { off: 11, r: 0.55, grope: 3.6 }; // how fast it comes off, its size, and how fast he goes after it
const ROLL = 3; // seconds to make a new one
const CALM = 0.6; // seconds before he can lose it again
const SOFT = 0.9; // seconds anybody is busy with a face full of snow

export const snowman = {
  r: 1.05,
  hp: 3,
  weight: 1.4,
  cold: true,
  init(W, f) {
    f.head = true;
    f.lost = 0; // the id of it, on the floor
    f.wind = 0; // 0..1
    f.grown = 1; // 0..1, how much of a head he has so far
    f.safe = 0;
    f.left = 0;
    f.turn = W.rand() < 0.5 ? -1 : 1;
    f.spare = 0; // heads under that one
    f.wait = W.rand(0.8, 1.6);
  },
  crown(W, f) {
    f.hp = f.maxHp = 6;
    f.r = 1.3;
    f.spare = 2;
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost) return 0;
    if (by === 'chord') {
      if (!f.head) return f.hp;
      off(W, f, dir);
      return 2;
    }
    f.vx = Math.cos(dir) * 5;
    f.vz = Math.sin(dir) * 5;
    if (!f.head) return Math.min(2, dmg);
    if (f.safe > 0) return 0;
    off(W, f, dir);
    return 1;
  },
  step(W, f) {
    const p = W.player,
      at = Math.atan2(p.z - f.z, p.x - f.x);
    f.safe = Math.max(0, f.safe - DT);
    if (!f.head) return without(W, f);
    if (f.mode === 'walk') {
      const d = hyp(p.x - f.x, p.z - f.z),
        seen = sees(f.x, f.z, p.x, p.z),
        way = seen ? at + f.turn * (d < 5.5 ? 2.4 : d > 8.5 ? 0.4 : 1.4) : wayTo(f.x, f.z, p.x, p.z);
      f.wind = 0;
      face(f, at, 4);
      go(f, way, WALK * 1.6 * Math.max(0, Math.sin(f.modeT * 6.5)), 0.2);
      f.wait -= DT;
      if (f.wait <= 0 && seen && mayStrike(W, 0.6)) become(f, 'aim');
    } else if (f.mode === 'aim') {
      const wind = TELL * BALLS.wind * W.rules.tell;
      go(f, 0, 0, 0.25);
      face(f, at, 7);
      f.wind = Math.min(1, f.modeT / wind);
      if (f.modeT < wind) return;
      f.left = BALLS.many;
      become(f, 'spit');
    } else if (f.mode === 'spit') {
      go(f, 0, 0, 0.25);
      face(f, at, 5);
      if (f.modeT < (BALLS.many - f.left) * BALLS.gap) return;
      f.left--;
      f.wind = 1;
      shoot(W, f.x + Math.cos(f.face) * f.r, f.z + Math.sin(f.face) * f.r, f.face, BALLS.speed * W.rules.shot, {
        from: f.id,
        ammo: 'snow',
        r: 0.32,
      });
      W.events.push({ type: 'snowmanthrow', enemy: f.id, x: f.x, z: f.z, dir: f.face });
      if (f.left) return;
      f.turn *= -1;
      f.wait = W.rand(BALLS.rest[0], BALLS.rest[1]) * W.rules.rest;
      become(f, 'walk');
    } else if (f.modeT > 0.9) become(f, 'walk');
    else go(f, 0, 0, 0.1);
  },
};

function off(W, f, dir) {
  const q = shoot(W, f.x, f.z, dir, HEAD.off, { ammo: 'head', lies: true, mine: true, stay: true, r: HEAD.r });
  W.events.push({ type: 'snowmanhead', enemy: f.id, x: f.x, z: f.z, dir });
  if (f.spare) {
    // And there was another under it.
    f.spare--;
    f.safe = CALM;
    f.wind = 0;
    f.wait = Math.max(f.wait, 0.9);
    q.stay = false;
    return void become(f, 'reel');
  }
  f.head = false;
  f.lost = q.id;
  f.wind = 0;
  f.grown = 0;
  become(f, 'grope');
}
/** Arms out, and never quite the right way. */
function without(W, f) {
  let q = null;
  if (f.lost) for (const o of W.shots) if (o.id === f.lost && !o.dead && o.lies) q = o;
  if (f.lost && !q) {
    // Somebody has it.
    f.lost = 0;
    become(f, 'roll');
  }
  if (!q) {
    if (f.mode !== 'roll') become(f, 'roll'); // knocked about while he was at it
    // Round and round on the spot, with a little ball getting bigger.
    go(f, f.modeT * 3.4, 2.2, 0.2);
    f.face = f.modeT * 3.4;
    f.grown = Math.min(1, f.grown + DT / (ROLL * W.rules.rest));
    if (f.grown >= 1) whole(W, f);
    return;
  }
  if (f.mode !== 'grope') become(f, 'grope');
  const at = sees(f.x, f.z, q.x, q.z) ? Math.atan2(q.z - f.z, q.x - f.x) : wayTo(f.x, f.z, q.x, q.z),
    d = hyp(q.x - f.x, q.z - f.z),
    lost = d > 2 ? 1.05 : 0.5;
  go(f, at + lost * Math.sin(f.modeT * 2.6), HEAD.grope * Math.min(1, f.modeT), 0.09);
  face(f, Math.atan2(f.vz, f.vx), 6);
  if (d > f.r + HEAD.r || f.modeT < 0.7) return;
  q.dead = true;
  whole(W, f);
}
function whole(W, f) {
  f.head = true;
  f.lost = 0;
  f.grown = 1;
  f.safe = CALM;
  f.hp = Math.max(f.hp, 2);
  f.wait = 0.9;
  become(f, 'walk');
  W.events.push({ type: 'snowmanwhole', enemy: f.id, x: f.x, z: f.z });
}

/** A face full of snow. */
const splat = (W, q, f) => {
  if (q.dead) return; // caught in a mitten
  if (!f.dead) f.stun = Math.max(f.stun, SOFT);
  W.events.push({ type: 'snowmansplat', x: q.x, z: q.z, big: q.ammo === 'head' });
};
AMMO.snow = { hit: splat };
AMMO.head = { power: 2, hit: splat };
