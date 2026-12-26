/** One of a pair of fuzzy dice: a cube of plush with felt spots, and two button eyes that hold on while the rest of it rolls. Cherry as
    modelled; `dyed` is the same strip of colours for the other one. */
import * as T from 'three';
import { seededRandom } from '../../../shared/random.js';
import { paintBox } from '../../build/paint.js';
import { ball, eyes } from '../../build/shapes.js';
import { coat } from '../../build/fur.js';

export const HALF = 0.86; // half its width
const PAINT = [
  [0x9c1530, 245], // plush in the shade
  [0xe0304c, 240], // plush
  [0xff7a86, 235],
  [0x1c1524, 215], // felt spots
  [0xfff4dc, 60], // eyes
  [0x120d18, 40],
  [0x2a2030, 230], // mouth
];
const [SHADE, PLUSH, PALE, SPOT, IVORY, BLACK, MOUTH] = PAINT.map((_, i) => i);
const part = paintBox(PAINT);
const TURQUOISE = [0x0c6d70, 0x17b0a6, 0x7be8d6];
export const dyed = new T.DataTexture(
  new Uint8Array(
    PAINT.flatMap(([c], i) => {
      const as = TURQUOISE[i] ?? c;
      return [as >> 16, (as >> 8) & 255, as & 255, 255];
    }),
  ),
  PAINT.length,
  1,
);
dyed.colorSpace = T.SRGBColorSpace;
dyed.needsUpdate = true;

/** A ball pushed out into a box: how far out each way of looking goes. */
const N = 7;
const square = (x, y, z) => (Math.abs(x) ** N + Math.abs(y) ** N + Math.abs(z) ** N) ** (-1 / N) * Math.hypot(x, y, z);
function boxed(g) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      k = square(x, y, z) * HALF;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  return g;
}
const S = 0.42;
const SPOTS = {
  1: [[0, 0]],
  2: [
    [-S, -S],
    [S, S],
  ],
  3: [
    [-S, -S],
    [0, 0],
    [S, S],
  ],
  4: [
    [-S, -S],
    [S, S],
    [-S, S],
    [S, -S],
  ],
  5: [
    [-S, -S],
    [S, S],
    [-S, S],
    [S, -S],
    [0, 0],
  ],
  6: [
    [-S, -S],
    [S, S],
    [-S, S],
    [S, -S],
    [-S, 0],
    [S, 0],
  ],
};
/** Opposite sides come to seven. */
const SIDES = {
  1: g => g,
  6: g => g.rotateX(Math.PI),
  2: g => g.rotateX(Math.PI / 2),
  5: g => g.rotateX(-Math.PI / 2),
  3: g => g.rotateZ(-Math.PI / 2),
  4: g => g.rotateZ(Math.PI / 2),
};

/** No hair grows on felt. */
const SPIN = Object.fromEntries(
  Object.entries(SIDES).map(([n, turn]) => [
    n,
    SPOTS[n].map(([x, z]) => {
      const at = turn(new T.BufferGeometry().setFromPoints([new T.Vector3(x, HALF, z)])).attributes.position;
      return new T.Vector3().fromBufferAttribute(at, 0);
    }),
  ]),
);
const AT = new T.Vector3();
function onSpot({ x, y, z }) {
  AT.set(x, y, z).multiplyScalar(square(x, y, z) * HALF);
  return Object.entries(SPIN).some(([n, spots]) => spots.some(s => s.distanceTo(AT) < (n === '1' ? 0.34 : 0.25)));
}

export function fuzzyDie() {
  const scene = new T.Group(),
    dice = seededRandom(5);
  part(scene, 'cube', 0, 0.98, 0, add => {
    const body = boxed(new T.SphereGeometry(1, 36, 24));
    body.computeVertexNormals();
    add(body, PLUSH);
    // Combed on as a ball's would be, and pushed out to the corners with the rest of it.
    coat((g, c) => add(boxed(g), c), dice, 740, [1, 1, 1], 0.2, 0.038, [SHADE, PLUSH, PALE], onSpot);
    for (const [n, turn] of Object.entries(SIDES))
      for (const [x, z] of SPOTS[n]) {
        const r = n === '1' ? 0.27 : 0.19;
        add(turn(new T.CylinderGeometry(r, r * 1.05, 0.12, 16).translate(x, HALF + 0.09, z)), SPOT);
      }
  });
  part(scene, 'eyes', 0, 1.3, HALF + 0.1, add => eyes(add, IVORY, BLACK, 0.35, 0.37));
  part(scene, 'mouth', 0, 0.72, HALF + 0.12, add => add(ball(0.17, 0.08, 0.06), MOUTH));
  return scene;
}
