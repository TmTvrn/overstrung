/** Five hammers from over the edge of the felt. They lift out of the row, hang there shaking while you look at them, and come down one after another. */
import { damp, smooth } from '../../shared/math.js';
import { FALL, LIE, MANY } from '../../sim/places/hammers.js';
import { GOLD } from '../colours.js';
import { stained } from '../build/paint.js';
import { ball, cut, rod, turned } from '../build/shapes.js';
import { col } from '../colours.js';

const LONG = 9; // from the middle of the head to the hinge
const UP = 0.36; // radians it is lifted by
const AWAY = 0.95; // and folded back to
const SHANK = 2.62; // how high up it the shank is let in

/** Its head, hung on the end of a birch shank that runs off along x. Struck side down. */
const shape = () =>
  stained([
    // Felt, bent round and pulled tight, so it is narrower at the shoulder; and the grooves that ninety years of strings have cut in it.
    [
      turned(
        [
          [0, 0],
          [0.34, 0.03],
          [0.66, 0.16],
          [0.9, 0.42],
          [1, 0.78],
          [0.97, 1.15],
          [0.82, 1.6],
          [0.62, 1.95],
        ],
        28,
      ).scale(0.86, 1, 1.16),
      col('#958a78'),
    ],
    ...[-0.34, 0, 0.34].map(z => [ball(0.5, 0.05, 0.05, 10).translate(0, 0.075 + z * z * 0.35, z), col('#3c342b')]),
    [
      turned(
        [
          [0.7, 1.5],
          [0.79, 1.62],
          [0.72, 1.95],
          [0.5, 2.1],
          [0, 2.12],
        ],
        24,
      ).scale(0.88, 1, 1.14),
      col('#7d1a20'),
    ],
    [
      cut(
        [
          [-0.42, 0],
          [0.42, 0],
          [0.3, 1.25],
          [-0.3, 1.25],
        ],
        0.72,
        0.08,
      ).translate(0, 1.85, 0),
      col('#6b4c2b'),
    ],
    [
      rod(0.15, 0.19, LONG + 5, 12)
        .rotateZ(-Math.PI / 2)
        .translate((LONG + 5) / 2, 2.62, 0),
      col('#5f4326'),
    ],
  ]);

export const hammers = {
  shapes: { hammer: { shape, each: MANY, rough: 0.92 } },
  begin(v) {
    v.up = Array.from({ length: MANY }, () => ({ a: AWAY, out: 1, x: 0, z: 0, turn: 0, jolt: 0 }));
  },
  pose(v, P, kit) {
    const { dt, effects } = kit;
    for (let i = 0; i < MANY; i++) {
      const o = P.falls[i];
      const h = v.up[i];
      let on = 0;
      if (P.mode === 'quiet') {
        h.a = damp(h.a, AWAY, 5, dt);
        h.out = damp(h.out, 1, 5, dt);
      } else {
        h.x = o.x;
        h.z = o.z;
        h.turn = Math.atan2(Math.sin(o.turn) - 0.9, Math.cos(o.turn) * 0.7); // all of them from the row at the back
        if (P.mode === 'tell') {
          const k = smooth(Math.min(1, Math.max(0, P.k * 2.6 - i * 0.16)));
          h.a = AWAY + (UP - AWAY) * k + 0.025 * k * Math.sin(kit.t * 41 + i * 2);
          h.out = 1 - k;
          on = k * (0.35 + 0.65 * P.k);
        } else {
          const since = P.t - o.due;
          h.out = 0;
          if (since < -FALL)
            h.a = UP + 0.12 * Math.max(0, 1 + (since + FALL) * 8); // a breath further back, first
          else if (since < 0) h.a = UP * (1 - ((since + FALL) / FALL) ** 2);
          else if (since < LIE) h.a = 0.05 * Math.exp(-since * 14) * Math.abs(Math.sin(since * 40));
          else {
            h.a = damp(h.a, AWAY, 7, dt);
            h.out = damp(h.out, 1, 4, dt);
          }
          on = since < 0 ? 1 : 0;
        }
      }
      if (h.out > 0.97) continue;
      // Hinged out over the edge, and further out still when it has gone.
      const c = Math.cos(h.turn);
      const s = Math.sin(h.turn);
      const far = LONG + h.out * 4;
      const reach = Math.cos(h.a) * LONG;
      const lift = Math.sin(h.a) * LONG;
      const y = SHANK * (1 - Math.cos(h.a)) + lift - h.out * 2.5;
      const back = far - reach - Math.sin(h.a) * -SHANK;
      kit.put('hammer', h.x + c * back, y, h.z + s * back, 1, 0, -h.turn, -h.a, 'YXZ');
      if (on > 0.02) effects.shade(h.x, h.z, 1.7 - 0.45 * on);
      if (on > 0.02) effects.shade(h.x, h.z, 1.05 * on);
    }
  },
  tells({ camera }) {
    camera.rattle(0.12);
  },
  hits({ effects, camera, lights }, e) {
    effects.smoke(e.x, e.z, 7, 4.2, 0.1, 0.55, 0.13);
    for (let i = 0; i < 6; i++) effects.gust(e.x, e.z, (i * Math.PI) / 3, 0.3, 1, 6, 0.4, 0.1);
    camera.shove(Math.PI / 2, e.enemy ? 3.4 : 2);
    camera.rattle(e.enemy ? 0.28 : 0.16);
    if (e.enemy || e.wire) {
      effects.flash(e.x, 0.8, e.z, 1.5, 0.9, 0.1);
      effects.sparks(e.x, e.z, 14, 9);
      lights.flash(e.x, 1.2, e.z, 3, 0.25, GOLD);
    }
  },
};
