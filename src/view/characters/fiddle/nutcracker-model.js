/** The Nutcracker: turned on a lathe and painted by somebody with a steady hand, and all of him made round one large mouth. */
import * as T from 'three';
import { paintBox } from '../../build/paint.js';
import { ball, block, eyes, ring, tin, turned } from '../../build/shapes.js';

const PAINT = [
  [0xb3202a, 70], // the coat
  [0x1b1a22, 60], // hat, boots
  [0xf3c04c, 70, 200], // braid and buttons
  [0xf1c39a, 95], // the face
  [0xf6f1e4, 120], // teeth, breeches, crossbelts
  [0xe9e4da, 200], // beard and hair
  [0xfff6e2, 50], // eyes
  [0x11101a, 40],
  [0x5a3018, 110], // bare wood: the handle, the inside of the mouth
  [0x2b1420, 150], // the dark behind the teeth
  [0xd8543c, 110], // cheeks, plume
  [0x26437c, 80], // cuffs and collar
];
const [COAT, BLACK, GOLD, SKIN, WHITE, HAIR, IVORY, INK, WOOD, DARK, ROSE, BLUE] = PAINT.map((_, i) => i);
const part = paintBox(PAINT);
/** His officer's clothes: places in the box, and what is in them instead. */
export const MAJOR = { [COAT]: 0x23407e, [BLUE]: 0xb3202a, [WHITE]: 0xf7f2e6, [ROSE]: 0xf0e6d0 };

