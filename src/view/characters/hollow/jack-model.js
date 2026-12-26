/** The Jack: a guitar plug on two solder lugs. The shaft of it is its nose, and it leads with that. */
import * as T from 'three';
import { paintBox } from '../../build/paint.js';
import { ball, eyes, pipe, ring } from '../../build/shapes.js';

const PAINT = [
  [0xdfe6ec, 55, 235, 0x2a6cff], // chrome, and what it looks like live
  [0xf2b64a, 70, 215], // brass
  [0x7b2fb0, 130, 20], // its jacket
  [0xb565e0, 120, 20],
  [0x17131f, 120], // the ring round its nose
  [0xfff4dc, 60, 0],
  [0x120d18, 40],
  [0xff9a3d, 140, 0], // boots
  [0xffd08a, 130, 0],
];
const [CHROME, BRASS, JACKET, LIGHT, BLACK, IVORY, PUPIL, BOOT, TOE] = PAINT.map((_, i) => i);
const part = paintBox(PAINT);

export function plug() {
  const scene = new T.Group();
  const body = part(scene, 'body', 0, 0.92, -0.1, add => {
    add(pipe(0.5, 1.0, 0.56), JACKET, 0, 0, -0.1);
    // Knurled, for the fingers.
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      add(ball(0.05, 0.05, 0.36), LIGHT, Math.cos(a) * 0.53, Math.sin(a) * 0.53, -0.16);
    }
    add(new T.TorusGeometry(0.55, 0.075, 8, 26), BRASS, 0, 0, 0.4);
    add(new T.TorusGeometry(0.5, 0.06, 8, 26), BRASS, 0, 0, -0.6);
    add(ball(0.54, 0.54, 0.2), BRASS, 0, 0, 0.42);
    add(pipe(0.24, 0.42, 0.42), BLACK, 0, 0, -0.78);
  });
  part(body, 'nose', 0, -0.04, 0.5, add => {
    add(pipe(0.22, 0.72), CHROME, 0, 0, 0.3);
    add(pipe(0.235, 0.1), BLACK, 0, 0, 0.62);
    add(pipe(0.22, 0.12), CHROME, 0, 0, 0.73);
    add(pipe(0.235, 0.08), BLACK, 0, 0, 0.82);
    add(ball(0.26, 0.26, 0.24), CHROME, 0, 0, 1.0);
    add(ball(0.13, 0.13, 0.14), CHROME, 0, 0, 1.2);
  });
  part(body, 'eyes', 0, 0.5, 0.3, add => eyes(add, IVORY, PUPIL, 0.31, 0.3));
  for (const side of [-1, 1])
    part(scene, side < 0 ? 'heel' : 'toe', side * 0.36, 0.2, 0.05, add => {
      add(ball(0.22, 0.17, 0.34), BOOT, 0, -0.02, 0.06);
      add(ball(0.18, 0.12, 0.14), TOE, 0, -0.02, 0.32);
      add(ring(0.14, 0.05, 14), BRASS, 0, 0.12, -0.04);
      add(pipe(0.07, 0.4).rotateX(Math.PI / 2), BRASS, 0, 0.26, -0.04);
    });
  return scene;
}
