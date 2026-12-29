/** The Cuckoo: a wooden house with a clock for a face, two doors over it, snow on the roof, and two iron pine cones to walk on. And its bird. */
import * as T from 'three';
import { paintBox } from '../../build/paint.js';
import { ball, block, eyes, pipe, ring, tin } from '../../build/shapes.js';

const PAINT = [
  [0x7a4224, 105], // the house
  [0x59301c, 120], // carving
  [0x9a5a2e, 110], // where the carving stands proud
  [0xf3f8fd, 235, 0, 0x1a283c], // snow
  [0xf5ead0, 70, 0, 0x2a2416], // the dial
  [0xf0be55, 55, 215], // brass
  [0x2a1a14, 150], // indoors
  [0x23221f, 90, 190], // cast iron
  [0x1f5a48, 170], // leaves
  [0xc22d34, 110], // berries, doors
  [0xfff8e8, 45, 0, 0x201c14],
  [0x120f18, 40],
  [0x2f5d8c, 130], // painted flowers
  [0xffcf74, 90, 0, 0xffa630], // a lamp indoors
];
const [WOOD, CARVED, PROUD, SNOW, DIAL, BRASS, DARK, IRON, LEAF, RED, IVORY, INK, BLUE, LAMP] = PAINT.map((_, i) => i);
const part = paintBox(PAINT);
export const FACE = [0, 1.92, 1.02]; // the middle of the dial
export const PEAK = 4.35; // how high it stands

/** A leaf, along +x, with a vein down it. */
function leaf(add, x, y, z, a, k, colour = LEAF) {
  add(ball(0.34 * k, 0.15 * k, 0.07 * k).rotateZ(a), colour, x + Math.cos(a) * 0.3 * k, y + Math.sin(a) * 0.3 * k, z);
  add(ball(0.3 * k, 0.03 * k, 0.09 * k).rotateZ(a), PROUD, x + Math.cos(a) * 0.3 * k, y + Math.sin(a) * 0.3 * k, z);
}
/** One of its weights: a pine cone, hanging by nothing, its top at nothing. */
export function cone(add, colour = IRON) {
  add(ball(0.36, 0.6, 0.36), colour, 0, -0.55);
  for (let r = 0; r < 6; r++) {
    const y = -0.14 - r * 0.17,
      w = 0.38 * Math.sin(((r + 1.2) / 7.2) * Math.PI) + 0.05;
    for (let i = 0; i < 8; i++) {
      const a = ((i + (r % 2) / 2) / 8) * Math.PI * 2;
      add(
        ball(0.12, 0.13, 0.075)
          .rotateX(0.5)
          .rotateY(Math.PI / 2 - a),
        colour,
        Math.cos(a) * w,
        y,
        Math.sin(a) * w,
      );
    }
  }
  add(ring(0.09, 0.03, 12).rotateX(Math.PI / 2), BRASS, 0, 0.05);
}
/** One hand of the clock, along +y from its boss. */
export function clockHand(long) {
  const k = long ? 1 : 0.72,
    s = new T.Shape();
  s.moveTo(-0.05, -0.16 * k);
  s.lineTo(0.05, -0.16 * k);
  s.lineTo(0.045, 0.34 * k);
  s.quadraticCurveTo(0.2 * k + 0.02, 0.5 * k, 0.045, 0.64 * k);
  s.lineTo(0.11, 0.68 * k);
  s.lineTo(0, 0.96 * k);
  s.lineTo(-0.11, 0.68 * k);
  s.lineTo(-0.045, 0.64 * k);
  s.quadraticCurveTo(-0.2 * k - 0.02, 0.5 * k, -0.045, 0.34 * k);
  s.closePath();
  const g = new T.ExtrudeGeometry(s, {
    depth: 0.05,
    bevelSize: 0.018,
    bevelThickness: 0.02,
    bevelSegments: 1,
    curveSegments: 6,
  });
  g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  return g;
}

