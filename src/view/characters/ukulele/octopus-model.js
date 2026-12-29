/** The Octopus: a rubber bath toy, plum on top and lilac underneath, with a snorkel it has never needed. */
import * as T from 'three';
import { INK, eyes, part } from './beach-kit.js';
import { ball, horn } from '../../build/shapes.js';

export const RADIUS = 1.45;
export const ARMS = 8;
/** Which way each arm goes from the middle, radians from straight ahead. */
export const armAt = i => ((i + 0.5) / ARMS) * Math.PI * 2;
export const ARM = 1.5; // units, as modelled

/** It looks along +z and stands on 0. */
export function octopusModel() {
  const scene = new T.Group();
  const head = part(scene, 'head', 0, 0.62, 0, add => {
    add(ball(0.92, 0.98, 0.9), INK.PLUM, 0, 0.72, -0.12);
    add(ball(0.74, 0.44, 0.7), INK.PLUM, 0, 0.08, 0.02);
    // Paler spots, and the shine you get on wet rubber is left to the lamp.
    for (const [x, y, z, r] of [
      [0.42, 1.44, -0.18, 0.17],
      [-0.3, 1.58, -0.2, 0.12],
      [0.05, 1.5, -0.62, 0.15],
      [-0.66, 1.16, -0.4, 0.13],
      [0.74, 1.0, -0.36, 0.11],
    ])
      add(ball(r, r * 0.55, r), INK.LILAC, x, y, z);
    for (const side of [-1, 1]) add(ball(0.15, 0.09, 0.07), INK.PINK, side * 0.6, 0.3, 0.55);
  });
  part(head, 'eyes', 0, 0.66, 0.66, add => eyes(add, { r: 0.31, apart: 0.36, rim: INK.PLUMDARK }));
  part(head, 'mouth', 0, 0.22, 0.78, add => {
    add(new T.TorusGeometry(0.16, 0.085, 9, 20), INK.LILAC);
    add(ball(0.13, 0.13, 0.05), INK.THROAT);
  });
  part(head, 'snorkel', 0, 1.02, 0, add => {
    // Mask pushed up on its brow.
    add(new T.TorusGeometry(0.3, 0.085, 8, 26).scale(1.55, 0.82, 1).rotateX(-0.95), INK.GOLD, 0, 0.42, 0.44);
    add(ball(0.42, 0.05, 0.22).rotateX(0.62), INK.AQUAPALE, 0, 0.42, 0.43);
    add(new T.TorusGeometry(0.8, 0.055, 6, 40).rotateX(Math.PI / 2 + 0.12), INK.SEA, 0, 0.17, -0.12);
    add(
      horn(
        t => [0.86 + 0.12 * Math.sin(t * 3), -0.3 + 1.5 * t, 0.12 - 0.22 * t],
        () => 0.095,
        { steps: 12, sides: 10 },
      ),
      INK.GOLD,
    );
    add(
      horn(
        t => [0.86 + 0.12 * Math.sin(3), 1.08 + 0.2 * t, -0.1],
        () => 0.12,
        { steps: 2, sides: 10 },
      ),
      INK.CORAL,
    );
  });
  for (let i = 0; i < ARMS; i++)
    part(scene, `arm${i}`, Math.sin(armAt(i)) * 0.5, 0.42, Math.cos(armAt(i)) * 0.5, add => {
      const at = t => [0, 0.16 * Math.sin(t * 3.1) - 0.24 * t + 0.34 * Math.max(0, t - 0.72) ** 1.2, ARM * t];
      add(
        horn(at, t => 0.27 * (1 - t) + 0.075, { steps: 14, sides: 11 }),
        INK.PLUM,
      );
      add(ball(0.09), INK.PLUM, ...at(1));
      // Suckers, down both edges.
      for (let k = 0; k < 6; k++) {
        const [, y, z] = at(0.22 + k * 0.145),
          r = 0.115 - k * 0.012;
        for (const side of [-1, 1]) add(ball(r, r * 0.6, r), INK.LILAC, side * (0.2 - k * 0.026), y - 0.06, z);
      }
    });
  return scene;
}