export function soldier() {
  const scene = new T.Group();
  for (const side of [1, -1])
    part(scene, side > 0 ? 'legL' : 'legR', side * 0.27, 0.86, 0, add => {
      add(tin(0.2, 0.5, 0.22), WHITE, 0, -0.18);
      add(tin(0.22, 0.4, 0.2), BLACK, 0, -0.58);
      add(ring(0.21, 0.03), GOLD, 0, -0.39);
      add(ball(0.23, 0.14, 0.33), BLACK, 0, -0.75, 0.1);
    });
  part(scene, 'body', 0, 0.84, 0, add => {
    add(
      turned([
        [0.1, -0.08],
        [0.58, -0.06],
        [0.6, 0.02],
        [0.46, 0.28],
        [0.47, 0.42],
        [0.55, 0.72],
        [0.5, 0.9],
        [0.3, 0.98],
      ]),
      COAT,
    );
    add(ring(0.475, 0.055), WHITE, 0, 0.33);
    add(block(0.2, 0.17, 0.08, 0.03), GOLD, 0, 0.33, 0.47);
    add(ring(0.585, 0.035), GOLD, 0, 0.0);
    for (const side of [-1, 1]) {
      // crossed over his chest, flat to it
      const belt = new T.TorusGeometry(0.52, 0.045, 6, 24, 2.5).scale(1, 1, 0.75);
      belt.rotateZ(-Math.PI / 2 - 1.25).rotateY(-Math.PI / 2 + side * 0.72);
      add(belt, WHITE, 0, 0.6, 0);
      add(ball(0.24, 0.1, 0.24), GOLD, side * 0.53, 0.87);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        add(ball(0.04, 0.09, 0.04), GOLD, side * 0.55 + Math.cos(a) * 0.2, 0.78, Math.sin(a) * 0.2);
      }
    }
    for (let i = 0; i < 3; i++) add(ball(0.055), GOLD, 0, 0.5 + i * 0.15, 0.53 - (i === 2 ? 0.0 : 0.03));
    add(tin(0.3, 0.12, 0.27), BLUE, 0, 0.98);
  });
  for (const side of [1, -1])
    part(scene, side > 0 ? 'armL' : 'armR', side * 0.62, 1.62, 0, add => {
      add(tin(0.13, 0.62, 0.16), COAT, side * 0.04, -0.33);
      add(tin(0.165, 0.17, 0.155), BLUE, side * 0.05, -0.6);
      add(ring(0.165, 0.025), GOLD, side * 0.05, -0.52);
      add(ball(0.15, 0.17, 0.15), WHITE, side * 0.05, -0.77);
    });
  // The head is a box with a face on the front, as they are; what is under the moustache comes away.
  const head = part(scene, 'head', 0, 1.86, 0, add => {
    add(block(0.92, 0.62, 0.74, 0.2), SKIN, 0, 0.62);
    add(block(0.74, 0.5, 0.34, 0.12), SKIN, 0, 0.26, -0.2);
    add(block(0.62, 0.42, 0.1, 0.03), DARK, 0, 0.27, 0.0);
    add(ball(0.13, 0.15, 0.2), SKIN, 0, 0.56, 0.42);
    // His upper teeth, and over them a moustache with ideas.
    add(block(0.62, 0.12, 0.12, 0.03), WHITE, 0, 0.33, 0.33);
    for (const side of [-1, 1]) {
      add(ball(0.2, 0.075, 0.09).rotateZ(side * -0.18), HAIR, side * 0.18, 0.44, 0.43);
      add(ball(0.12, 0.05, 0.06).rotateZ(side * 0.75), HAIR, side * 0.4, 0.49, 0.4);
      add(ball(0.13, 0.1, 0.06), ROSE, side * 0.34, 0.6, 0.36);
      for (let i = 0; i < 4; i++) add(ball(0.13, 0.17, 0.15), HAIR, side * 0.47, 0.75 - i * 0.17, -0.02 - i * 0.03);
    }
    for (let i = 0; i < 5; i++) add(ball(0.15, 0.24, 0.12), HAIR, (i - 2) * 0.19, 0.4, -0.38);
    // the hat
    add(tin(0.42, 0.58, 0.47), BLACK, 0, 1.18, -0.08);
    add(ring(0.43, 0.045), GOLD, 0, 0.94, -0.08);
    add(ring(0.47, 0.045), GOLD, 0, 1.45, -0.08);
    add(tin(0.46, 0.05, 0.46), BLACK, 0, 1.47, -0.08);
    add(block(0.72, 0.06, 0.2, 0.08).rotateX(0.1), BLACK, 0, 0.93, 0.34);
    const star = new T.CylinderGeometry(0.17, 0.17, 0.06, 8).rotateX(Math.PI / 2);
    add(star, GOLD, 0, 1.2, 0.36);
    add(ball(0.08), ROSE, 0, 1.2, 0.4);
    for (let i = 0; i < 4; i++)
      add(ball(0.12 - i * 0.015, 0.17, 0.12 - i * 0.015), ROSE, 0, 1.52 + i * 0.14, 0.24 - i * 0.05);
  });
  const face = part(head, 'eyes', 0, 0.71, 0.4, add => eyes(add, IVORY, INK, 0.19, 0.215));
  part(face, 'brows', 0, 0.2, 0.06, add => {
    for (const side of [-1, 1]) add(ball(0.17, 0.05, 0.07).rotateZ(side * 0.16), HAIR, side * 0.2);
  });
  // It hangs from behind, where the handle goes in.
  part(head, 'jaw', 0, 0.24, -0.1, add => {
    add(block(0.62, 0.12, 0.34, 0.05), WOOD, 0, -0.03, 0.26);
    add(block(0.6, 0.12, 0.1, 0.03), WHITE, 0, 0.06, 0.44);
    for (const x of [-0.2, 0, 0.2]) add(block(0.025, 0.1, 0.03, 0.01), DARK, x, 0.06, 0.49);
    add(ball(0.3, 0.1, 0.09), SKIN, 0, -0.03, 0.46);
    // and the beard is the whole of his chin
    for (let i = 0; i < 5; i++)
      add(ball(0.11, 0.26 - Math.abs(i - 2) * 0.045, 0.1), HAIR, (i - 2) * 0.13, -0.24 + Math.abs(i - 2) * 0.05, 0.44);
    add(ball(0.13, 0.26, 0.09), HAIR, 0, -0.32, 0.49);
  });
  part(head, 'handle', 0, 0.32, -0.42, add => {
    add(block(0.2, 0.13, 0.7, 0.05).rotateX(0.55), WOOD, 0, 0.12, -0.3);
    add(ball(0.13), GOLD, 0, 0.3, -0.6);
  });
  return scene;
}

/** A walnut, and the half of one. */
export function walnut() {
  const g = new T.SphereGeometry(1, 18, 12),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      seam = 0.13 * Math.exp(-((y * 9) ** 2)),
      k = 1 + seam + 0.055 * Math.sin(x * 8 + 2 * Math.sin(z * 5)) * Math.sin(z * 9 + y * 4);
    p.setXYZ(i, x * k * 0.5, y * k * 0.42, z * k * 0.42);
  }
  g.computeVertexNormals();
  return g;
}