export function cuckooClock() {
  const scene = new T.Group(),
    house = part(scene, 'house', 0, 0, 0, add => {
      add(block(2.3, 2.1, 1.5, 0.1), WOOD, 0, 1.95, 0);
      // its gable
      const g = new T.CylinderGeometry(1.42, 1.42, 1.46, 3, 1).rotateX(Math.PI / 2).scale(0.96, 0.92, 1);
      g.rotateZ(Math.PI);
      add(new T.BoxGeometry(1.15, 0.9, 1.44), WOOD, 0, 3.25, 0);
      for (const side of [-1, 1])
        add(new T.BoxGeometry(0.95, 1.0, 1.44).rotateZ(side * -0.78), WOOD, side * 0.42, 3.0, 0);
      // The back of the room that the bird lives in.
      add(block(0.86, 0.94, 0.12, 0.05), DARK, 0, 3.24, 0.69);
      // boards
      for (let i = -2; i <= 2; i++)
        if (Math.abs(i) > 1) add(new T.BoxGeometry(0.03, 1.9, 0.03), CARVED, i * 0.52, 1.95, 0.76);
      add(block(2.62, 0.2, 1.72, 0.07), CARVED, 0, 0.92, 0);
      add(block(2.4, 0.14, 1.6, 0.05), PROUD, 0, 1.08, 0);
      // The dial, and round it a wreath.
      add(pipe(0.93, 0.14, 0.93, 40), CARVED, FACE[0], FACE[1], 0.78);
      add(pipe(0.82, 0.12, 0.82, 40), DIAL, FACE[0], FACE[1], 0.85);
      add(new T.TorusGeometry(0.84, 0.05, 8, 44), BRASS, FACE[0], FACE[1], 0.9);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2,
          big = i % 3 === 0;
        add(
          block(big ? 0.075 : 0.045, big ? 0.17 : 0.11, 0.04, 0.01).rotateZ(-a),
          INK,
          Math.sin(a) * 0.69,
          FACE[1] + Math.cos(a) * 0.69,
          0.915,
        );
      }
      for (const side of [-1, 1]) {
        leaf(add, side * 0.86, 1.3, 0.86, side > 0 ? -0.35 : Math.PI + 0.35, 1.15);
        leaf(add, side * 0.98, 1.55, 0.84, side > 0 ? 0.35 : Math.PI - 0.35, 0.95);
        leaf(add, side * 0.3, 0.98, 0.94, side > 0 ? 0.1 : Math.PI - 0.1, 1.15);
        leaf(add, side * 0.95, 2.62, 0.84, side > 0 ? 0.5 : Math.PI - 0.5, 0.95);
        for (const [x, y] of [
          [0.9, 1.36],
          [1.0, 1.5],
          [0.1, 1.0],
        ])
          add(ball(0.085), RED, side * x, y, 0.95);
        add(ball(0.13, 0.13, 0.05), BLUE, side * 0.86, 2.62, 0.84);
        add(ball(0.05), BRASS, side * 0.86, 2.62, 0.9);
      }
    });
  // The roof, with a winter on it.
  part(house, 'roof', 0, 3.02, 0, add => {
    for (const side of [-1, 1]) {
      const a = side * -0.76;
      add(block(2.06, 0.14, 1.4, 0.05).rotateZ(a), CARVED, side * 0.72, 0.5, -0.24);
      add(block(2.02, 0.26, 1.44, 0.12).rotateZ(a), SNOW, side * 0.76, 0.68, -0.24);
      for (let i = 0; i < 5; i++) {
        const t = i / 4;
        // what has slid to the edge, and is thinking about it
        add(ball(0.2, 0.17 + 0.05 * (i % 2), 0.24), SNOW, side * 1.47, -0.05, -0.85 + t * 1.2);
        add(ball(0.2, 0.13, 0.12).rotateZ(a), SNOW, side * (0.3 + 0.27 * i), 1.05 - 0.255 * i, 0.5);
        leaf(add, side * (0.22 + t * 1.0), 0.98 - t * 0.95, 0.54, side > 0 ? -1.4 : Math.PI + 1.4, 0.55, PROUD);
      }
    }
    add(ball(0.32, 0.22, 0.76), SNOW, 0, 1.24, -0.24);
    leaf(add, 0, 1.2, 0.56, 0.6, 0.9);
    leaf(add, 0, 1.2, 0.56, Math.PI - 0.6, 0.9);
    add(ball(0.13), RED, 0, 1.2, 0.62);
  });
  for (const side of [1, -1])
    // Hung at their outer edge.
    part(house, side > 0 ? 'doorL' : 'doorR', side * 0.44, 3.24, 0.8, add => {
      add(block(0.43, 0.88, 0.08, 0.04), RED, side * -0.215, 0, 0);
      add(block(0.27, 0.6, 0.05, 0.03), PROUD, side * -0.215, 0, 0.04);
      add(ball(0.05), BRASS, side * -0.37, 0, 0.08);
    });
  part(house, 'lamp', 0, 3.24, 0.77, add => add(ball(0.33, 0.38, 0.02), LAMP));
  // Everything that is in it, on the end of itself.
  part(house, 'springs', 0, 3.1, 0.75, add => {
    for (const [x, y, r, turns, long] of [
      [0, 0, 0.17, 6, 1.5],
      [-0.2, 0.15, 0.12, 5, 1.0],
      [0.22, 0.1, 0.12, 5, 1.15],
    ]) {
      const points = [];
      for (let i = 0; i <= turns * 10; i++) {
        const t = i / (turns * 10),
          a = t * turns * Math.PI * 2;
        points.push(new T.Vector3(x + x * t * 2.4 + Math.cos(a) * r, y + Math.sin(a) * r - t * t * 0.7, t * long));
      }
      add(new T.TubeGeometry(new T.CatmullRomCurve3(points), turns * 14, 0.032, 5), BRASS);
      add(ball(0.12), x < 0 ? RED : BRASS, x + x * 2.4, y - 0.7, long);
    }
  });
  const face = part(house, 'eyes', 0, FACE[1] + 0.2, 0.95, add => eyes(add, IVORY, INK, 0.255, 0.31));
  part(face, 'brows', 0, 0.28, 0.1, add => {
    for (const side of [-1, 1]) add(ball(0.27, 0.08, 0.1).rotateZ(side * 0.14), CARVED, side * 0.33);
  });
  part(house, 'mouth', 0, FACE[1] - 0.44, 0.93, add => add(ball(0.19, 0.07, 0.05), DARK));
  // Its hands are a moustache, as a rule.
  for (const long of [true, false])
    part(house, long ? 'long' : 'short', 0, FACE[1] - 0.1, long ? 1.13 : 1.07, add => add(clockHand(long), BRASS));
  part(house, 'boss', 0, FACE[1] - 0.1, 1.17, add => add(ball(0.12, 0.12, 0.08), BRASS));
  // At nothing, as they stand: the chains they hang by are drawn by whoever moves them.
  for (const side of [1, -1]) part(scene, side > 0 ? 'coneL' : 'coneR', side * 0.62, 1.14, 0.1, add => cone(add));
  part(house, 'bob', 0, 1.0, 0.3, add => {
    add(tin(0.03, 0.6, 0.03, 8), BRASS, 0, -0.3);
    add(ball(0.2, 0.2, 0.05), BRASS, 0, -0.62);
  });
  return scene;
}

