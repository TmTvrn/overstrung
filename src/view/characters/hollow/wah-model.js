/** The Wah: a rocker pedal. The part you put your foot on is its upper jaw, and the rest is appetite. */
import * as T from 'three';
import { paintBox } from '../../build/paint.js';
import { ball, block, eyes, pipe, tin } from '../../build/shapes.js';

export const RADIUS = 1.75; // as modelled
const PAINT = [
  [0xe2571e, 95, 30], // hammered enamel
  [0xffa03c, 85, 30],
  [0xe6ecf0, 60, 235], // chrome trim
  [0x241d2b, 215], // rubber
  [0x453a52, 205],
  [0xb3182c, 190, 0, 0x300408], // its gums
  [0xff7d87, 150], // tongue
  [0xfff4dc, 70], // teeth and eyes
  [0x120d18, 40],
  [0x3d0713, 235], // down its throat
  [0xf6b73c, 90, 200], // the gear it swallows by
];
const [ENAMEL, LIGHT, CHROME, RUBBER, RIB, GUM, TONGUE, IVORY, BLACK, THROAT, BRASS] = PAINT.map((_, i) => i);
const part = paintBox(PAINT);

const LONG = 3.1,
  WIDE = 2.15;

export function rocker() {
  const scene = new T.Group();
  part(scene, 'jaw', 0, 0.5, 0, add => {
    add(block(WIDE, 0.66, LONG, 0.3), ENAMEL);
    add(block(WIDE + 0.1, 0.12, LONG + 0.1, 0.33), CHROME, 0, 0.2);
    add(block(WIDE - 0.24, 0.1, LONG - 0.24, 0.25), GUM, 0, 0.32);
    add(ball(0.62, 0.1, 0.8), THROAT, 0, 0.36, -0.3);
    for (let i = 0; i < 6; i++) add(ball(0.13, 0.2, 0.1), IVORY, (i - 2.5) * 0.31, 0.42, LONG / 2 - 0.22);
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) add(ball(0.09, 0.15, 0.12), IVORY, side * (WIDE / 2 - 0.2), 0.4, 0.9 - i * 0.36);
    // Rivets down its sides.
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++) add(ball(0.07), CHROME, side * (WIDE / 2 + 0.01), -0.08, -1.1 + i * 0.72);
  });
  part(scene, 'tongue', 0, 0.92, -0.3, add => {
    add(ball(0.42, 0.13, 0.85), TONGUE, 0, 0, 0.75);
    add(ball(0.05, 0.05, 0.6), GUM, 0, 0.11, 0.75);
  });
  // Whoever it has swallowed, looking out between its teeth, and the bulge they make when they kick. Neither is there as a rule.
  part(scene, 'guest', 0, 1.06, 1.42, add => eyes(add, IVORY, BLACK, 0.25, 0.28));
  for (const side of [-1, 1])
    part(scene, side < 0 ? 'bulgeL' : 'bulgeR', side * (WIDE / 2 - 0.15), 0.62, 0.3, add =>
      add(ball(0.52, 0.42, 0.62), ENAMEL),
    );
  // The rack it rocks on, seen when it is open.
  part(scene, 'gear', 0, 0.98, -0.85, add => {
    add(pipe(0.3, 0.16).rotateY(Math.PI / 2), BRASS);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      add(ball(0.08), BRASS, 0, Math.cos(a) * 0.33, Math.sin(a) * 0.33);
    }
  });
  const top = part(scene, 'treadle', 0, 1.02, -0.72, add => {
    add(block(WIDE - 0.02, 0.32, LONG - 0.05, 0.3), ENAMEL, 0, 0.12, 0.72);
    add(block(WIDE + 0.08, 0.1, LONG + 0.05, 0.33), CHROME, 0, -0.02, 0.72);
    add(block(WIDE - 0.36, 0.12, LONG - 0.95, 0.2), RUBBER, 0, 0.32, 0.42);
    for (let i = 0; i < 8; i++) add(block(WIDE - 0.5, 0.1, 0.1, 0.04), RIB, 0, 0.4, -0.42 + i * 0.24);
    add(block(WIDE - 0.3, 0.08, LONG - 0.4, 0.22), GUM, 0, -0.08, 0.72);
    for (let i = 0; i < 5; i++) add(ball(0.12, 0.2, 0.1), IVORY, (i - 2) * 0.34, -0.12, 0.72 + LONG / 2 - 0.2);
    // Its brow: a bead of the lighter enamel across the toe of it.
    add(ball(WIDE * 0.44, 0.16, 0.2), LIGHT, 0, 0.26, 0.72 + LONG / 2 - 0.42);
  });
  part(top, 'eyes', 0, 0.5, 1.72, add => eyes(add, IVORY, BLACK, 0.4, 0.46));
  part(top, 'lids', 0, 0.5, 1.72, add => {
    for (const side of [-1, 1])
      add(
        new T.SphereGeometry(0.435, 20, 9, 0, Math.PI * 2, 0, Math.PI * 0.5).rotateX(-0.5),
        LIGHT,
        side * 0.46,
        0.02,
        -0.01,
      );
  });
  for (const side of [-1, 1])
    for (const end of [-1, 1])
      part(scene, `${side < 0 ? 'l' : 'r'}${end < 0 ? 'back' : 'front'}`, side * 0.86, 0.16, end * 1.08, add => {
        add(tin(0.3, 0.24, 0.24), RUBBER);
        add(ball(0.3, 0.12, 0.34), RIB, 0, -0.04, 0.08);
      });
  return scene;
}
