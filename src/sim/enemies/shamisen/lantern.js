// The Lantern. Paper, wire and a candle, and lighter than the air in it: it floats over your strings as if they weren't there, and nothing can
// touch it. But the candle needs trimming. It sways, sinks to the floor, shakes out its embers and only then goes up again. That is when to
// shut it in: a trap closes under it like a snuffer. One standing empty where it means to come down will do as well.
import { sees } from '../../../shared/arena.js';
import { hyp } from '../../../shared/math.js';
import { DT } from '../../tuning.js';
import { TELL, become, face, go, mayStrike } from '../behaviour.js';
import { ROLL, dropEmber } from './ember.js';

const FLOAT = 3.3; // units a second
const LOW = { for: 2.9, speed: 1.7, embers: 4, every: 0.5 }; // near the floor
const TOSS = [-0.7, 0.7, -0.25, 0]; // which way from you each goes: the last is for you
const RISE = 0.7;
const NEAR = [3, 7.5]; // it comes down this far from you
const REST = [0.9, 1.8];
const OUT = 2; // seconds it sits on the floor when it has been hit

export const lantern = {
  r: 1.05,
  hp: 3,
  weight: 0.5,
  flies: f => f.ghost,
  init(W, f) {
    f.fly = 1; // 0..1, how far up
    f.wind = 0; // 0..1, about to come down
    f.shed = 0; // embers out so far
    f.turn = W.rand() < 0.5 ? -1 : 1;
    f.wait = W.rand(1, 1.8);
    become(f, 'float');
  },
  hit(W, f, dmg, dir, by) {
    if (f.ghost) return 0;
    if (by === 'chord') return dmg * 3;
    f.vx = Math.cos(dir) * 8;
    f.vz = Math.sin(dir) * 8;
    become(f, 'reel');
    return Math.min(dmg, 2);
  },
  step(W, f) {
    const p = W.player,
      d = hyp(p.x - f.x, p.z - f.z),
      at = Math.atan2(p.z - f.z, p.x - f.x);
    f.ghost = f.mode !== 'low' && f.mode !== 'reel';
    if (f.mode === 'float') {
      f.fly = Math.min(1, f.fly + DT / RISE);
      f.wind = Math.max(0, f.wind - DT * 3);
      face(f, at, 3);
      // Never straight there: like something on a pond.
      const way = d > 6 ? at + f.turn * 0.5 : d < 4 ? at + f.turn * 2.3 : at + f.turn * 1.4;
      go(f, way + 0.5 * Math.sin(f.modeT * 1.7 + f.id), FLOAT, 0.03);
      f.wait -= DT;
      if (f.wait <= 0 && d > NEAR[0] && d < NEAR[1] && sees(f.x, f.z, p.x, p.z) && mayStrike(W, 0.8)) become(f, 'dip');
    } else if (f.mode === 'dip') {
      const wind = TELL * 1.2 * W.rules.tell;
      go(f, 0, 0, 0.06);
      face(f, at, 3);
      f.wind = Math.min(1, f.modeT / wind);
      f.fly = 1 - f.wind ** 2;
      if (f.modeT < wind) return;
      become(f, 'low');
      f.fly = f.shed = 0;
      f.ghost = false;
      W.events.push({ type: 'lanternLow', enemy: f.id, x: f.x, z: f.z });
    } else if (f.mode === 'low') {
      face(f, at, 2);
      go(f, at + f.turn * 1.5, LOW.speed, 0.05);
      if (f.shed < LOW.embers && f.modeT > 0.35 + f.shed * LOW.every) {
        const a = at + TOSS[f.shed];
        dropEmber(
          W,
          f,
          f.x + Math.cos(a) * 0.6,
          f.z + Math.sin(a) * 0.6,
          a,
          Math.max(3.5, Math.min(d, 8) * ROLL) * W.rules.shot ** 0.5,
        );
        f.shed++;
        W.events.push({ type: 'emberDrop', enemy: f.id, x: f.x, z: f.z, dir: a });
      }
      if (f.modeT >= LOW.for) up(W, f);
    } else {
      // Down, and nearly out.
      f.fly = Math.max(0, f.fly - DT * 4);
      f.wind = 0;
      go(f, 0, 0, 0.1);
      if (f.modeT >= OUT) up(W, f);
    }
  },
};
function up(W, f) {
  become(f, 'float');
  f.ghost = true;
  f.turn *= -1;
  f.wait = W.rand(REST[0], REST[1]) * W.rules.rest;
}
