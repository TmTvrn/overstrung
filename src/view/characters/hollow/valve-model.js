/** The Valve: blown glass with a silvered crown, a bakelite collar, and pins for feet. Everything it feels, it feels in the glass. */
import * as T from 'three';
import { paintBox } from '../../build/paint.js';
import { ball, eyes, ring, tin, turned } from '../../build/shapes.js';

const PAINT = [
  [0x7fa3a0, 40, 60, 0xff6a1c], // glass, and what comes through it
  [0xeaf3f6, 45, 235], // the silvering at the top
  [0x3a1d16, 105, 0], // bakelite
  [0xf0c070, 80, 215], // pins, collar
  [0xfff4dc, 60, 0, 0x3a1c08], // eyes
  [0x120d18, 40], // pupils
  [0x20303a, 90, 120, 0xffc25a], // the plates inside, seen through the front of it
  [0x24110d, 120], // brows
  [0xb9d6d2, 30, 40, 0xff8a30], // where the lamp catches the shoulder
];
const [GLASS, SILVER, BAKELITE, BRASS, IVORY, BLACK, PLATE, BROW, SHINE] = PAINT.map((_, i) => i);
const part = paintBox(PAINT);

export function glassValve() {
  const scene = new T.Group();
  part(scene, 'base', 0, 0.42, 0, add => {
    add(tin(0.56, 0.36), BAKELITE);
    add(ring(0.56, 0.05), BRASS, 0, 0.14);
    add(ring(0.55, 0.035), BRASS, 0, -0.12);
    add(ball(0.13, 0.13, 0.16), BAKELITE, 0, -0.06, 0.55);
  });
  // Six pins. Three and three, so that it can run.
  for (const side of [0, 1])
    part(scene, side ? 'heel' : 'toe', 0, 0.26, 0, add => {
      for (let i = 0; i < 3; i++) {
        const a = ((i * 2 + side) / 6) * Math.PI * 2 + 0.26,
          x = Math.cos(a) * 0.42,
          z = Math.sin(a) * 0.42;
        add(tin(0.075, 0.34, 0.085, 10), BRASS, x, -0.06, z);
        add(ball(0.1, 0.07, 0.12), BRASS, x * 1.08, -0.2, z * 1.08);
      }
    });
  part(scene, 'bulb', 0, 0.56, 0, add => {
    add(
      turned([
        [0.54, 0.02],
        [0.66, 0.2],
        [0.78, 0.4],
        [0.8, 0.62],
        [0.72, 0.82],
        [0.58, 0.98],
        [0.56, 1.12],
        [0.5, 1.28],
        [0.34, 1.42],
        [0.12, 1.5],
        [0.09, 1.6],
        [0.001, 1.62],
      ]),
      GLASS,
    );
    // The silvering, run down a little at the edge.
    add(
      turned([
        [0.585, 1.13],
        [0.52, 1.3],
        [0.36, 1.45],
        [0.13, 1.52],
        [0.1, 1.64],
        [0.001, 1.66],
      ]),
      SILVER,
    );
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + 0.3;
      add(
        ball(0.09, 0.1 + 0.05 * (i % 3), 0.05).rotateY(Math.PI / 2 - a),
        SILVER,
        Math.cos(a) * 0.55,
        1.08,
        Math.sin(a) * 0.55,
      );
    }
    // Its works show through the sides, with the light behind them.
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) add(ball(0.05, 0.26, 0.09), PLATE, side * 0.745, 0.56, -0.24 + i * 0.22);
    add(ball(0.16, 0.05, 0.07).rotateZ(-0.6), SHINE, -0.42, 0.94, 0.42);
  });
  const face = part(scene, 'eyes', 0, 1.22, 0.58, add => eyes(add, IVORY, BLACK, 0.29, 0.29));
  part(face, 'brows', 0, 0.3, 0.12, add => {
    for (const side of [-1, 1]) add(ball(0.23, 0.065, 0.09).rotateZ(side * 0.1), BROW, side * 0.3);
  });
  part(scene, 'mouth', 0, 0.86, 0.76, add => add(ball(0.13, 0.07, 0.05), BROW));
  return scene;
}
