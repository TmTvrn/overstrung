/** The Moth: it came for the felt. A fat furry body, four wings cut from the scraps of a hammer rail, and two feathers to hear you with. */
import * as T from 'three';
import { seededRandom } from '../../../shared/random.js';
import { paintBox } from '../../build/paint.js';
import { ball } from '../../build/shapes.js';
import { coat } from '../../build/fur.js';

export const RADIUS = 0.8; // as modelled

const PAINT = [
  [0x9c5a34, 240], // fur, in the shade
  [0xe0a35c, 240],
  [0xffe2a8, 235],
  [0xfff0cf, 225], // wing
  [0xe8653a, 225], // its band
  [0x7c2f2b, 230], // edges and veins
  [0x2aa7a0, 200], // the eye on it
  [0xffc145, 215],
  [0xfff4dc, 70], // eyes
  [0x120d18, 40],
];
const [SHADE, TAN, PALE, CREAM, BAND, WINE, TEAL, GOLD, IVORY, BLACK] = PAINT.map((_, i) => i);
const FUR = [SHADE, TAN, PALE];
const part = paintBox(PAINT);

/** A scrap of felt lying flat, seen from above and from below. `rim` is [x, z][]: its outline, rounded off. */
function scrap(add, colour, rim, y, side) {
  const line = new T.CatmullRomCurve3(
      rim.map(([x, z]) => new T.Vector3(x, 0, z)),
      true,
      'centripetal',
    ).getPoints(44),
    shape = new T.Shape(line.map(p => new T.Vector2(p.x * side, p.z)));
  for (const up of [1, -1]) {
    const g = new T.ShapeGeometry(shape),
      { position: at, normal } = g.attributes,
      index = Array.from(g.index.array);
    // Drawn on the page (x, y); laid on the floor (x, z), which turns it over.
    for (let i = 0; i < at.count; i++) {
      at.setXYZ(i, at.getX(i), y * up + 0.05 * Math.sin(at.getX(i) * 2.4), at.getY(i));
      normal.setXYZ(i, 0, up, 0);
    }
    if (up > 0) for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
    g.setIndex(index);
    add(g, colour);
  }
}
/** The same outline drawn in toward a point, for one scrap laid on another. */
const within = (rim, k, [x, z]) => rim.map(p => [x + (p[0] - x) * k, z + (p[1] - z) * k]);
const round = (x, z, r) =>
  Array.from({ length: 9 }, (_, i) => [
    x + Math.cos((i * Math.PI * 2) / 9) * r,
    z + Math.sin((i * Math.PI * 2) / 9) * r,
  ]);

// Out from the shoulder: x away from the body, z forward.
const FORE = [
  [0, -0.16],
  [0.02, 0.2],
  [0.55, 0.52],
  [1.15, 0.78],
  [1.62, 0.74],
  [1.6, 0.34],
  [1.42, -0.08],
  [1.02, -0.36],
  [0.45, -0.34],
];
const HIND = [
  [0, 0.16],
  [0.6, 0.06],
  [1.08, -0.18],
  [1.12, -0.56],
  [0.86, -0.92],
  [0.5, -0.96],
  [0.2, -0.62],
];

/** It looks along +z; its middle is at 0, so the rules may put it on the floor, on a wire or in the air. */
export function moth() {
  const scene = new T.Group(),
    dice = seededRandom(9);
  part(scene, 'body', 0, 0, 0, add => {
    const chest = [0.4, 0.36, 0.42],
      tail = [0.29, 0.27, 0.6];
    add(ball(...chest), TAN, 0, 0, 0.12);
    coat((g, c) => add(g, c, 0, 0, 0.12), dice, 260, chest, 0.17, 0.026, FUR);
    add(ball(...tail), TAN, 0, -0.03, -0.6);
    for (const z of [-0.5, -0.74, -0.96])
      add(new T.TorusGeometry(0.29 * Math.sqrt(1 - ((z + 0.6) / 0.62) ** 2), 0.045, 6, 22), WINE, 0, -0.03, z);
    coat((g, c) => add(g, c, 0, -0.03, -0.6), dice, 130, tail, 0.09, 0.02, FUR);
  });
  part(scene, 'head', 0, 0.1, 0.5, add => {
    const size = [0.33, 0.3, 0.29];
    add(ball(...size), TAN);
    coat(add, dice, 120, size, 0.1, 0.022, FUR, out => out.z > 0.15 && out.y > -0.5);
    for (const side of [-1, 1]) {
      const x = side * 0.2;
      add(ball(0.215), IVORY, x, 0.12, 0.13);
      add(ball(0.135), BLACK, x * 0.95, 0.205, 0.22);
      add(ball(0.042), IVORY, x * 0.95 - 0.05, 0.31, 0.3);
    }
    // A pair of snips where its tongue should be.
    for (const side of [-1, 1]) add(ball(0.045, 0.045, 0.14), WINE, side * 0.05, -0.1, 0.36);
  });
  for (const side of [-1, 1]) {
    const near = side < 0 ? 'left' : 'right';
    part(scene, `${near}Fore`, side * 0.24, 0.14, 0.18, add => {
      scrap(add, WINE, FORE, 0.012, side);
      scrap(add, CREAM, within(FORE, 0.9, [0.75, 0.16]), 0.03, side);
      scrap(add, BAND, within(FORE, 0.42, [1.42, 0.42]), 0.042, side);
      scrap(add, WINE, round(0.82, 0.18, 0.25), 0.05, side);
      scrap(add, GOLD, round(0.82, 0.18, 0.2), 0.06, side);
      scrap(add, TEAL, round(0.82, 0.18, 0.135), 0.07, side);
      scrap(add, BLACK, round(0.84, 0.19, 0.065), 0.08, side);
    });
    part(scene, `${near}Hind`, side * 0.2, 0.06, -0.08, add => {
      scrap(add, WINE, HIND, 0.012, side);
      scrap(add, BAND, within(HIND, 0.88, [0.6, -0.42]), 0.03, side);
      scrap(add, GOLD, within(HIND, 0.4, [0.78, -0.5]), 0.042, side);
    });
    part(scene, `${near}Feeler`, side * 0.12, 0.34, 0.62, add => {
      // A feather: a stem and its barbs.
      const stem = new T.QuadraticBezierCurve3(
        new T.Vector3(),
        new T.Vector3(side * 0.12, 0.2, 0.36),
        new T.Vector3(side * 0.44, 0.24, 0.62),
      );
      add(new T.TubeGeometry(stem, 10, 0.026, 5), WINE);
      for (let i = 2; i <= 9; i++) {
        const at = stem.getPoint(i / 9.5),
          reach = 0.34 * Math.sin((i / 10.5) * Math.PI);
        for (const lean of [-1, 1])
          add(
            new T.ConeGeometry(0.03, reach, 4)
              .translate(0, reach / 2, 0)
              .rotateZ(lean * 1.35)
              .rotateY(side * -0.75),
            TAN,
            at.x,
            at.y,
            at.z,
          );
      }
    });
  }
  return scene;
}
