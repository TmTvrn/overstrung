/** The Top: turned pearwood on a steel point, lacquered in bands, with petals on its shoulders so that you can see it spin. The cap in the middle
    doesn't turn: that is where it keeps its face. */
import * as T from 'three';
import { paintBox } from '../../build/paint.js';
import { ball, cord, hoop, rod, turned } from '../../build/shapes.js';

export const RADIUS = 0.95; // as modelled

const PAINT = [
  [0x1f3f8f, 70], // indigo lacquer
  [0xfff0cc, 85], // cream
  [0xe0402c, 70], // vermilion
  [0xf6b93b, 80, 90], // gold
  [0xcfd6de, 60, 230], // steel
  [0xc98f56, 150], // bare wood
  [0xfff8ea, 45], // eyes
  [0x15111c, 40],
  [0xef8f86, 160], // cheeks
];
const [INDIGO, CREAM, RED, GOLD, STEEL, WOOD, IVORY, BLACK, PINK] = PAINT.map((_, i) => i);
const part = paintBox(PAINT);

/** It looks along +z and stands on its point at 0. */
export function spinningTop() {
  const scene = new T.Group();
  part(scene, 'body', 0, 0, 0, add => {
    add(rod(0.03, 0.12, 0.3, 14), STEEL, 0, 0.15);
    const band = (line, colour) => add(turned(line, 40), colour);
    band(
      [
        [0.12, 0.28],
        [0.34, 0.42],
        [0.62, 0.68],
      ],
      WOOD,
    );
    band(
      [
        [0.62, 0.68],
        [0.8, 0.83],
      ],
      RED,
    );
    band(
      [
        [0.8, 0.83],
        [0.92, 0.97],
        [0.95, 1.08],
      ],
      CREAM,
    );
    // The shoulders, petal by petal.
    for (let i = 0; i < 12; i++)
      add(
        turned(
          [
            [0.95, 1.08],
            [0.92, 1.17],
            [0.82, 1.25],
            [0.6, 1.33],
            [0.36, 1.38],
          ],
          5,
          (i / 12) * Math.PI * 2,
          Math.PI / 6,
        ),
        i % 2 ? INDIGO : i % 4 ? CREAM : RED,
      );
    add(hoop(0.945, 0.045, 44).rotateX(Math.PI / 2), GOLD, 0, 1.08);
  });
  // What is left of its cord, wound at the neck, and an end that flies out.
  part(scene, 'tail', 0, 1.4, 0, add => {
    add(hoop(0.35, 0.055).rotateX(Math.PI / 2), RED);
    add(
      cord(
        [
          [-0.32, 0, -0.1],
          [-0.62, 0.1, -0.28],
          [-0.86, -0.02, -0.2],
          [-1.12, 0.06, -0.36],
        ],
        0.045,
      ),
      RED,
    );
    add(ball(0.09, 0.09, 0.13), GOLD, -1.16, 0.06, -0.4);
  });
  part(scene, 'cap', 0, 1.36, 0, add => {
    add(ball(0.5, 0.42, 0.5), CREAM, 0, 0.12);
    add(rod(0.11, 0.07, 0.3), WOOD, 0, 0.62, -0.04);
    add(ball(0.13), RED, 0, 0.8, -0.04);
    for (const side of [-1, 1]) add(ball(0.09, 0.06, 0.04), PINK, side * 0.36, 0.08, 0.37);
    add(ball(0.06, 0.045, 0.04), BLACK, 0, 0.02, 0.485); // an o of a mouth
  });
  part(scene, 'eyes', 0, 1.6, 0.38, add => {
    for (const side of [-1, 1]) {
      add(ball(0.19, 0.22, 0.13), IVORY, side * 0.2);
      add(ball(0.1, 0.13, 0.07), BLACK, side * 0.18, 0.02, 0.09);
      add(ball(0.035), IVORY, side * 0.18 - 0.04, 0.08, 0.145);
    }
  });
  return scene;
}
