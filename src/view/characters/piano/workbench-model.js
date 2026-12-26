/** The Bobbin, the Fork and the Bell: turned, stamped and wound parts, and one paint box between the three. */
import * as T from 'three';
import { paintBox } from '../../build/paint.js';
import { hoop, tin, turned } from '../../build/shapes.js';

const PAINT = [
  [0x341d1a, 175, 60], // walnut
  [0xf7c06a, 90, 210], // gilt
  [0xb3642e, 115, 185], // old brass
  [0x143139, 108, 140], // gunmetal
  [0xd6eff6, 82, 190], // nickel
  [0x219895, 211, 0], // cotton
  [0x65ded4, 182, 0],
  [0xc82f25, 94, 45], // sealing wax
  [0xffefc5, 91, 10], // ivory
  [0x100e17, 72, 35], // jet
];
const [WOOD, GOLD, BRASS, BLUE, STEEL, THREAD, LIGHT, RED, IVORY, BLACK] = PAINT.map((_, i) => i);

const part = paintBox(PAINT);
const ACROSS = Math.PI / 2;
const ball = (x, y = x, z = x) => new T.SphereGeometry(1, 16, 10).scale(x, y, z);
const loop = (r, wire) => hoop(r, wire, 28);

function eyes(parent, y, z, scale) {
  return part(parent, 'eyes', 0, y, z, add => {
    for (const side of [-1, 1]) {
      const x = side * 0.205 * scale;
      add(ball(0.21 * scale), BLUE, x);
      add(ball(0.17 * scale), IVORY, x, 0.048 * scale, 0.046 * scale);
      add(ball(0.108 * scale), BLACK, x * 0.89, 0.121 * scale, 0.117 * scale);
      add(ball(0.033 * scale), IVORY, x * 0.89 - 0.04 * scale, 0.2 * scale, 0.18 * scale);
    }
  });
}

export function spool() {
  const scene = new T.Group();
  part(scene, 'thread', 0, 0.77, 0, add => {
    add(tin(0.53, 1.11).rotateX(ACROSS), THREAD);
    for (let i = -5; i <= 5; i++) add(loop(0.52, 0.065), i % 3 ? THREAD : LIGHT, 0, 0, i * 0.097);
  });
  for (const side of [-1, 1]) {
    part(scene, side < 0 ? 'rear' : 'front', 0, 0.77, side * 0.58, add => {
      add(tin(0.74, 0.16).rotateX(ACROSS), WOOD);
      add(loop(0.69, 0.075), GOLD, 0, 0, side * 0.045);
      add(loop(0.48, 0.041), BRASS, 0, 0, side * 0.083);
      add(tin(0.24, 0.24).rotateX(ACROSS), BRASS);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        add(ball(0.06), GOLD, Math.cos(a) * 0.59, Math.sin(a) * 0.59, side * 0.078);
      }
    });
  }
  part(scene, 'pin', 0, 1.15, -0.18, add => {
    add(tin(0.037, 0.67), STEEL, 0, 0.32);
    add(ball(0.146), RED, 0, 0.68);
    add(ball(0.045), IVORY, -0.06, 0.77, 0.08);
  });
  eyes(scene, 1.06, 0.737, 1.12);
  return scene;
}

export function tuningFork() {
  const scene = new T.Group();
  part(scene, 'bow', 0, 0.65, -0.28, add => {
    add(new T.TorusGeometry(0.71, 0.148, 10, 24, Math.PI).rotateX(-ACROSS), STEEL);
    add(tin(0.11, 0.71).rotateX(ACROSS), STEEL, 0, 0, -1);
    add(ball(0.21, 0.21, 0.35), BLUE, 0, 0, -1.28);
    add(loop(0.18, 0.041), GOLD, 0, 0, -1.17);
    add(ball(0.45, 0.38, 0.51), BLUE, 0, 0, -0.36);
  });
  for (const side of [-1, 1]) {
    part(scene, side < 0 ? 'left' : 'right', side * 0.71, 0.65, -0.28, add => {
      add(tin(0.15, 1.53).rotateX(ACROSS), STEEL, 0, 0, 0.76);
      add(tin(0.194, 0.27).rotateX(ACROSS), BLUE, 0, 0, 1.21);
      add(loop(0.163, 0.049), GOLD, 0, 0, 1.33);
      add(ball(0.152), LIGHT, 0, 0, 1.51);
    });
    part(scene, side < 0 ? 'heel' : 'toe', side * 0.38, 0.24, -0.37, add => {
      add(ball(0.24, 0.24, 0.49), BLUE);
      add(ball(0.23, 0.17, 0.24), GOLD, 0, -0.03, 0.29);
      add(tin(0.087, 0.46), BRASS, 0, 0.2, -0.28);
    });
  }
  eyes(scene, 0.96, -0.36, 1.18);
  return scene;
}

export function handbell() {
  const scene = new T.Group();
  const skirt = part(scene, 'skirt', 0, 1.26, 0, add => {
    add(
      turned(
        [
          [0.04, 0.55],
          [0.43, 0.43],
          [0.71, 0.05],
          [0.95, -0.56],
          [1.27, -0.97],
          [1.39, -0.92],
          [1.4, -0.83],
          [1.15, -0.6],
          [0.97, -0.23],
          [0.85, 0.28],
          [0.72, 0.54],
          [0.49, 0.73],
          [0.24, 0.8],
          [0.04, 0.8],
        ],
        32,
      ),
      GOLD,
    );
    add(loop(1.32, 0.085).rotateX(ACROSS), BRASS, 0, -0.81);
    add(loop(1.14, 0.058).rotateX(ACROSS), BLUE, 0, -0.5);
    add(loop(0.84, 0.09).rotateX(ACROSS), RED, 0, 0.28);
    add(loop(0.78, 0.04).rotateX(ACROSS), GOLD, 0, 0.41);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      add(ball(0.08), BRASS, Math.cos(a) * 1.01, -0.31, Math.sin(a) * 1.01);
    }
  });
  part(skirt, 'handle', 0, 0.81, 0, add => {
    add(tin(0.275, 0.29), BLUE);
    add(loop(0.43, 0.112).rotateX(-0.39), GOLD, 0, 0.45, -0.1);
    add(loop(0.26, 0.07).rotateX(ACROSS), RED, 0, 0.12);
  });
  part(skirt, 'tongue', 0, -0.21, 0.5, add => {
    add(tin(0.087, 0.89).rotateX(-0.86), BLUE, 0, -0.29, 0.34);
    add(ball(0.29), RED, 0, -0.57, 0.68);
    add(loop(0.277, 0.038).rotateX(ACROSS), GOLD, 0, -0.57, 0.68);
  });
  eyes(skirt, 0.26, 0.85, 1.63);
  for (const side of [-1, 1]) {
    part(scene, side < 0 ? 'heel' : 'toe', side * 0.7, 0.22, 0.45, add => {
      add(ball(0.38, 0.22, 0.55), BLUE);
      add(ball(0.32, 0.185, 0.3), BRASS, 0, 0, 0.29);
    });
  }
  return scene;
}
