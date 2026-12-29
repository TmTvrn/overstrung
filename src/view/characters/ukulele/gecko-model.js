/** The Gecko: leaf green, with a pinch of gold dust on its neck and three red marks on its back. All eyes, feet and tail. */
import * as T from 'three';
import { col } from '../../colours.js';
import { INK, part } from './beach-kit.js';
import { stained } from '../../build/paint.js';
import { ball, horn } from '../../build/shapes.js';

export const RADIUS = 0.9;
/** The four legs, by name: which side, how far along, and which way they reach. */
export const LEGS = [
  ['foreL', -1, 0.5, 0.75],
  ['foreR', 1, 0.5, 0.75],
  ['hindL', -1, -0.5, -0.7],
  ['hindR', 1, -0.5, -0.7],
];

/** It looks along +z and lies on 0. */
export function geckoModel() {
  const scene = new T.Group();
  const body = part(scene, 'body', 0, 0.34, 0, add => {
    add(ball(0.46, 0.34, 0.86), INK.LEAF, 0, 0.02, 0);
    add(ball(0.4, 0.26, 0.74), INK.LEAFPALE, 0, -0.1, 0.02);
    add(ball(0.1, 0.05, 0.36), INK.LEAFDARK, 0, 0.33, -0.1);
    for (const [x, z, r] of [
      [0, 0.18, 0.13],
      [-0.17, -0.2, 0.11],
      [0.17, -0.32, 0.12],
    ])
      add(ball(r, 0.05, r * 1.6), INK.RED, x, 0.31 - Math.abs(x) * 0.3, z);
    // The gold it has been rolling in.
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        d = 0.1 + (i % 4) * 0.07;
      add(ball(0.045, 0.03, 0.045), INK.GOLD, Math.cos(a) * d * 1.2, 0.32 - d * 0.22, 0.52 + Math.sin(a) * d * 0.7);
    }
  });
  part(body, 'throat', 0, -0.04, 0.86, add => add(ball(0.34, 0.24, 0.32), INK.CORAL));
  const head = part(body, 'head', 0, 0.12, 0.8, add => {
    add(ball(0.5, 0.33, 0.52), INK.LEAF, 0, 0, 0.28);
    add(ball(0.4, 0.22, 0.34), INK.LEAF, 0, -0.06, 0.62);
    // One long pleased mouth, right round.
    add(
      new T.TorusGeometry(0.42, 0.035, 6, 24, Math.PI).rotateX(Math.PI / 2).scale(0.98, 1, 1.18),
      INK.THROAT,
      0,
      -0.1,
      0.42,
    );
    for (const side of [-1, 1]) add(ball(0.035), INK.BLACK, side * 0.12, 0.1, 0.9);
    add(ball(0.13, 0.05, 0.2), INK.RED, 0, 0.29, 0.42);
  });
  part(head, 'eyes', 0, 0.26, 0.26, add => {
    for (const side of [-1, 1]) {
      const x = side * 0.36;
      add(ball(0.29, 0.29, 0.29), INK.SKY, x, -0.02, 0);
      add(ball(0.245), INK.IVORY, x * 1.03, 0.05, 0.07);
      add(ball(0.13, 0.17, 0.13), INK.BLACK, x * 1.03, 0.17, 0.17);
      add(ball(0.05), INK.IVORY, x * 1.03 - 0.06, 0.29, 0.24);
    }
  });
  part(head, 'tongue', 0, -0.06, 0.86, add => {
    add(
      horn(
        t => [0, 0, t],
        () => 0.075,
        { steps: 4, sides: 8 },
      ),
      INK.PINK,
    );
    add(ball(0.15, 0.1, 0.1), INK.PINK, 0, 0, 1);
  });
  for (const [name, side, z, reach] of LEGS)
    part(body, name, side * 0.34, -0.06, z, add => {
      add(
        horn(
          t => [side * 0.62 * t, 0.12 * Math.sin(t * Math.PI) - 0.16 * t, reach * 0.55 * t * t],
          t => 0.15 - 0.04 * t,
          {
            steps: 8,
            sides: 9,
          },
        ),
        INK.LEAF,
      );
      // Five round toes that will hold to anything.
      const [x, y, zz] = [side * 0.64, -0.2, reach * 0.58];
      add(ball(0.14, 0.07, 0.14), INK.LEAF, x, y, zz);
      for (let i = 0; i < 5; i++) {
        const a = Math.atan2(reach, side) + (i - 2) * 0.52;
        add(ball(0.095, 0.055, 0.095), INK.LEAFPALE, x + Math.cos(a) * 0.23, y - 0.02, zz + Math.sin(a) * 0.23);
      }
    });
  // The tail in three, so that it can say things.
  let on = body;
  const thick = [0.27, 0.2, 0.13, 0.03];
  for (let i = 0; i < 3; i++)
    on = part(on, `tail${i}`, 0, i ? 0 : -0.02, i ? -0.5 : -0.72, add => {
      add(
        horn(
          t => [0, 0, -0.56 * t],
          t => thick[i] + (thick[i + 1] - thick[i]) * t,
          { steps: 5, sides: 10 },
        ),
        i === 1 ? INK.LEAF : i ? INK.LEAFPALE : INK.LEAF,
      );
      add(ball(thick[i] * 1.02), i === 2 ? INK.LEAFPALE : INK.LEAF);
      if (i)
        add(
          horn(
            t => [0, 0, -0.1 - 0.16 * t],
            () => thick[i] * 1.0,
            { steps: 1, sides: 10 },
          ),
          INK.LEAFDARK,
        );
    });
  return scene;
}

/** Slip's, when Slip has gone: curled as it lies, in her colours. */
export function tailShape() {
  const blue = col('#2f7dff'),
    belly = col('#ffe169'),
    violet = col('#5b2fd6'),
    along = t => [0.55 - 1.15 * t, 0.1 * Math.sin(t * 5), 0.34 * Math.sin(t * 4.4)],
    thick = t => 0.24 * (1 - t) ** 0.8 + 0.03,
    length = (from, to, by = 1) => horn(along, t => thick(t) * by, { from, to, steps: 9, sides: 10 }),
    pieces = [
      [length(0, 0.62), blue],
      [length(0.6, 1), belly],
      [ball(0.27, 0.25, 0.25).translate(0.55, 0, 0), col('#ff5fae')],
    ];
  for (let i = 0; i < 4; i++) pieces.push([length(0.1 + i * 0.16, 0.16 + i * 0.16, 1.06), violet]);
  return stained(pieces);
}