// ── the bird ────────────────────────────────────────────────
const FEATHERS = [
  [0x2e6f9e, 130], // its back
  [0x1f4d78, 140], // wing tips, tail
  [0xf7efdd, 120], // its front
  [0x3a2c28, 130], // the bars on it
  [0xf4a62a, 90], // beak, feet
  [0xc93a34, 110], // the inside of its mouth, and its cheeks
  [0xfff8e8, 45, 0, 0x201c14],
  [0x120f18, 40],
  [0xf0be55, 55, 215],
];
const [BACK, TIP, FRONT, BAR, BEAK, CHEEK, WHITE, PUPIL, GILT] = FEATHERS.map((_, i) => i);
const feather = paintBox(FEATHERS);

export function woodenBird() {
  const scene = new T.Group(),
    body = feather(scene, 'body', 0, 0.62, 0, add => {
      add(ball(0.5, 0.52, 0.62), BACK, 0, 0, 0);
      add(ball(0.42, 0.45, 0.42), FRONT, 0, -0.06, 0.25);
      for (let i = 0; i < 4; i++) {
        const y = -0.36 + i * 0.15,
          w = 0.36 * Math.sqrt(1 - ((y + 0.06) / 0.46) ** 2);
        add(
          new T.TorusGeometry(w, 0.026, 5, 16, Math.PI * 0.8).rotateZ(Math.PI * 0.1).rotateX(Math.PI / 2),
          BAR,
          0,
          y,
          0.27,
        );
      }
    });
  const head = feather(body, 'head', 0, 0.42, 0.2, add => {
    add(ball(0.42, 0.4, 0.42), BACK, 0, 0.18, 0);
    add(ball(0.3, 0.24, 0.22), FRONT, 0, 0.07, 0.23);
    for (const side of [-1, 1]) add(ball(0.09, 0.075, 0.05), CHEEK, side * 0.29, 0.06, 0.29);
    // A lick of painted feathers.
    for (let i = 0; i < 3; i++)
      add(
        ball(0.05, 0.2, 0.09).rotateX(-0.6 - i * 0.35),
        i === 1 ? CHEEK : TIP,
        (i - 1) * 0.07,
        0.6 - i * 0.03,
        -0.06 - i * 0.07,
      );
  });
  feather(head, 'eyes', 0, 0.27, 0.32, add => eyes(add, WHITE, PUPIL, 0.165, 0.18));
  feather(head, 'beak', 0, 0.12, 0.42, add =>
    add(new T.ConeGeometry(0.115, 0.36, 10).scale(1, 1, 0.62).rotateX(Math.PI / 2), BEAK, 0, 0.025, 0.14),
  );
  feather(head, 'under', 0, 0.09, 0.4, add => {
    add(new T.ConeGeometry(0.095, 0.28, 10).scale(1, 1, 0.5).rotateX(Math.PI / 2), BEAK, 0, -0.03, 0.11);
    add(ball(0.07, 0.025, 0.1), CHEEK, 0, 0.0, 0.08);
  });
  for (const side of [1, -1])
    feather(body, side > 0 ? 'wingL' : 'wingR', side * 0.44, 0.12, -0.04, add => {
      add(ball(0.4, 0.07, 0.3), BACK, side * 0.32, 0, 0);
      for (let i = 0; i < 4; i++)
        add(
          ball(0.3, 0.045, 0.09).rotateY(side * (0.15 + i * 0.24)),
          TIP,
          side * (0.6 - i * 0.05),
          -0.01,
          -0.05 - i * 0.13,
        );
      add(ball(0.05), GILT, 0, 0.04, 0);
    });
  feather(body, 'tail', 0, 0.02, -0.5, add => {
    for (let i = -1; i <= 1; i++) add(ball(0.1, 0.045, 0.42).rotateY(i * 0.26), i ? TIP : BACK, i * 0.11, 0, -0.32);
  });
  feather(scene, 'feet', 0, 0.12, 0.05, add => {
    for (const side of [-1, 1]) {
      add(tin(0.035, 0.24, 0.035, 6), BEAK, side * 0.17, 0.03, 0);
      for (let i = -1; i <= 1; i++)
        add(ball(0.035, 0.03, 0.12).rotateY(i * 0.5), BEAK, side * 0.17 + i * 0.06, -0.09, 0.08);
    }
  });
  return scene;
}
