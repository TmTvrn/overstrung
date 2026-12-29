/** The Puffer: a blow-up fish from somebody's pool party. Four colours of vinyl, seams, a stopper on top, and three patches it hasn't needed yet. */
import * as T from 'three';
import { INK, eyes, part } from './beach-kit.js';
import { ball, horn } from '../../build/shapes.js';

export const RADIUS = 1.3;

/** It looks along +z and stands on 0. */
export function pufferModel() {
  const scene = new T.Group();
  const body = part(scene, 'body', 0, 1.05, 0, add => {
    // Panels, like a beach ball lying on its side, so the stripes run nose to tail.
    const gores = [
        INK.GOLD,
        INK.IVORY,
        INK.CORAL,
        INK.IVORY,
        INK.AQUA,
        INK.IVORY,
        INK.GOLD,
        INK.IVORY,
        INK.CORAL,
        INK.IVORY,
        INK.AQUA,
        INK.IVORY,
      ],
      n = gores.length;
    for (let i = 0; i < n; i++) {
      const g = new T.SphereGeometry(1, 7, 22, (i / n) * Math.PI * 2, (Math.PI * 2) / n).scale(1.2, 1.24, 1.02);
      add(g.rotateX(Math.PI / 2), gores[i]);
    }
    // A pinched seam all round, the way they are welded.
    add(new T.TorusGeometry(1.2, 0.05, 6, 44).scale(1.01, 0.86, 1), INK.SEA, 0, 0, -0.05);
    // Soft points.
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 9; i++) {
        const a = ((i + (row % 2) / 2) / 9) * Math.PI * 2,
          z = 0.35 - row * 0.52,
          w = Math.sqrt(1 - (z / 1.24) ** 2),
          from = [Math.cos(a) * 1.17 * w, Math.sin(a) * 1.0 * w, z];
        if (from[1] < -0.7) continue;
        const g = horn(
          t => [from[0] * (1 + 0.24 * t), from[1] * (1 + 0.24 * t), from[2] - 0.14 * t],
          t => 0.13 * (1 - t) + 0.02,
          { steps: 3, sides: 8 },
        );
        add(g, INK.CORALDARK);
      }
  });
  part(body, 'eyes', 0, 0.55, 0.86, add => eyes(add, { r: 0.35, apart: 0.5, rim: INK.SEA, look: 0.38 }));
  part(body, 'lips', 0, 0.06, 1.2, add => {
    add(new T.TorusGeometry(0.25, 0.115, 10, 24).scale(1.15, 0.85, 1), INK.PINK);
    add(ball(0.2, 0.15, 0.04), INK.THROAT);
  });
  for (const side of [-1, 1])
    part(body, side < 0 ? 'finL' : 'finR', side * 1.08, 0.02, -0.05, add => {
      add(ball(0.46, 0.09, 0.34), INK.AQUA, side * 0.36, 0, -0.08);
      add(
        new T.TorusGeometry(0.34, 0.035, 6, 20).rotateX(Math.PI / 2).scale(1.3, 1, 0.98),
        INK.SEA,
        side * 0.38,
        0,
        -0.08,
      );
    });
  part(body, 'tail', 0, 0.1, -1.2, add => {
    for (const up of [-1, 1])
      add(ball(0.13, 0.42, 0.34).rotateX(up * 0.6), up > 0 ? INK.CORAL : INK.AQUA, 0, up * 0.26, -0.3);
    add(ball(0.18, 0.2, 0.2), INK.GOLD);
  });
  // The stopper, on its little strap.
  part(body, 'valve', 0.34, 0.98, -0.28, add => {
    add(new T.CylinderGeometry(0.13, 0.17, 0.24, 14), INK.IVORY, 0, 0.1);
    add(new T.CylinderGeometry(0.17, 0.17, 0.08, 14), INK.RED, 0, 0.24);
    add(
      horn(
        t => [0.16 + 0.2 * Math.sin(t * Math.PI), 0.24 - 0.24 * t, 0],
        () => 0.03,
        { steps: 6, sides: 6 },
      ),
      INK.IVORY,
    );
  });
  // One for every trap.
  for (const [name, x, y, z, turn, c] of [
    ['patchA', -0.62, 0.72, 0.42, 0.5, INK.SKY],
    ['patchB', 0.2, 1.0, 0.38, -0.3, INK.PINK],
  ])
    part(body, name, x, y, z, add => {
      const out = new T.Vector3(x / 1.4, y, z / 1.5).normalize(),
        q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), out);
      add(new T.BoxGeometry(0.42, 0.05, 0.42).rotateY(turn).applyQuaternion(q), c);
      for (let i = 0; i < 4; i++) {
        const a = turn + (i * Math.PI) / 2;
        add(new T.BoxGeometry(0.05, 0.05, 0.16).translate(0, 0.03, 0.2).rotateY(a).applyQuaternion(q), INK.IVORY);
      }
    });
  return scene;
}
