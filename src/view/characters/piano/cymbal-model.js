/** The Cymbals: two spun brass plates hinged at the back like a clam, red felt between them, two eyes that would rather you hadn't looked,
    and a leather strap in a bow on top. */
import * as T from 'three';
import { paintBox } from '../../build/paint.js';
import { ball } from '../../build/shapes.js';

export const RADIUS = 1.3; // as modelled

const PAINT = [
  [0xf2b64a, 70, 215], // spun brass
  [0xffdc8a, 60, 215], // where the lathe tool caught it
  [0xb8741f, 95, 205], // and the groove beside that
  [0x9d1f2c, 240], // felt
  [0x5d1020, 245],
  [0x2c6f78, 215], // the strap
  [0x54b7b0, 205],
  [0xfff4dc, 70], // eyes
  [0x120d18, 40],
];
const [BRASS, LIGHT, GROOVE, FELT, DEEP, STRAP, PALE, IVORY, BLACK] = PAINT.map((_, i) => i);
const part = paintBox(PAINT);

/** How high the plate stands at `r` from its middle: a dome, and then a long slope to the edge. */
const bow = r => (r < 0.4 ? 0.2 + 0.25 * Math.sqrt(1 - (r / 0.42) ** 2) : 0.2 * (1 - ((r - 0.4) / 0.9) ** 1.4));
const spun = (from, to, lift, up) => {
  const n = Math.max(2, Math.ceil((to - from) / 0.07)),
    line = Array.from({ length: n + 1 }, (_, i) => {
      const r = from + ((to - from) * i) / n;
      return new T.Vector2(Math.max(r, 0.001), (bow(r) + lift) * up);
    });
  if (up > 0) line.reverse();
  return new T.LatheGeometry(line, 48);
};
/** One plate, its middle `z` forward of the hinge. `up` is 1 for the upper, -1 for the lower. */
function plate(add, up, z) {
  add(spun(0, RADIUS, 0.05, up), BRASS, 0, 0, z);
  for (const [r, wide, tone] of [
    [0.47, 0.05, GROOVE],
    [0.6, 0.035, LIGHT],
    [0.72, 0.05, GROOVE],
    [0.84, 0.035, LIGHT],
    [0.97, 0.05, GROOVE],
    [1.1, 0.035, LIGHT],
  ])
    add(spun(r, r + wide, 0.056, up), tone, 0, 0, z);
  add(new T.TorusGeometry(RADIUS, 0.05, 8, 56).rotateX(Math.PI / 2), LIGHT, 0, up * 0.05, z);
  // The felt inside it, seen when it opens.
  const felt = new T.CylinderGeometry(RADIUS * 0.95, RADIUS * 0.95, 0.03, 40);
  add(felt, FELT, 0, up * 0.045, z);
  add(new T.TorusGeometry(RADIUS * 0.62, 0.05, 6, 40).rotateX(Math.PI / 2), DEEP, 0, up * 0.03, z);
}

export function cymbals() {
  const scene = new T.Group(),
    back = -RADIUS;
  part(scene, 'lower', 0, 0.42, back, add => plate(add, -1, RADIUS));
  part(scene, 'upper', 0, 0.46, back, add => {
    plate(add, 1, RADIUS);
    // The hinge, a barrel with a knob at either end.
    add(new T.CylinderGeometry(0.1, 0.1, 0.62, 14).rotateZ(Math.PI / 2), GROOVE, 0, 0, 0.02);
    for (const side of [-1, 1]) add(ball(0.14), LIGHT, side * 0.33, 0, 0.02);
    // The strap, tied in a bow through the dome.
    add(ball(0.13, 0.1, 0.13), STRAP, 0, 0.53, RADIUS);
    for (const side of [-1, 1]) {
      add(
        new T.TorusGeometry(0.17, 0.055, 8, 20)
          .scale(1.35, 1, 1)
          .rotateX(1.15)
          .rotateY(side * 0.35),
        PALE,
        side * 0.27,
        0.58,
        RADIUS,
      );
      add(ball(0.06, 0.035, 0.24).rotateY(side * 0.7), STRAP, side * 0.17, 0.5, RADIUS + 0.24);
    }
  });
  part(scene, 'eyes', 0, 0.55, 0.32, add => {
    for (const side of [-1, 1]) {
      const x = side * 0.31;
      add(ball(0.33), IVORY, x);
      add(ball(0.17, 0.2, 0.1), BLACK, x * 0.9, 0.08, 0.27);
      add(ball(0.055), IVORY, x * 0.9 - 0.06, 0.17, 0.35);
    }
  });
  for (const side of [-1, 1])
    part(scene, side < 0 ? 'left' : 'right', side * 0.62, 0.12, 0.92, add => {
      add(ball(0.25, 0.15, 0.34), STRAP);
      add(ball(0.2, 0.1, 0.14), PALE, 0, 0.02, 0.24);
    });
  return scene;
}
