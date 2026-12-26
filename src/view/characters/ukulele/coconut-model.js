/** The Coconut and its two halves. Every one of them has a face already: two eyes and a mouth, where the shoot comes out. */
import { col } from '../../colours.js';
import * as T from 'three';
import { seededRandom } from '../../../shared/random.js';
import { INK, eyes, part } from './beach-kit.js';
import { stained } from '../../build/paint.js';
import { ball, horn, turned } from '../../build/shapes.js';
import { coat } from '../../build/fur.js';

export const RADIUS = 1.15;
export const HALF = 0.85;
const FUR = [INK.BARKDARK, INK.BARK, INK.STRAW];

/** A crack, from (a, up) on the shell, wandering. */
function crack(add, dice, r, a0, y0, turn, long) {
  let a = a0,
    y = y0;
  const points = [];
  for (let i = 0; i < 6; i++) {
    const w = Math.sqrt(Math.max(0, 1 - y * y));
    points.push(new T.Vector3(Math.sin(a) * w, y, Math.cos(a) * w).multiplyScalar(r));
    a += turn * long * (i % 2 ? 1.5 : 0.35);
    y += (i % 2 ? -1 : 1) * 0.16 + (dice() - 0.5) * 0.08;
  }
  const line = new T.CatmullRomCurve3(points, false, 'catmullrom', 0.05);
  add(new T.TubeGeometry(line, 24, 0.07, 6), INK.MILK);
  add(new T.TubeGeometry(line, 24, 0.085, 6).scale(0.97, 0.97, 0.97), INK.BARKDARK);
}

/** It looks along +z and stands on 0. */
export function coconutModel() {
  const scene = new T.Group(),
    dice = seededRandom(21);
  const body = part(scene, 'body', 0, 1.12, 0, add => {
    const size = [1.02, 1.0, 1.02],
      face = new T.Vector3(0, 0.36, 0.93).normalize();
    add(ball(...size), INK.BARK);
    coat(add, dice, 560, size, 0.2, 0.034, FUR, out => out.dot(face) > 0.72);
    // Bald round the face, as they are.
    add(ball(0.74, 0.7, 0.4), INK.STRAW, 0, 0.3, 0.7);
  });
  part(body, 'tuft', 0, 0.98, -0.12, add => {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        lean = 0.12 + (i % 3) * 0.14;
      add(
        horn(
          t => [Math.cos(a) * lean * (0.4 + 2 * t * t), 0.5 * t - 0.28 * t * t, Math.sin(a) * lean * (0.4 + 2 * t * t)],
          t => 0.07 * (1 - t) + 0.012,
          {
            steps: 6,
            sides: 6,
          },
        ),
        i % 2 ? INK.STRAW : INK.BARK,
      );
    }
  });
  part(body, 'eyes', 0, 0.44, 0.9, add => eyes(add, { r: 0.245, apart: 0.29, rim: INK.BARKDARK }));
  part(body, 'mouth', 0, 0.02, 1.06, add => {
    add(ball(0.17, 0.15, 0.09), INK.BARKDARK);
    add(ball(0.1, 0.06, 0.06), INK.PINK, 0, -0.05, 0.05);
  });
  part(body, 'crackA', 0, 0, 0, add => {
    crack(add, dice, 1.17, 0.5, 0.62, 1, 0.24);
    crack(add, dice, 1.17, -2.6, 0.55, 1, 0.24);
  });
  part(body, 'crackB', 0, 0, 0, add => {
    crack(add, dice, 1.17, -0.5, 0.7, -1, 0.25);
    crack(add, dice, 1.17, 2.7, 0.6, -1, 0.25);
  });
  for (const side of [-1, 1])
    part(scene, side < 0 ? 'heel' : 'toe', side * 0.44, 0.14, 0.34, add => {
      add(ball(0.27, 0.15, 0.38), INK.STRAW);
      for (let i = -1; i < 2; i++) add(ball(0.08, 0.07, 0.09), INK.PEACH, i * 0.14, 0.02, 0.32);
    });
  return scene;
}

/** Half of one, open side up: brown bowl, white meat, and somebody looking over the edge. */
export function huskModel() {
  const scene = new T.Group(),
    dice = seededRandom(22);
  const bowl = part(scene, 'bowl', 0, 0.86, 0, add => {
    const under = new T.SphereGeometry(0.86, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    add(under, INK.BARK);
    coat(add, dice, 420, [0.86, 0.86, 0.86], 0.15, 0.03, FUR, out => out.y > -0.04);
    add(new T.TorusGeometry(0.76, 0.115, 10, 34).rotateX(Math.PI / 2), INK.MILK, 0, 0, 0);
    add(new T.TorusGeometry(0.865, 0.045, 8, 34).rotateX(Math.PI / 2), INK.BARKDARK, 0, 0.0, 0);
    // The milk, standing.
    add(new T.CylinderGeometry(0.7, 0.7, 0.05, 30), INK.AQUAPALE, 0, -0.08, 0);
    add(ball(0.08, 0.08, 0.08), INK.BARKDARK, 0, -0.87, 0); // the point it spins on
  });
  part(bowl, 'eyes', 0, 0.16, 0.42, add => eyes(add, { r: 0.235, apart: 0.25, rim: INK.STRAW }));
  part(bowl, 'splash', 0, -0.04, 0, add => {
    add(new T.TorusGeometry(0.4, 0.035, 6, 26).rotateX(Math.PI / 2), INK.MILK);
  });
  return scene;
}

/** A drop of ink, tail and all. */
export function inkShape() {
  const drop = new T.SphereGeometry(0.34, 18, 12);
  const { position } = drop.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    if (x < 0) position.setXYZ(i, x * 1.9, position.getY(i) * (1 + x * 1.6), position.getZ(i) * (1 + x * 1.6));
  }
  drop.computeVertexNormals();
  return drop;
}

/** One lying about, or in the sling: brown outside, white meat inside, and a drop of milk left in the bottom. */
export function bowlShape() {
  return stained([
    [
      turned(
        [
          [0.001, -0.5],
          [0.25, -0.46],
          [0.44, -0.27],
          [0.53, 0],
          [0.55, 0.06],
          [0.49, 0.075],
        ],
        22,
      ),
      col('#7a4a26'),
    ],
    [
      turned(
        [
          [0.49, 0.075],
          [0.46, 0.05],
          [0.41, 0.01],
          [0.36, -0.1],
          [0.2, -0.17],
          [0.001, -0.19],
        ],
        22,
      ),
      col('#fff6e6'),
    ],
    [new T.CylinderGeometry(0.3, 0.3, 0.02, 18).translate(0, -0.1, 0), col('#a9f2e4')],
  ]);
}
