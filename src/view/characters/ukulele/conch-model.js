/** Old Conch. A crab with eyebrows, a moustache and opinions, in the finest shell on the beach, with plumeria on it that somebody left there
    and nobody has dared to take. Under all that is a rather small red crab; and there is one more shell, for later, that doesn't fit. */
import * as T from 'three';
import { INK, part, plumeria, whorl } from './beach-kit.js';
import { claw, shellInto, stalks } from './hermit-model.js';
import { ball, horn } from '../../build/shapes.js';

export const RADIUS = 1.9;
export const NAKED = 1.2; // how big the rules think the crab is by itself
export const LEGS = 6;

/** It looks along +z and stands on 0. */
export function conchModel() {
  const scene = new T.Group();
  const lying = new T.Matrix4().makeRotationX(-1.02);
  const shell = part(scene, 'shell', 0, 1.35, -0.25, add => {
    whorl(add, {
      wide: 0.72,
      tall: 2.35,
      turns: 3.6,
      fat: 1.16,
      colours: [INK.SHELL, INK.SHELL, INK.STRIPE, INK.SHELL, INK.STRIPEDARK],
      bands: 34,
      start: 0.1,
      tilt: lying,
    });
    // Knobs up the shoulder of every turn, smaller as they go.
    for (let i = 0; i < 20; i++) {
      const t = 0.02 + i * 0.034,
        a = 0.1 + t * 3.6 * Math.PI * 2,
        k = (1 - t) ** 1.45,
        fat = 1.16 * (1 - t) ** 1.3,
        out = 0.72 * k + fat * 0.84,
        v = new T.Vector3(Math.sin(a) * out, 2.35 * (1 - (1 - t) ** 1.2) + fat * 0.5, Math.cos(a) * out).applyMatrix4(
          lying,
        );
      if (v.y < -0.4) continue;
      add(ball(0.24 * k + 0.05), INK.STRIPE, v.x, v.y, v.z);
    }
    // The great pink lip, flared to one side, as they have.
    add(new T.TorusGeometry(0.9, 0.24, 12, 40).scale(1.12, 0.94, 1), INK.PINK, 0.12, -0.16, 1.02);
    add(
      horn(
        t => [0.75 + 0.62 * Math.sin(t * Math.PI), -0.85 + 1.75 * t, 0.98 - 0.25 * Math.sin(t * Math.PI)],
        t => 0.16 + 0.22 * Math.sin(t * Math.PI),
        { steps: 14, sides: 12, flat: 0.7 },
      ),
      INK.PINK,
    );
    add(ball(0.86, 0.72, 0.18), INK.THROAT, 0.12, -0.16, 0.92);
  });
  part(shell, 'crown', 0, 0, 0, add => {
    for (const [x, y, z, r, lean, turn] of [
      [-0.55, 0.86, 0.62, 0.52, 0.5, -0.5],
      [0.12, 1.12, 0.5, 0.6, 0.35, 0.1],
      [0.78, 0.86, 0.5, 0.5, 0.5, 0.6],
    ])
      plumeria(add, x, y, z, r, lean, turn);
    for (const [x, z, a] of [
      [-0.95, 0.4, 2.3],
      [0.5, 0.05, 0.5],
      [1.12, 0.25, 0.9],
    ])
      add(ball(0.17, 0.05, 0.42).rotateY(a), INK.LEAFDARK, x, 0.86, z);
  });
  part(shell, 'crackA', 0, 0, 0, add => cracks(add, 0.4, 5));
  part(shell, 'crackB', 0, 0, 0, add => cracks(add, -0.9, 9));

  const crab = part(scene, 'crab', 0, 0.72, 0.72, add => {
    add(ball(0.72, 0.5, 0.62), INK.CORAL);
    add(ball(0.56, 0.3, 0.32), INK.PEACH, 0, -0.12, 0.38);
    add(
      horn(
        t => [0.2 * Math.sin(t * 5), 0.03 + 0.28 * t, -0.4 - 0.62 * t],
        t => 0.42 * (1 - t) + 0.12,
        { steps: 9, sides: 12 },
      ),
      INK.PEACH,
    );
    for (const side of [-1, 1]) add(ball(0.14, 0.09, 0.08), INK.PINK, side * 0.46, 0.06, 0.5);
  });
  part(crab, 'eyes', 0, 0.3, 0.3, add => stalks(add, 1.75, INK.CORAL, 0.3));
  // White, thick, and never still.
  for (const side of [-1, 1])
    part(crab, side < 0 ? 'browL' : 'browR', side * 0.4, 1.36, 0.5, add => {
      for (let i = 0; i < 5; i++)
        add(
          ball(0.17 - 0.014 * i, 0.12, 0.14),
          INK.GREY,
          side * (i * 0.13 - 0.22),
          0.03 * Math.sin(i * 1.4),
          0.02 * (i % 2),
        );
    });
  part(crab, 'tache', 0, 0.12, 0.72, add => {
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++)
        add(
          horn(
            t => [side * (0.04 + (0.6 + 0.08 * i) * t), 0.05 - 0.07 * i - 0.24 * t * t + 0.16 * t ** 4, 0.06 - 0.1 * t],
            t => 0.14 * Math.sin(0.35 + t * 2.6) + 0.015,
            { steps: 9, sides: 8 },
          ),
          INK.GREY,
        );
  });
  part(crab, 'mouth', 0, -0.14, 0.62, add => {
    add(ball(0.2, 0.15, 0.08), INK.THROAT);
    add(ball(0.11, 0.06, 0.05), INK.PINK, 0, -0.06, 0.05);
  });
  part(crab, 'clawL', -0.82, -0.06, 0.36, add => claw(add, 2, INK.CORAL, INK.CORALDARK));
  part(crab, 'clawR', 0.8, -0.1, 0.36, add => claw(add, 1.45, INK.CORAL, INK.CORALDARK));
  for (let i = 0; i < LEGS; i++) {
    const side = i % 2 ? 1 : -1;
    part(crab, `leg${i}`, side * 0.58, -0.1, 0.2 - (i >> 1) * 0.32, add => {
      add(
        horn(
          t => [side * 0.95 * t, 0.42 * Math.sin(t * 2.6) - 0.62 * t * t, -0.09 * i * t],
          t => 0.14 * (1 - t) + 0.05,
          { steps: 9, sides: 8 },
        ),
        INK.CORALDARK,
      );
    });
  }
  // Too small by a long way. It wears it anyway.
  part(crab, 'hat', 0, 0.62, -0.12, add => {
    const pieces = [];
    shellInto((g, c) => pieces.push([g, c]), 0.95);
    for (const [g, c] of pieces) add(g.rotateX(0.85), c, 0, 0.1, 0);
  });
  part(crab, 'flower', -0.5, 0.5, 0.12, add => plumeria(add, 0, 0, 0, 0.4, 0.5, -0.5));
  return scene;
}

function cracks(add, a0, seed) {
  const points = [];
  for (let i = 0; i < 8; i++) {
    const a = a0 + (i % 2 ? 0.16 : -0.1) + Math.sin(i * seed) * 0.08,
      up = 1.02 - i * 0.02;
    points.push(new T.Vector3(Math.sin(a) * 1.3, up * 1.28 - 0.16 * Math.abs(a), 0.55 - i * 0.2));
  }
  const line = new T.CatmullRomCurve3(points, false, 'catmullrom', 0.05);
  add(new T.TubeGeometry(line, 30, 0.055, 6), INK.THROAT);
}
