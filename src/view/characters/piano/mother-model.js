/** The Dust Mother: a great heap of lint in curl papers, with everything that ever rolled under the piano wound into it: a pencil through her
    bun, a button, a coin for an earring. All geometry, one mesh, one draw call, like her young. */
import * as T from 'three';
import { seededRandom } from '../../../shared/random.js';
import { paintBox } from '../../build/paint.js';
import { ball } from '../../build/shapes.js';
import { coat } from '../../build/fur.js';

export const RADIUS = 1.25; // as modelled; the rules say how big she is

const PAINT = [
  [0x584c6c, 245], // lint, in the shade
  [0x83749c, 240], // lint
  [0xb9aac6, 235], // lint, where the lamp gets at it
  [0xd8452f, 215], // ends of wool
  [0x27a79c, 215],
  [0xf0b23c, 190], // pencil and wool
  [0xf08c98, 200], // felt: ears, tongue
  [0xfff4dc, 80], // eyes, teeth
  [0x120d18, 60], // pupils, buttonholes
  [0x3a1226, 235], // down her throat
  [0xe8dcc4, 220], // curl papers
  [0xd98a4a, 90, 255], // the coin
  [0x9b8cb4, 240], // eyelids
  [0xc99a6b, 200], // sharpened wood
];
const [SHADE, LINT, PALE, RED, TEAL, GOLD, PINK, IVORY, BLACK, THROAT, PAPER, COPPER, LID, WOOD] = PAINT.map(
  (_, i) => i,
);
const FUR = [SHADE, LINT, PALE];
const part = paintBox(PAINT);
const UP = new T.Vector3(0, 1, 0);

/** A rod from one point to another. */
function rod(from, to, r0, r1 = r0, sides = 10) {
  const a = new T.Vector3(...from),
    b = new T.Vector3(...to),
    along = b.clone().sub(a),
    g = new T.CylinderGeometry(r1, r0, along.length(), sides);
  return g
    .applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, along.normalize()))
    .translate(...a.add(b).multiplyScalar(0.5));
}
function strand(add, colour, r, tilt, start, turns, y) {
  const spin = new T.Euler(tilt, start, tilt * 0.6),
    points = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12,
        a = t * turns * Math.PI * 2,
        d = r * (1.02 + 0.03 * Math.sin(i * 2.1) + 0.6 * Math.max(0, t - 0.88));
      const at = new T.Vector3(Math.cos(a) * d, 0.09 * Math.sin(i * 1.7), Math.sin(a) * d).applyEuler(spin);
      at.y = at.y * 0.86 + y;
      return at;
    });
  add(new T.TubeGeometry(new T.CatmullRomCurve3(points), 40, 0.036, 6), colour);
}

