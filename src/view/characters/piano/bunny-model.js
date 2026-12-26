/** The Dust Bunny: what collects under a piano. Lint, hair and ends of wool, wound round nothing much, that has grown ears.
    Every fibre is modelled, but it is all one mesh, so a floor full of them is a handful of draw calls. */
import * as T from 'three';
import { seededRandom } from '../../../shared/random.js';
import { paintBox } from '../../build/paint.js';
import { ball } from '../../build/shapes.js';
import { coat } from '../../build/fur.js';

export const RADIUS = 0.8; // as modelled; the rules say how big each one is

const PAINT = [
  [0x6f6488, 240], // lint, in the shade
  [0x9a8db0, 240], // lint
  [0xc9bccf, 235], // lint, where the lamp gets at it
  [0xd8452f, 215], // ends of wool
  [0x27a79c, 215],
  [0xf0b23c, 215],
  [0xf08c98, 200], // felt, inside the ears
  [0xfff4dc, 70], // eyes and teeth
  [0x120d18, 40], // pupils
  [0x6d6480, 245], // soles
];
const [SHADE, LINT, PALE, RED, TEAL, GOLD, PINK, IVORY, BLACK, SOLE] = PAINT.map((_, i) => i);
const FUR = [SHADE, LINT, PALE];
const part = paintBox(PAINT);

/** An end of wool, wound part of the way round and left hanging. */
function wool(add, colour, r, tilt, start, turns) {
  const spin = new T.Euler(tilt, start, tilt * 0.6),
    curve = new T.CatmullRomCurve3(
      Array.from({ length: 9 }, (_, i) => {
        const t = i / 8,
          a = t * turns * Math.PI * 2,
          d = r * (1 + 0.05 * Math.sin(i * 2.1) + 0.5 * Math.max(0, t - 0.82));
        return new T.Vector3(Math.cos(a) * d, 0.07 * Math.sin(i * 1.7), Math.sin(a) * d).applyEuler(spin);
      }),
    );
  add(new T.TubeGeometry(curve, 26, 0.025, 5), colour);
}

/** It looks along +z and stands on 0. */
export function dustBunny() {
  const scene = new T.Group(),
    dice = seededRandom(5);
  part(scene, 'body', 0, 0.74, 0, add => {
    const size = [0.72, 0.64, 0.74],
      face = new T.Vector3(0, 0.42, 0.9).normalize();
    add(ball(...size), LINT);
    coat(add, dice, 640, size, 0.17, 0.03, FUR, out => out.dot(face) > 0.71);
    wool(add, RED, 0.87, 0.95, 0.4, 0.5);
    wool(add, TEAL, 0.87, -0.7, 2.4, 0.5);
    wool(add, GOLD, 0.89, 0.15, 4.1, 0.36);
    const scut = [0.2, 0.2, 0.2];
    const tail = (g, colour) => add(g, colour, 0, 0.12, -0.8);
    tail(ball(...scut), PALE);
    coat((g, c) => tail(g, Math.min(PALE, c + 1)), dice, 90, scut, 0.12, 0.022, FUR);
  });
  for (const side of [-1, 1]) {
    part(scene, side < 0 ? 'left' : 'right', side * 0.27, 1.22, -0.08, add => {
      const size = [0.17, 0.52, 0.1];
      add(ball(...size), LINT, 0, 0.44);
      add(ball(0.095, 0.38, 0.05), PINK, 0, 0.45, 0.075);
      coat(
        (g, c) => add(g, c, 0, 0.44),
        dice,
        120,
        size,
        0.075,
        0.02,
        FUR,
        out => out.z > 0.45,
      );
    });
    part(scene, side < 0 ? 'heel' : 'toe', side * 0.4, 0.14, 0.55, add => {
      add(ball(0.23, 0.15, 0.36), PALE);
      add(ball(0.13, 0.05, 0.16), SOLE, 0, -0.09, 0.1);
    });
  }
  part(scene, 'eyes', 0, 1.02, 0.52, add => {
    for (const side of [-1, 1]) {
      const x = side * 0.235;
      add(ball(0.215), IVORY, x);
      add(ball(0.135), BLACK, x * 0.92, 0.075, 0.105);
      add(ball(0.042), IVORY, x * 0.92 - 0.05, 0.175, 0.195);
    }
  });
  part(scene, 'nose', 0, 0.8, 0.74, add => {
    add(ball(0.1, 0.075, 0.08), PINK);
    for (const side of [-1, 1]) {
      add(ball(0.17, 0.13, 0.12), PALE, side * 0.13, -0.1, -0.03);
      add(ball(0.055, 0.095, 0.035), IVORY, side * 0.056, -0.22, 0.05);
    }
  });
  return scene;
}
