/** The Amp: a little valve combo in seafoam cloth and cream piping. Its grille is its grin, its lid is on a hinge, and what it is made of
    comes up on springs when that opens: three valves, all in a row, with nothing in front of them. */
import * as T from 'three';
import { paintBox } from '../../build/paint.js';
import { ball, block, eyes, pipe, ring, tin, turned } from '../../build/shapes.js';

export const RADIUS = 2; // as modelled
const PAINT = [
  [0x2fa39a, 200, 0], // its cloth
  [0x1f746f, 210, 0],
  [0xfff0cc, 150, 0], // piping
  [0xe9b35c, 215, 0], // grille cloth
  [0xb8792c, 220, 0],
  [0xe6ecf0, 60, 235], // chrome
  [0x1a1320, 100, 0], // knobs, mouth
  [0xfff4dc, 60, 0], // eyes, teeth
  [0x120d18, 40, 0],
  [0x7a3a1c, 165, 0], // leather
  [0xff4030, 60, 0, 0xff3420], // the jewel
  [0xffb070, 40, 40, 0xff7a22], // its valves
  [0xd8e6e8, 45, 225],
  [0x3b1410, 200, 0, 0x5a1804], // inside it
  [0xff9f1c, 150, 0], // shoes
];
const [CLOTH, SHADE, PIPING, GRILLE, WEAVE, CHROME, BLACK, IVORY, PUPIL, LEATHER, JEWEL, VALVE, SILVER, INSIDE, SHOE] =
  PAINT.map((_, i) => i);
const part = paintBox(PAINT);

const W = 3.5,
  H = 2.3,
  D = 1.7;

export function combo() {
  const scene = new T.Group();
  const box = part(scene, 'box', 0, 0.42, 0, add => {
    add(block(W, H, D, 0.24), CLOTH, 0, H / 2);
    add(block(W - 0.5, 0.14, D - 0.4, 0.15), INSIDE, 0, H + 0.0);
    // Chrome on its corners, where they get knocked.
    for (const x of [-1, 1])
      for (const y of [0.16, H - 0.16])
        for (const z of [-1, 1]) add(ball(0.2, 0.2, 0.2), CHROME, x * (W / 2 - 0.12), y, z * (D / 2 - 0.12));
    add(block(W - 0.55, H - 0.62, 0.12, 0.05), GRILLE, 0, H / 2 - 0.02, D / 2 + 0.02);
    for (let i = 0; i < 9; i++)
      add(block(0.05, H - 0.72, 0.05, 0.02), WEAVE, (i - 4) * 0.33, H / 2 - 0.02, D / 2 + 0.09);
    for (const y of [0.26, H - 0.3]) add(pipe(0.07, W - 0.5).rotateY(Math.PI / 2), PIPING, 0, y, D / 2 + 0.06);
    for (const side of [-1, 1])
      add(tin(0.07, H - 0.56, 0.07), PIPING, side * (W / 2 - 0.25), H / 2 - 0.02, D / 2 + 0.06);
    // Where its lead comes out.
    add(ring(0.17, 0.06, 16).rotateZ(Math.PI / 2), CHROME, W / 2, 0.7, 0.1);
    for (const y of [0.7, 1.5]) add(block(0.04, 0.05, D - 0.5, 0.02), SHADE, -W / 2 - 0.01, y, 0);
  });
  part(box, 'mouth', 0, 0.86, D / 2 + 0.1, add => {
    add(ball(1.05, 0.42, 0.1), BLACK);
    add(ball(0.62, 0.2, 0.08), LEATHER, 0, -0.16, 0.05);
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.26;
      add(ball(0.13, 0.13, 0.07), IVORY, x, 0.33 - 0.035 * (i - 3) ** 2 * 0.9, 0.07);
    }
  });
  part(box, 'lips', 0, 0.86, D / 2 + 0.13, add =>
    add(new T.TorusGeometry(1, 0.075, 8, 34).scale(1.07, 0.44, 1), PIPING),
  );
  part(box, 'eyes', 0, H - 0.32, D / 2 + 0.05, add => eyes(add, IVORY, PUPIL, 0.45, 0.62));
  part(box, 'brows', 0, H + 0.12, D / 2 + 0.3, add => {
    for (const side of [-1, 1]) add(ball(0.42, 0.1, 0.13).rotateZ(side * 0.12), LEATHER, side * 0.62);
  });
  // The chassis: down in the box with the lid shut over it, up on its springs when it isn't.
  part(box, 'works', 0, H - 0.95, -0.05, add => {
    add(block(W - 0.75, 0.16, D - 0.6, 0.1), CHROME);
    for (let i = -1; i < 2; i++) {
      add(tin(0.3, 0.22), BLACK, i * 0.92, 0.18);
      add(
        turned([
          [0.27, 0.12],
          [0.38, 0.36],
          [0.4, 0.62],
          [0.32, 0.9],
          [0.24, 1.08],
          [0.07, 1.18],
          [0.001, 1.2],
        ]),
        VALVE,
        i * 0.92,
        0.2,
      );
      add(
        turned([
          [0.335, 0.9],
          [0.25, 1.11],
          [0.08, 1.21],
          [0.001, 1.23],
        ]),
        SILVER,
        i * 0.92,
        0.2,
      );
    }
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++) add(ring(0.12, 0.03, 12), SILVER, side * 1.2, -0.14 - i * 0.12);
  });
  const lid = part(box, 'lid', 0, H + 0.02, -D / 2 + 0.12, add => {
    add(block(W - 0.04, 0.24, D - 0.1, 0.2), CLOTH, 0, 0.08, D / 2 - 0.14);
    add(block(W - 0.6, 0.06, 0.62, 0.08), CHROME, 0, 0.22, D - 0.62);
    add(ball(0.12), JEWEL, -1.22, 0.28, D - 0.62);
    // Its control panel. All of it is turned up.
    for (let i = 0; i < 5; i++) {
      add(tin(0.16, 0.14, 0.13, 14), BLACK, -0.75 + i * 0.44, 0.3, D - 0.62);
      add(ball(0.025, 0.025, 0.08), IVORY, -0.75 + i * 0.44 + 0.04, 0.375, D - 0.67);
    }
  });
  part(lid, 'handle', 0, 0.2, 0.35, add => {
    add(new T.TorusGeometry(0.62, 0.09, 8, 20, Math.PI).scale(1, 0.42, 1), LEATHER);
    for (const side of [-1, 1]) add(ball(0.13), CHROME, side * 0.62, 0.02);
  });
  for (const side of [-1, 1])
    part(scene, side < 0 ? 'heel' : 'toe', side * 0.95, 0.24, 0.12, add => {
      add(ball(0.42, 0.26, 0.62), SHOE, 0, -0.02, 0.16);
      add(ball(0.36, 0.16, 0.3), PIPING, 0, -0.1, 0.52);
      add(tin(0.17, 0.4), BLACK, 0, 0.24, -0.02);
      add(ball(0.12, 0.05, 0.2), PIPING, 0, 0.21, 0.24);
    });
  return scene;
}
