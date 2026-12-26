/** The Fan: eleven bamboo ribs on one rivet, with a painted leaf pleated between them. The two outer sticks are lacquered. Her face is the rivet's, or
    something very like it, and she trails a tassel. */
import * as T from 'three';
import { ball, paintBox } from '../soft.js';
import { block, cord, hoop, sheet } from '../shapes.js';

export const RADIUS = 1; // as modelled
export const BLADES = 11;
export const SPREAD = 2.5; // radians from the first to the last, open

const PAINT = [
  [0xc0348a, 150], // plum paper
  [0x8c1f78, 165], // in the valley of the pleat
  [0xf9b233, 80, 120], // gold leaf
  [0xfff1d6, 160], // white paper
  [0xe9b877, 150], // bamboo
  [0x2a1220, 60], // black lacquer
  [0xfffaf0, 50],
  [0x130d16, 40],
  [0xe23c4b, 140], // cord
  [0xf4a09a, 170], // cheeks
];
const [PLUM, VALLEY, GOLD, WHITE, BAMBOO, LACQUER, IVORY, BLACK, CORD, PINK] = PAINT.map((_, i) => i);
const part = paintBox(PAINT);

const LONG = 2.15; // from the rivet to the edge
const LEAF = 0.98; // where the paper begins
const HALF = SPREAD / (BLADES - 1) / 2; // half the angle one blade covers

/** One blade, its rib standing straight up from the rivet: a pleat either side of it. */
function blade(add, i) {
  const outer = i === 0 || i === BLADES - 1;
  add(
    block(outer ? 0.075 : 0.045, LONG / 2, 0.03, 0.4),
    outer ? LACQUER : BAMBOO,
    0,
    LONG / 2 - 0.06,
    outer ? 0.05 : 0,
  );
  const bands = [
    [LEAF, 1.34, PLUM, VALLEY],
    [1.34, 1.46, GOLD, GOLD],
    [1.46, 1.92, WHITE, WHITE],
    [1.92, LONG, PLUM, VALLEY],
  ];
  for (const s of [-1, 1])
    for (const [from, to, hill, valley] of bands)
      add(
        sheet(
          (u, v) => {
            const r = from + (to - from) * v,
              a = s * u * HALF * 1.08;
            return [Math.sin(a) * r, Math.cos(a) * r, 0.07 - 0.13 * u];
          },
          2,
          3,
          true,
        ),
        s < 0 ? hill : valley,
      );
  // Waves of gold across the white, one to a blade.
  add(hoop(0.13, 0.03, 18).scale(1, 0.8, 1), GOLD, 0, 1.68, 0.075);
}

/** She looks along +z. Her rivet is off the floor, on two small feet. */
export function foldingFan() {
  const scene = new T.Group();
  const sticks = part(scene, 'sticks', 0, 0.62, -0.06, add => {
    add(ball(0.17, 0.17, 0.16), GOLD);
  });
  for (let i = 0; i < BLADES; i++) part(sticks, `b${i}`, 0, 0, (i - BLADES / 2) * 0.008, add => blade(add, i));
  // A face, where the sticks come together: the head of the rivet itself, with a rim of gold.
  part(scene, 'head', 0, 0.86, 0.16, add => {
    add(ball(0.6, 0.55, 0.4), PLUM);
    for (const s of [-1, 1]) add(ball(0.11, 0.075, 0.05), PINK, s * 0.4, -0.12, 0.29);
    add(ball(0.085, 0.07, 0.05), BLACK, 0, -0.17, 0.38);
    add(hoop(0.59, 0.055, 36).scale(1, 0.92, 1), GOLD);
  });
  part(scene, 'eyes', 0, 0.93, 0.44, add => {
    for (const s of [-1, 1]) {
      add(ball(0.19, 0.22, 0.12), IVORY, s * 0.22);
      add(ball(0.1, 0.14, 0.07), BLACK, s * 0.2, 0, 0.085);
      add(ball(0.038), IVORY, s * 0.2 - 0.04, 0.06, 0.15);
    }
  });
  part(scene, 'tassel', 0, 0.5, -0.12, add => {
    add(
      cord(
        [
          [0, 0, 0],
          [0.1, -0.08, -0.25],
          [-0.05, -0.18, -0.48],
          [0.04, -0.3, -0.72],
        ],
        0.045,
      ),
      CORD,
    );
    add(ball(0.12), GOLD, 0.04, -0.3, -0.76);
    for (let i = 0; i < 7; i++) {
      const x = 0.04 + (i - 3) * 0.045;
      add(
        cord(
          [
            [0.04, -0.3, -0.8],
            [x, -0.36, -0.98],
            [x + (i - 3) * 0.03, -0.42, -1.16],
          ],
          0.028,
          5,
        ),
        CORD,
      );
    }
  });
  for (const s of [-1, 1])
    part(scene, s < 0 ? 'left' : 'right', s * 0.24, 0.13, 0.1, add => {
      add(block(0.15, 0.09, 0.26, 0.5), LACQUER);
      add(ball(0.13, 0.09, 0.16), WHITE, 0, 0.09, 0.03);
      add(hoop(0.1, 0.025, 14).rotateX(1.2), CORD, 0, 0.15, 0.1);
    });
  return scene;
}