/** She looks along +z and stands on 0. */
export function dustMother() {
  const scene = new T.Group(),
    dice = seededRandom(11);
  part(scene, 'body', 0, 1.08, 0, add => {
    const size = [1.18, 1.0, 1.14],
      face = new T.Vector3(0, 0.2, 0.98).normalize();
    add(ball(...size), LINT);
    coat(add, dice, 1050, size, 0.27, 0.042, FUR, out => out.dot(face) > 0.76);
    // Skirts, so that she sweeps the floor.
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + dice() * 0.2,
        r = 0.86 + dice() * 0.14;
      add(ball(0.3 + dice() * 0.08, 0.2, 0.3), i % 3 ? LINT : SHADE, Math.cos(a) * r, -0.86, Math.sin(a) * r);
    }
    strand(add, RED, 1.24, 0.5, 0.2, 0.62, 0);
    strand(add, TEAL, 1.24, -0.45, 2.9, 0.55, -0.1);
    strand(add, GOLD, 1.24, 0.12, 4.4, 0.45, -0.35);
    // A button that came off somebody's concert coat.
    const button = new T.CylinderGeometry(0.2, 0.2, 0.06, 18).rotateX(Math.PI / 2).rotateY(0.85);
    add(button, RED, 0.86, -0.42, 0.78);
    for (const [x, y] of [
      [-0.05, 0.05],
      [0.05, 0.05],
      [-0.05, -0.05],
      [0.05, -0.05],
    ])
      add(ball(0.026), BLACK, 0.885 + x * 0.66, -0.42 + y, 0.81 - x * 0.75);
  });
  part(scene, 'bun', 0, 2.12, -0.2, add => {
    const size = [0.56, 0.5, 0.54];
    add(ball(...size), LINT, 0, 0.22);
    coat((g, c) => add(g, Math.min(PALE, c + 1), 0, 0.22), dice, 190, size, 0.15, 0.03, FUR);
    // Yellow pencil, chewed at one end and sharp at the other.
    const from = [-1.15, 0.1, 0.16],
      to = [0.92, 0.56, 0.02];
    add(rod(from, to, 0.105, 0.105, 6), GOLD);
    add(rod(to, [1.2, 0.622, -0.017], 0.105, 0.03, 6), WOOD);
    add(ball(0.045), BLACK, 1.21, 0.624, -0.018);
    add(rod([-1.36, 0.053, 0.175], from, 0.115, 0.115, 10), PINK);
  });
  // Curl papers, three a side.
  for (const side of [-1, 1])
    part(scene, side < 0 ? 'curlsL' : 'curlsR', side * 0.86, 1.86, 0.3, add => {
      for (let i = 0; i < 3; i++) {
        const x = side * (0.02 + i * 0.22),
          y = 0.16 - i * 0.34,
          z = 0.2 - i * 0.12;
        add(new T.CylinderGeometry(0.19, 0.19, 0.52, 14).rotateX(0.5).rotateZ(side * 0.5), PAPER, x, y, z);
        add(
          new T.TorusGeometry(0.2, 0.036, 6, 18).rotateX(Math.PI / 2 + 0.5).rotateZ(side * 0.5),
          i % 2 ? TEAL : RED,
          x,
          y,
          z,
        );
      }
    });
  for (const side of [-1, 1])
    part(scene, side < 0 ? 'left' : 'right', side * 1.08, 1.62, -0.3, add => {
      const size = [0.2, 0.58, 0.12];
      add(ball(...size), LINT, side * 0.22, -0.45);
      add(ball(0.12, 0.42, 0.06), PINK, side * 0.24, -0.45, 0.09);
      coat(
        (g, c) => add(g, c, side * 0.22, -0.45),
        dice,
        110,
        size,
        0.1,
        0.026,
        FUR,
        out => out.z > 0.45,
      );
      // A copper coin on the one, nothing on the other. She lost it.
      if (side > 0) add(new T.CylinderGeometry(0.23, 0.23, 0.05, 24).rotateX(Math.PI / 2), COPPER, 0.26, -1.08, 0.08);
    });
  part(scene, 'eyes', 0, 1.42, 0.9, add => {
    for (const side of [-1, 1]) {
      const x = side * 0.32;
      add(ball(0.25), IVORY, x);
      add(ball(0.13), BLACK, x * 0.9, 0.03, 0.155);
      add(ball(0.045), IVORY, x * 0.9 - 0.05, 0.11, 0.25);
    }
  });
  // Heavy lids: they droop when she is tired and vanish when she isn't.
  part(scene, 'lids', 0, 1.42, 0.9, add => {
    for (const side of [-1, 1])
      add(
        new T.SphereGeometry(0.272, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5).rotateX(0.24).rotateZ(-side * 0.16),
        LID,
        side * 0.32,
        0.012,
      );
  });
  part(scene, 'mouth', 0, 0.98, 1.0, add => {
    add(ball(0.5, 0.42, 0.13), THROAT);
    add(ball(0.24, 0.12, 0.08), PINK, 0, -0.22, 0.09);
    for (const side of [-1, 1]) add(ball(0.09, 0.14, 0.05), IVORY, side * 0.1, 0.33, 0.1);
  });
  part(scene, 'lips', 0, 0.98, 1.02, add => {
    add(new T.TorusGeometry(1, 0.13, 8, 26).scale(0.5, 0.42, 0.6), PALE);
  });
  part(scene, 'nose', 0, 1.2, 1.12, add => add(ball(0.13, 0.1, 0.1), PINK));
  return scene;
}
