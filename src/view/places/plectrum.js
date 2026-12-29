/** The other plectrum. It is as wide as a door, and somebody has hold of the far end of it. */
import { smooth } from '../../shared/math.js';
import { DOWN } from '../camera.js';
import { ENDS, wallAt } from '../../sim/places/plectrum.js';
import { stained } from '../build/paint.js';
import { ball, cut } from '../build/shapes.js';
import { col } from '../colours.js';

/** A bachi: a handle, and a blade that opens out like a ginkgo leaf. Its edge is along x, at the bottom. */
const shape = () =>
  stained([
    [
      cut(
        [
          [-2.05, 0.1],
          [-1.2, 0],
          [1.2, 0],
          [2.05, 0.1],
          [1.55, 0.9],
          [1.02, 2.1],
          [0.72, 3.6],
          [0.6, 5],
          [-0.6, 5],
          [-0.72, 3.6],
          [-1.02, 2.1],
          [-1.55, 0.9],
        ],
        0.42,
        0.16,
      ),
      col('#f3e3bd'),
    ],
    [
      cut(
        [
          [-0.68, 4.6],
          [0.68, 4.6],
          [0.62, 9],
          [-0.62, 9],
        ],
        0.62,
        0.2,
      ),
      col('#231018'),
    ],
    [
      cut(
        [
          [-0.74, 4.5],
          [0.74, 4.5],
          [0.74, 4.8],
          [-0.74, 4.8],
        ],
        0.7,
        0.08,
      ),
      col('#d9a441'),
    ],
    [ball(0.16, 0.16, 0.06, 12).translate(0, 5.9, 0.33), col('#d9a441')],
  ]);

export const plectrum = {
  shapes: { bachi: { shape, rough: 0.34 } },
  begin(v) {
    v.out = 1;
  },
  pose(v, P, kit) {
    if (P.mode === 'quiet') return;
    const { effects } = kit;
    let x = P.x;
    let up = 0;
    if (P.mode === 'tell') {
      // In over the corner, held up, a flourish, and set down on its edge.
      up = 2.6 * (1 - smooth(Math.max(0, (P.k - 0.55) / 0.45)));
      x = P.x - P.way * 3.2 * (1 - smooth(Math.min(1, P.k * 2)));
      // where it is going to go
      for (let i = 0; i < 9; i++) {
        const at = -P.way * ENDS + P.way * (((i + kit.t * 2.2) % 9) + 0.5) * ((ENDS * 2) / 9);
        if (Math.abs(at) < 11.6) effects.shade(at, P.edge * (wallAt(at) - 1.6), 0.75 * smooth(P.k * 2));
      }
    }
    const z = P.edge * (wallAt(x) - 1.55);
    const wave = 0.05 * Math.sin(kit.t * 24);
    // Leaning the way it goes, its handle up and out over the wall.
    kit.put(
      'bachi',
      x,
      0.05 + up,
      z,
      1.02,
      P.edge < 0 ? -0.3 : 0.12,
      DOWN,
      P.way * (0.42 + wave) * (P.mode === 'tell' ? P.k : 1),
      'ZXY',
    );
    if (P.mode !== 'on') return;
    effects.shade(x, z, 1.9);
    const r = effects.rand;
    if (kit.dt > 0)
      for (let i = 0; i < 2; i++)
        effects.gust(
          x + P.way * 0.5,
          z + (r() - 0.5) * 3,
          P.way > 0 ? 0.3 - r() * 0.6 : Math.PI - 0.3 + r() * 0.6,
          0.3,
          1,
          7,
          0.4,
          0.1,
        );
  },
  tells({ camera }, e) {
    camera.shove(e.x > 0 ? 0 : Math.PI, 1.5);
  },
  begins({ camera }) {
    camera.rattle(0.2);
  },
  hits({ effects, camera, lights }, e) {
    camera.shove(0, e.string ? 1.4 : 3);
    effects.flash(e.x, 0.9, e.z, e.string ? 1.3 : 1, 0.9, 0.1);
    effects.sparks(e.x, e.z, e.string ? 20 : 10, 9);
    if (e.string) lights.flash(e.x, 1, e.z, 3, 0.25, lights.lamp.color);
  },
};
