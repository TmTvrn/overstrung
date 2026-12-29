/** The Hermit: a coral crab with one good claw, in a shell it is very proud of. The shell is a part of its own, because it doesn't always have it. */
import { col } from '../../colours.js';
import * as T from 'three';
import { INK, part, whorl } from './beach-kit.js';
import { stained } from '../../build/paint.js';
import { ball, horn } from '../../build/shapes.js';

export const RADIUS = 1.05;
export const LEGS = 6;

const LYING = new T.Matrix4().makeRotationX(-0.95);
/** The shell by itself, its door to the front. */
export function shellInto(add, k = 1) {
  whorl(add, {
    wide: 0.42 * k,
    tall: 1.25 * k,
    turns: 2.7,
    fat: 0.6 * k,
    colours: [INK.SHELL, INK.SHELL, INK.STRIPE],
    bands: 21,
    start: 0.2,
    tilt: LYING,
  });
}
/** One lying about, or in the sling: striped like the one on its back, with the same pink door. */
export function shellShape() {
  const cream = col('#ffe2b8'),
    stripe = col('#d8632c'),
    pieces = [];
  whorl((g, c) => pieces.push([g, c ? stripe : cream]), {
    wide: 0.24,
    tall: 0.72,
    turns: 2.6,
    fat: 0.35,
    colours: [0, 1],
    bands: 26,
    tilt: LYING,
  });
  pieces.push([
    new T.TorusGeometry(0.27, 0.075, 8, 18).scale(1.05, 0.9, 1).translate(0.06, -0.06, 0.3),
    col('#ff8fa3'),
  ]);
  return stained(pieces);
}

/** A claw, open to the front. `k`: how big. */
export function claw(add, k, c, dark) {
  add(ball(0.27 * k, 0.21 * k, 0.33 * k), c, 0, 0, 0.12 * k);
  add(
    horn(
      t => [0.15 * k * Math.cos(t * 2.2), 0, k * (0.3 + 0.36 * t)],
      t => k * (0.14 * (1 - t) + 0.02),
      { steps: 6, sides: 8 },
    ),
    c,
  );
  add(
    horn(
      t => [-0.19 * k * Math.cos(t * 1.5), 0, k * (0.28 + 0.38 * t)],
      t => k * (0.1 * (1 - t) + 0.02),
      { steps: 6, sides: 8 },
    ),
    dark,
  );
}
/** Eyes on stalks, as one part. */
export function stalks(add, k, c, tall = 0.4) {
  for (const side of [-1, 1]) {
    const x = side * 0.2 * k;
    add(
      horn(
        t => [side * k * (0.12 + 0.1 * t), tall * k * t, 0.05 * k * t],
        () => 0.055 * k,
        { steps: 4, sides: 7 },
      ),
      c,
    );
    add(ball(0.185 * k), INK.IVORY, x * 1.12, (tall + 0.09) * k, 0.08 * k);
    add(ball(0.115 * k), INK.BLACK, x * 1.05, (tall + 0.17) * k, 0.18 * k);
    add(ball(0.04 * k), INK.IVORY, x * 1.05 - 0.05 * k, (tall + 0.25) * k, 0.26 * k);
  }
}

/** It looks along +z and stands on 0. */
export function hermitModel() {
  const scene = new T.Group();
  part(scene, 'shell', 0, 0.68, -0.12, add => {
    shellInto(add);
    // The door: a pink lip to look out of.
    add(new T.TorusGeometry(0.46, 0.13, 10, 26).scale(1.05, 0.9, 1), INK.PINK, 0.1, -0.1, 0.52);
    add(ball(0.42, 0.36, 0.1), INK.THROAT, 0.1, -0.1, 0.46);
  });
  const crab = part(scene, 'crab', 0, 0.42, 0.3, add => {
    add(ball(0.43, 0.32, 0.4), INK.CORAL);
    add(ball(0.33, 0.2, 0.2), INK.PEACH, 0, -0.08, 0.26);
    // What a hermit has under its shell and would rather you didn't see.
    add(
      horn(
        t => [0.14 * Math.sin(t * 5), 0.02 + 0.18 * t, -0.25 - 0.42 * t],
        t => 0.27 * (1 - t) + 0.08,
        { steps: 8, sides: 10 },
      ),
      INK.PEACH,
    );
    add(ball(0.09, 0.04, 0.04), INK.THROAT, 0, -0.02, 0.44);
    for (const side of [-1, 1]) add(ball(0.09, 0.05, 0.05), INK.PINK, side * 0.27, 0.02, 0.33);
  });
  // Coral on koa is lost. So it has been wearing these all along, for just such an occasion.
  part(crab, 'trunks', 0, 0, 0, add => {
    add(ball(0.5, 0.39, 0.42), INK.AQUA, 0, 0.02, -0.2);
    add(ball(0.34, 0.3, 0.32), INK.AQUA, 0, 0.12, -0.5);
    add(new T.TorusGeometry(0.42, 0.065, 8, 24).scale(1.08, 0.86, 1).rotateX(-0.25), INK.YOLK, 0, 0.03, -0.04);
    for (const [x, y, z] of [
      [0, 0.41, -0.24],
      [-0.27, 0.32, -0.28],
      [0.27, 0.32, -0.28],
      [-0.13, 0.4, -0.5],
      [0.15, 0.39, -0.56],
      [-0.44, 0.13, -0.25],
      [0.44, 0.13, -0.25],
      [0, 0.28, -0.76],
    ])
      add(ball(0.075), INK.PETAL, x, y - 0.01, z);
  });
  part(crab, 'eyes', 0, 0.2, 0.18, add => stalks(add, 1.15, INK.CORAL, 0.34));
  part(crab, 'clawL', -0.46, -0.04, 0.26, add => claw(add, 1.3, INK.CORAL, INK.CORALDARK));
  part(crab, 'clawR', 0.44, -0.08, 0.26, add => claw(add, 0.82, INK.CORAL, INK.CORALDARK));
  for (let i = 0; i < LEGS; i++) {
    const side = i % 2 ? 1 : -1,
      z = 0.12 - (i >> 1) * 0.2;
    part(crab, `leg${i}`, side * 0.34, -0.06, z, add => {
      add(
        horn(
          t => [side * 0.56 * t, 0.26 * Math.sin(t * 2.6) - 0.36 * t * t, -0.05 * i * t],
          t => 0.085 * (1 - t) + 0.03,
          { steps: 8, sides: 7 },
        ),
        INK.CORALDARK,
      );
    });
  }
  return scene;
}
