/** The Lantern: red paper on hoops of split bamboo, black wooden caps, and a candle that shows through. A tassel hangs under it, and tells you how
    fast it is coming down. */
import * as T from 'three';
import { paintBox } from '../../build/paint.js';
import { ball, cord, hoop, rod, turned } from '../../build/shapes.js';

export const RADIUS = 1.05; // as modelled

const PAINT = [
  [0xe8452a, 200, 0, 0xc23410], // paper, lit from inside
  [0xffb14a, 200, 0, 0xe07010], // ...and nearest the flame
  [0x7d1a16, 170, 0, 0x300400], // hoops
  [0x1d1418, 70], // black lacquer
  [0xf4b53a, 70, 160], // brass
  [0xfff6e0, 60, 0, 0x4a3a20], // eyes
  [0x140d10, 40],
  [0xffe27a, 120, 0, 0xffc040], // flame
];
const [PAPER, WARM, HOOP, BLACK, BRASS, IVORY, INK, FLAME] = PAINT.map((_, i) => i);
const part = paintBox(PAINT);

const round = y => 0.42 + 0.58 * Math.sqrt(Math.max(0, 1 - (y / 0.86) ** 2)); // a squashed ball with flat ends

/** It looks along +z. 0 is the floor it would rest on. */
export function paperLantern() {
  const scene = new T.Group();
  part(scene, 'paper', 0, 1.12, 0, add => {
    const rows = 9;
    for (let i = 0; i < rows; i++) {
      const a = -0.8 + (1.6 * i) / rows,
        b = -0.8 + (1.6 * (i + 1)) / rows,
        mid = (a + b) / 2;
      // Each hoop holds the paper in, and between two of them it bellies.
      add(
        turned(
          [
            [round(a), a],
            [round(mid) * 1.035, mid],
            [round(b), b],
          ],
          40,
        ),
        i > 2 && i < 6 ? WARM : PAPER,
      );
      if (i) add(hoop(round(a), 0.022, 36).rotateX(Math.PI / 2), HOOP, 0, a);
    }
  });
  part(scene, 'crown', 0, 1.92, 0, add => {
    add(
      turned(
        [
          [0, -0.06],
          [0.52, -0.06],
          [0.52, 0.1],
          [0.4, 0.16],
          [0, 0.16],
        ],
        40,
      ),
      BLACK,
    );
    add(hoop(0.5, 0.04).rotateX(Math.PI / 2), BRASS, 0, 0.04);
    add(hoop(0.34, 0.035, 24), BLACK, 0, 0.3);
    add(ball(0.13, 0.19, 0.13), FLAME, 0, 0.24);
  });
  part(scene, 'base', 0, 0.3, 0, add => {
    add(
      turned(
        [
          [0, -0.12],
          [0.4, -0.12],
          [0.5, -0.04],
          [0.48, 0.08],
          [0, 0.08],
        ],
        40,
      ),
      BLACK,
    );
    add(hoop(0.47, 0.035).rotateX(Math.PI / 2), BRASS, 0, 0.0);
  });
  part(scene, 'tassel', 0, 0.2, 0, add => {
    add(rod(0.03, 0.03, 0.2, 8), BRASS, 0, -0.08);
    add(ball(0.12), BRASS, 0, -0.2);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      add(
        cord(
          [
            [0, -0.22, 0],
            [Math.cos(a) * 0.1, -0.42, Math.sin(a) * 0.1],
            [Math.cos(a) * 0.13, -0.72, Math.sin(a) * 0.13],
          ],
          0.035,
          5,
        ),
        PAPER,
      );
    }
  });
  part(scene, 'eyes', 0, 1.6, 0.86, add => {
    for (const s of [-1, 1]) {
      add(ball(0.27, 0.29, 0.14), IVORY, s * 0.33, 0, -0.03);
      add(ball(0.14, 0.17, 0.08), INK, s * 0.29, -0.02, 0.07);
      add(ball(0.045), IVORY, s * 0.29 - 0.05, 0.07, 0.145);
    }
  });
  // A tear in the paper, low down, that will do for a grin.
  part(scene, 'grin', 0, 1.2, 0.99, add => {
    add(ball(0.26, 0.09, 0.06), INK);
    add(ball(0.13, 0.035, 0.05), FLAME, 0, -0.02, 0.02);
  });
  return scene;
}
