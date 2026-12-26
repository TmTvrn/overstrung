/** An acorn, from a long way up, and what a skin does about it. */
import { TAU } from '../../shared/math.js';
import { stained } from '../build/paint.js';
import { ball, rod, turned } from '../build/shapes.js';
import { col } from '../colours.js';

export const acornShape = () =>
  stained([
    [
      turned(
        [
          [0, -1.12],
          [0.1, -1.02],
          [0.42, -0.82],
          [0.74, -0.42],
          [0.86, 0],
          [0.84, 0.3],
          [0, 0.4],
        ],
        24,
      ),
      col('#cf8330'),
    ],
    [
      turned(
        [
          [0.8, 0.12],
          [1, 0.2],
          [1.02, 0.42],
          [0.84, 0.72],
          [0.45, 0.92],
          [0, 0.98],
        ],
        24,
      ),
      col('#7a4420'),
    ],
    ...Array.from({ length: 22 }, (_, i) => {
      const row = i < 13 ? 0 : 1;
      const a = ((i - row * 13) / (row ? 9 : 13)) * TAU + row * 0.3;
      const [r, y] = row ? [0.68, 0.76] : [0.98, 0.4];
      return [ball(0.17, 0.13, 0.17, 8).translate(Math.cos(a) * r, y, Math.sin(a) * r), col('#94592b')];
    }),
    [rod(0.09, 0.12, 0.42, 8).rotateZ(-0.3).translate(0.06, 1.14, 0), col('#4f3318')],
  ]);

export const ACORN = 0.68; // how big it is, against that
const HIGH = 24;
export const drum = {
  shapes: { acornFalls: { shape: acornShape, rough: 0.42 } },
  begin(v) {
    v.since = 9;
    v.k = 1;
  },
  pose(v, P, kit) {
    v.since += kit.dt;
    const { ring, reach } = P;
    // It goes on shaking after the ring has run off the edge.
    const dent = v.since < 1.4 ? v.k * 0.8 * Math.exp(-v.since * 4.4) * Math.cos(v.since * 21) : 0;
    kit.floor(
      P.x,
      P.z,
      ring,
      ring ? 0.85 * v.k * Math.max(0, 1 - (ring / (reach * 1.25)) ** 2) : 0,
      dent,
      v.since < 1 ? 0.35 * v.k * Math.exp(-v.since * 5) : 0,
    );
    if (P.mode !== 'tell') return;
    const { k } = P;
    // Its shadow first, wide and faint; then it, in the last third.
    kit.effects.shade(P.x, P.z, 3 - 2.1 * k);
    if (k > 0.35) kit.effects.shade(P.x, P.z, 1.5 - 0.8 * k);
    const fall = Math.max(0, (k - 0.45) / 0.55);
    if (fall > 0)
      kit.put(
        'acornFalls',
        P.x,
        0.6 + HIGH * (1 - fall * fall),
        P.z,
        ACORN * 1.15,
        2.2 + fall * 5,
        0.4,
        0.3 - fall * 2,
      );
  },
  hits({ effects, camera, lights }, e, W, v) {
    v.since = 0;
    v.k = e.small ? 0.5 : 1;
    camera.breath.v += e.small ? 0.5 : 1.3;
    camera.shove(Math.PI / 2, e.small ? 2 : 4.5);
    camera.rattle(e.small ? 0.15 : 0.35);
    for (let i = 0; i < 14; i++) effects.gust(e.x, e.z, (i / 14) * TAU, 0.2, 1, e.small ? 4 : 9, 0.42, 0.11);
    if (!e.small) lights.flash(e.x, 1.4, e.z, 3, 0.3, lights.lamp.color);
  },
};
