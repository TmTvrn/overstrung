/** The Skates: white boots, red laces, and somebody's best blades. The two of them are one body, until they are not. */
import * as T from 'three';
import { ball } from '../soft.js';
import { block, eyes, litBox, turned } from '../lit.js';
import { cord } from '../shapes.js';

const PAINT = [
  [0xf3efe8, 90], // boot
  [0xd8cfc6, 110], // its seams
  [0xc8283a, 200], // laces
  [0xf0b9a4, 235], // lining
  [0xdfe9f2, 25, 235, 0x0c1a2a], // steel
  [0x5b3524, 110], // sole
  [0xfff6e2, 50],
  [0x120f18, 40],
  [0x7a2432, 120],
  [0xf0c763, 60, 210], // eyelets
];
const [BOOT, SEAM, LACE, LINING, STEEL, SOLE, IVORY, INK, MOUTH, BRASS] = PAINT.map((_, i) => i);
const part = litBox(PAINT);

/** Toe forward. The sole of it is at nothing, and the blade hangs under. */
function boot(add, side) {
  add(block(0.62, 0.14, 1.5, 0.27), SOLE, 0, 0.05, 0.08);
  add(block(0.44, 0.16, 0.36, 0.1), SOLE, 0, -0.02, -0.5);
  add(ball(0.35, 0.33, 0.52), BOOT, 0, 0.27, 0.42);
  add(ball(0.33, 0.36, 0.56), BOOT, 0, 0.36, -0.08);
  add(
    turned([
      [0.36, 1.42],
      [0.39, 1.38],
      [0.34, 1.1],
      [0.29, 0.82],
      [0.32, 0.55],
      [0.37, 0.3],
      [0.3, 0.1],
    ]).scale(1, 1, 1.12),
    BOOT,
    0,
    0,
    -0.34,
  );
  add(new T.TorusGeometry(0.355, 0.055, 8, 24).rotateX(Math.PI / 2).scale(1, 1, 1.12), SEAM, 0, 1.4, -0.34);
  add(ball(0.3, 0.05, 0.33), MOUTH, 0, 1.38, -0.34);
  // The tongue of it, out over the front.
  add(ball(0.21, 0.32, 0.07).rotateX(0.42), LINING, 0, 1.4, 0.1);
  for (let i = 0; i < 6; i++) {
    const t = i / 5,
      y = 0.62 + t * 0.68,
      z = 0.24 - Math.sin(t * 1.9) * 0.2 - t * 0.02;
    for (const s of [-1, 1]) {
      add(ball(0.035), BRASS, s * 0.17, y, z);
      add(ball(0.175, 0.03, 0.035).rotateZ(s * 0.35), LACE, 0, y + 0.03, z + 0.05);
    }
  }
  for (const s of [-1, 1]) {
    // a bow, and two ends that are never the same
    add(new T.TorusGeometry(0.13, 0.035, 6, 14).scale(1, 0.62, 1).rotateZ(s * 0.35), LACE, s * 0.14, 1.36, 0.17);
    add(
      cord(
        [
          [s * 0.03, 1.34, 0.18],
          [s * 0.1, 1.16, 0.27],
          [s * 0.17, 0.98 - 0.08 * s * side, 0.24],
        ],
        0.03,
        5,
      ),
      LACE,
    );
  }
  add(ball(0.06), LACE, 0, 1.35, 0.19);
}
function blade(add) {
  for (const [z, w] of [
    [0.45, 0.2],
    [-0.45, 0.17],
  ])
    add(block(0.09, 0.34, w, 0.03), STEEL, 0, -0.16, z);
  const edge = new T.Shape();
  edge.moveTo(-0.92, -0.05);
  edge.quadraticCurveTo(-0.95, -0.2, -0.78, -0.2);
  edge.lineTo(0.72, -0.2);
  edge.quadraticCurveTo(1.12, -0.2, 1.1, 0.12);
  edge.quadraticCurveTo(1.08, 0.24, 0.96, 0.17);
  edge.quadraticCurveTo(1.0, -0.04, 0.8, -0.05);
  edge.closePath();
  const g = new T.ExtrudeGeometry(edge, { depth: 0.07, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.035);
  g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  add(g.rotateY(-Math.PI / 2), STEEL, 0, -0.27, 0);
}
export const HIGH = 0.5; // the sole, off the floor

export function pairOfSkates() {
  const scene = new T.Group();
  for (const side of [1, -1]) {
    const n = side > 0 ? 'L' : 'R',
      shoe = part(scene, 'boot' + n, side * 0.52, HIGH, 0, add => boot(add, side));
    part(shoe, 'blade' + n, 0, 0, 0, blade);
    const face = part(shoe, 'eyes' + n, 0, 0.55, 0.55, add => eyes(add, IVORY, INK, 0.185, 0.185));
    part(face, 'brows' + n, 0, 0.21, 0.04, add => {
      for (const s of [-1, 1]) add(ball(0.18, 0.055, 0.075).rotateZ(s * 0.14), MOUTH, s * 0.19);
    });
    part(shoe, 'mouth' + n, 0, 0.24, 0.9, add => add(ball(0.12, 0.055, 0.07), MOUTH));
  }
  return scene;
}
