/** The Snowman: three balls that did not come out quite round, two sticks, and somebody's scarf. */
import * as T from 'three';
import { ball } from '../soft.js';
import { litBox, tin } from '../lit.js';
import { cord } from '../shapes.js';

const PAINT = [
  [0xf2f7fc, 235, 0, 0x1a2638], // snow
  [0xdde9f4, 240, 0, 0x162236], // snow that has been rolled in
  [0x1c1a22, 170], // coal
  [0xf07a22, 130], // the carrot
  [0xc6303a, 245], // scarf
  [0xf4ead6, 245],
  [0x4b3222, 210], // twigs
  [0x3a4c78, 230], // the hat: a bucket, with a band
  [0xe7c25c, 80, 200],
];
const [SNOW, ROLLED, COAL, CARROT, SCARF, STRIPE, TWIG, BUCKET, BAND] = PAINT.map((_, i) => i);
const part = litBox(PAINT);
export const HEAD = 0.56;

/** Lumps: a snowball is made with two hands. */
function lump(r, seed) {
  const g = new T.SphereGeometry(1, 26, 18),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      k = 1 + 0.035 * Math.sin(x * 4 + seed) * Math.cos(z * 5 + seed * 2) + 0.02 * Math.sin(y * 9 + x * 3 + seed);
    p.setXYZ(i, x * k * r, y * k * r * 0.94, z * k * r);
  }
  g.computeVertexNormals();
  return g;
}
/** Everything there is on one, as [geometry, colour, x, y, z]: he has one, and so does the floor, sometimes. */
export function headPieces() {
  const all = [[lump(HEAD, 3), SNOW, 0, 0, 0]];
  for (const side of [-1, 1]) {
    all.push([ball(0.1, 0.115, 0.07), COAL, side * 0.21, 0.14, HEAD * 0.87]);
    all.push([ball(0.03), SNOW, side * 0.21 - 0.03, 0.19, HEAD * 0.87 + 0.065]);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i - 2.5) * 0.24;
    all.push([
      ball(0.042),
      COAL,
      Math.sin(a) * 0.36,
      -0.12 - Math.cos(a) * 0.1 + 0.06 * Math.abs(i - 2.5) * 0.6,
      HEAD * 0.93 - Math.abs(a) * 0.12,
    ]);
  }
  all.push([new T.ConeGeometry(0.095, 0.5, 9).rotateX(Math.PI / 2 - 0.08), CARROT, 0.01, 0.01, HEAD + 0.2]);
  all.push([tin(0.36, 0.42, 0.29, 18).rotateZ(-0.14), BUCKET, 0.07, 0.62, -0.02]);
  all.push([new T.TorusGeometry(0.35, 0.05, 7, 22).rotateX(Math.PI / 2).rotateZ(-0.14), BAND, 0.04, 0.43, -0.02]);
  return all;
}
export const PALETTE = PAINT.map(([c]) => c);

export function snowPerson() {
  const scene = new T.Group();
  part(scene, 'base', 0, 0.66, 0, add => {
    add(lump(0.84, 1), SNOW);
    add(ball(0.3, 0.12, 0.3), ROLLED, 0.5, -0.5, 0.35);
    add(ball(0.26, 0.12, 0.3), ROLLED, -0.55, -0.5, 0.2);
  });
  const chest = part(scene, 'chest', 0, 1.52, 0, add => {
    add(lump(0.63, 2), SNOW);
    for (const y of [0.2, -0.03, -0.26]) add(ball(0.065), COAL, 0, y, 0.62 - Math.abs(y - 0.02) * 0.2);
  });
  // Round the neck, and it stays there whatever becomes of what is above it.
  part(chest, 'scarf', 0, 0.5, 0, add => {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      add(
        ball(0.13, 0.13, 0.15).rotateY(-a),
        i % 3 ? SCARF : STRIPE,
        Math.cos(a) * 0.43,
        0.03 * Math.sin(a * 2),
        Math.sin(a) * 0.43,
      );
    }
  });
  part(chest, 'tail', 0.24, 0.45, 0.42, add => {
    for (let i = 0; i < 5; i++) add(ball(0.15, 0.09, 0.07), i % 2 ? STRIPE : SCARF, 0.02 * i, -0.13 * i, 0.03 * i);
    for (let i = 0; i < 4; i++) add(ball(0.025, 0.08, 0.025), STRIPE, 0.0 + i * 0.06, -0.66, 0.13);
  });
  for (const side of [1, -1])
    part(chest, side > 0 ? 'armL' : 'armR', side * 0.55, 0.12, 0, add => {
      add(
        cord(
          [
            [0, 0, 0],
            [side * 0.32, 0.1, 0.04],
            [side * 0.62, 0.05, 0.1],
            [side * 0.95, 0.2, 0.14],
          ],
          0.05,
        ),
        TWIG,
      );
      for (const [x, y, z] of [
        [0.16, 0.16, 0.02],
        [0.2, 0.0, 0.1],
        [0.1, 0.18, -0.12],
      ])
        add(
          cord(
            [
              [side * 0.93, 0.19, 0.14],
              [side * (0.93 + x * 0.6), 0.19 + y * 0.6, 0.14 + z],
              [side * (0.93 + x), 0.19 + y, 0.14 + z * 1.4],
            ],
            0.03,
            5,
          ),
          TWIG,
        );
    });
  part(chest, 'head', 0, 0.94, 0.02, add => {
    for (const [g, c, x, y, z] of headPieces()) add(g, c, x, y, z);
  });
  return scene;
}
