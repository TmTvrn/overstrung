/** The Glass Jelly: a blown glass float in a net of old rope, with the ends trailing. Somebody has moved in, and left the light on. */
import * as T from 'three';
import { INK, eyes, part } from './beach-kit.js';
import { ball, horn } from '../../build/shapes.js';

export const RADIUS = 1.15;
export const ROPES = 7;
export const ropeAt = i => ((i + 0.5) / ROPES) * Math.PI * 2;

/** It looks along +z; its ropes just touch 0. */
export function jellyModel() {
  const scene = new T.Group();
  part(scene, 'glass', 0, 1.55, 0, add => {
    add(ball(0.92, 0.84, 0.92), INK.AQUA);
    add(ball(0.5, 0.3, 0.5), INK.AQUAPALE, 0, 0.56, -0.05);
    // A bubble or two, from the blowing.
    for (const [x, y, z, r] of [
      [0.52, 0.6, 0.3, 0.07],
      [-0.6, 0.5, 0.2, 0.09],
      [-0.2, 0.75, -0.4, 0.06],
    ])
      add(ball(r), INK.IVORY, x, y, z);
  });
  part(scene, 'net', 0, 1.55, 0, add => {
    const r = 0.95;
    add(new T.TorusGeometry(0.86, 0.07, 7, 34).rotateX(Math.PI / 2), INK.ROPE, 0, -0.42, 0);
    add(new T.TorusGeometry(0.3, 0.06, 7, 22).rotateX(Math.PI / 2), INK.ROPE, 0, 0.82, 0);
    // Diamonds, tied where they cross; none over the face.
    for (let i = 0; i < 8; i++)
      for (const way of [-1, 1]) {
        const a0 = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const at = t => {
          const a = a0 + way * t * 0.79,
            y = -0.45 + 1.28 * t,
            w = Math.sqrt(Math.max(0.05, 1 - (y / 0.95) ** 2));
          return [Math.sin(a) * r * w, y * 0.93, Math.cos(a) * r * w];
        };
        const [mx, , mz] = at(0.35);
        if (mz > 0.68 && Math.abs(mx) < 0.62) continue;
        add(
          horn(at, () => 0.042, { steps: 10, sides: 6 }),
          i % 2 ? INK.ROPE : INK.ROPEDARK,
        );
      }
    // The knot it was hung up by.
    add(ball(0.15, 0.13, 0.15), INK.ROPEDARK, 0, 0.96, 0);
    add(new T.TorusGeometry(0.16, 0.05, 7, 18), INK.ROPE, 0, 1.14, 0);
  });
  part(scene, 'eyes', 0, 1.62, 0.78, add => eyes(add, { r: 0.25, apart: 0.29, rim: INK.SEA }));
  part(scene, 'mouth', 0, 1.33, 0.93, add => add(ball(0.11, 0.07, 0.05), INK.SEA));
  for (let i = 0; i < ROPES; i++) {
    const a = ropeAt(i);
    const upper = part(scene, `rope${i}`, Math.sin(a) * 0.72, 1.12, Math.cos(a) * 0.72, add => {
      add(
        horn(
          t => [0.05 * Math.sin(t * 6), -0.56 * t, 0],
          () => 0.088,
          { steps: 6, sides: 8 },
        ),
        i % 2 ? INK.ROPE : INK.ROPEDARK,
      );
    });
    part(upper, `end${i}`, 0, -0.55, 0, add => {
      add(
        horn(
          t => [-0.05 * Math.sin(t * 6), -0.42 * t, 0],
          t => 0.08 - 0.02 * t,
          { steps: 5, sides: 8 },
        ),
        i % 2 ? INK.ROPE : INK.ROPEDARK,
      );
      add(ball(0.11, 0.1, 0.11), i % 3 ? INK.AQUAPALE : INK.CORAL, 0, -0.43, 0);
    });
  }
  return scene;
}
