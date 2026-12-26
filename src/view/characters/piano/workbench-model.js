// Turned, stamped and wound parts. One small strip of enamel and metal samples
// for all three rigs, so each still draws in one pass like the baked characters.
import * as T from 'three';
import { join } from '../rig.js';

const colours = [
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
const [WOOD, GOLD, BRASS, BLUE, STEEL, THREAD, LIGHT, RED, IVORY, BLACK] = colours.map((_, i) => i);

function strip(pixel) {
  const texture = new T.DataTexture(new Uint8Array(colours.flatMap(pixel)), colours.length, 1);
  texture.needsUpdate = true;
  return texture;
}
const map = strip(([c]) => [c >> 16, (c >> 8) & 255, c & 255, 255]);
map.colorSpace = T.SRGBColorSpace;
const metal = strip(([, r, m]) => [0, r, m, 255]);
const finish = new T.MeshStandardMaterial({ map, roughnessMap: metal, metalnessMap: metal, metalness: 1 });

const ball = (x, y = x, z = x) => new T.SphereGeometry(1, 16, 10).scale(x, y, z);
const ring = (r, wire) => new T.TorusGeometry(r, wire, 8, 28);
const bar = (r, h) => new T.CylinderGeometry(r, r, h, 20);
const turned = profile =>
  new T.LatheGeometry(
    profile.map(([x, y]) => new T.Vector2(x, y)),
    32,
  );
const horizontal = Math.PI / 2;

// A whole assembly comes loose in one piece when the trap rings.
function assembly(parent, name, x, y, z, build) {
  const pieces = [];
  function add(g, colour, dx = 0, dy = 0, dz = 0) {
    g.translate(dx, dy, dz);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (colour + 0.5) / colours.length, 0.5);
    pieces.push({ mesh: { geometry: g }, bone: 0 });
  }
  build(add);
  const obj = new T.Mesh(join(pieces), finish);
  obj.name = name;
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}

function eyes(parent, y, z, scale) {
  return assembly(parent, 'eyes', 0, y, z, add => {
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
  assembly(scene, 'thread', 0, 0.77, 0, add => {
    add(bar(0.53, 1.11).rotateX(horizontal), THREAD);
    for (let i = -5; i <= 5; i++) add(ring(0.52, 0.065), i % 3 ? THREAD : LIGHT, 0, 0, i * 0.097);
  });
  for (const side of [-1, 1]) {
    assembly(scene, side < 0 ? 'rear' : 'front', 0, 0.77, side * 0.58, add => {
      add(bar(0.74, 0.16).rotateX(horizontal), WOOD);
      add(ring(0.69, 0.075), GOLD, 0, 0, side * 0.045);
      add(ring(0.48, 0.041), BRASS, 0, 0, side * 0.083);
      add(bar(0.24, 0.24).rotateX(horizontal), BRASS);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        add(ball(0.06), GOLD, Math.cos(a) * 0.59, Math.sin(a) * 0.59, side * 0.078);
      }
    });
  }
  assembly(scene, 'pin', 0, 1.15, -0.18, add => {
    add(bar(0.037, 0.67), STEEL, 0, 0.32);
    add(ball(0.146), RED, 0, 0.68);
    add(ball(0.045), IVORY, -0.06, 0.77, 0.08);
  });
  eyes(scene, 1.06, 0.737, 1.12);
  return scene;
}

export function tuningFork() {
  const scene = new T.Group();
  assembly(scene, 'bow', 0, 0.65, -0.28, add => {
    add(new T.TorusGeometry(0.71, 0.148, 10, 24, Math.PI).rotateX(-horizontal), STEEL);
    add(bar(0.11, 0.71).rotateX(horizontal), STEEL, 0, 0, -1);
    add(ball(0.21, 0.21, 0.35), BLUE, 0, 0, -1.28);
    add(ring(0.18, 0.041), GOLD, 0, 0, -1.17);
    add(ball(0.45, 0.38, 0.51), BLUE, 0, 0, -0.36);
  });
  for (const side of [-1, 1]) {
    assembly(scene, side < 0 ? 'left' : 'right', side * 0.71, 0.65, -0.28, add => {
      add(bar(0.15, 1.53).rotateX(horizontal), STEEL, 0, 0, 0.76);
      add(bar(0.194, 0.27).rotateX(horizontal), BLUE, 0, 0, 1.21);
      add(ring(0.163, 0.049), GOLD, 0, 0, 1.33);
      add(ball(0.152), LIGHT, 0, 0, 1.51);
    });
    assembly(scene, side < 0 ? 'heel' : 'toe', side * 0.38, 0.24, -0.37, add => {
      add(ball(0.24, 0.24, 0.49), BLUE);
      add(ball(0.23, 0.17, 0.24), GOLD, 0, -0.03, 0.29);
      add(bar(0.087, 0.46), BRASS, 0, 0.2, -0.28);
    });
  }
  eyes(scene, 0.96, -0.36, 1.18);
  return scene;
}

export function handbell() {
  const scene = new T.Group();
  const skirt = assembly(scene, 'skirt', 0, 1.26, 0, add => {
    add(
      turned([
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
      ]),
      GOLD,
    );
    add(ring(1.32, 0.085).rotateX(horizontal), BRASS, 0, -0.81);
    add(ring(1.14, 0.058).rotateX(horizontal), BLUE, 0, -0.5);
    add(ring(0.84, 0.09).rotateX(horizontal), RED, 0, 0.28);
    add(ring(0.78, 0.04).rotateX(horizontal), GOLD, 0, 0.41);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      add(ball(0.08), BRASS, Math.cos(a) * 1.01, -0.31, Math.sin(a) * 1.01);
    }
  });
  assembly(skirt, 'handle', 0, 0.81, 0, add => {
    add(bar(0.275, 0.29), BLUE);
    add(ring(0.43, 0.112).rotateX(-0.39), GOLD, 0, 0.45, -0.1);
    add(ring(0.26, 0.07).rotateX(horizontal), RED, 0, 0.12);
  });
  assembly(skirt, 'tongue', 0, -0.21, 0.5, add => {
    add(bar(0.087, 0.89).rotateX(-0.86), BLUE, 0, -0.29, 0.34);
    add(ball(0.29), RED, 0, -0.57, 0.68);
    add(ring(0.277, 0.038).rotateX(horizontal), GOLD, 0, -0.57, 0.68);
  });
  eyes(skirt, 0.26, 0.85, 1.63);
  for (const side of [-1, 1]) {
    assembly(scene, side < 0 ? 'heel' : 'toe', side * 0.7, 0.22, 0.45, add => {
      add(ball(0.38, 0.22, 0.55), BLUE);
      add(ball(0.32, 0.185, 0.3), BRASS, 0, 0, 0.29);
    });
  }
  return scene;
}
