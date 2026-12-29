/** The Lion: a dancing head of red lacquer with a jaw on a hinge and gold teeth to clap together, a white mane, and a long green cloth with vines on it.
    The cloth is seven humps, each its own part, that go wherever the rules have dragged them. Nobody is under there. */
import * as T from 'three';
import { seededRandom } from '../../../shared/random.js';
import { paintBox } from '../../build/paint.js';
import { ball, bar, cord, hoop, sheet } from '../../build/shapes.js';
import { coat } from '../../build/fur.js';

export const RADIUS = 1.75; // as modelled
export const HUMPS = 7;

const PAINT = [
  [0xd92318, 60], // lacquer
  [0x8e1212, 110], // ...in the hollows
  [0xf7bd3e, 70, 150], // gold leaf
  [0xfffaf0, 45], // eyes
  [0x140d10, 45],
  [0xfff6e6, 225], // mane
  [0xdccdb6, 235],
  [0xb9a78e, 240],
  [0x17805a, 215], // cloth
  [0x0f6247, 225],
  [0xf7efd6, 215], // vines on it
  [0x3a0c12, 220], // down its throat
  [0xf26d7d, 110], // tongue
];
const [RED, DEEP, GOLD, IVORY, BLACK, MANE, MANE2, MANE3, GREEN, PINE, VINE, THROAT, TONGUE] = PAINT.map((_, i) => i);
const FUR = [MANE3, MANE2, MANE];
const part = paintBox(PAINT);

/** A tuft of the mane. */
function tuft(add, dice, size, at, many = 90, long = 0.3) {
  add(new T.SphereGeometry(1, 12, 8).scale(...size), MANE2, ...at); // nobody sees it, only between the hairs
  coat((g, c) => add(g, c, ...at), dice, Math.round(many * 0.72), size, long * 0.85, 0.074, FUR);
}
/** One hump of cloth, hung over nothing, its hem brushing the floor in folds. */
function hump(add, i, dice) {
  const k = 1 - i * 0.055,
    wide = 1.18 * k,
    high = 1.32 * k,
    skin = (a, z, off = 0) => {
      // a: 0..1 from hem to hem over the top; z: -1..1 along
      const t = a * Math.PI,
        low = Math.sin(t) ** 0.62,
        fold = (1 - low) * 0.09 * Math.sin(z * 9 + a * 5),
        belly = 1 - 0.13 * z * z;
      return [
        Math.cos(t) * (wide * belly + fold + off) * (1 + 0.1 * (1 - low)),
        0.04 + low * (high * belly + off),
        z * 0.72,
      ];
    };
  add(
    sheet((u, v) => skin(1 - u, v * 2 - 1), 26, 8, true),
    i % 2 ? PINE : GREEN,
  );
  // Its vines: a curl on either flank and one over the back.
  for (const [a, z, r, way] of [
    [0.24, 0.05, 0.27, 1],
    [0.76, -0.05, 0.27, -1],
    [0.5, 0.1, 0.24, 1],
  ]) {
    const curl = Array.from({ length: 15 }, (_, n) => {
      const t = n / 14,
        turn = way * t * Math.PI * 3.1 + z,
        far = r * (1.02 - 0.86 * t);
      return skin(a + (Math.cos(turn) * far) / (wide * 2.4), z + (Math.sin(turn) * far) / 0.72, 0.03);
    });
    add(cord(curl, 0.038, 4, 28), VINE);
    add(ball(0.075), VINE, ...skin(a + (0.13 * way) / wide, z - 0.42, 0.03));
  }
  if (i < HUMPS - 1) return;
  tuft(add, dice, [0.34, 0.3, 0.42], [0, 0.95, -0.72], 110, 0.36);
}

/** It looks along +z and stands on 0. */
export function lionHead() {
  const scene = new T.Group(),
    dice = seededRandom(23);
  const head = part(scene, 'head', 0, 1.15, -0.5, add => {
    add(bar(1.32, 0.78, 1.08, 0.55), RED, 0, 0.72, 0.35);
    add(bar(1.12, 0.42, 0.62, 0.55), RED, 0, 0.45, 1.28); // the muzzle
    add(ball(1.12, 0.3, 1.32), TONGUE, 0, 0.16, 0.6); // and the roof of its mouth
    // Lips of gold, and teeth to clap.
    add(
      cord(
        [
          [-1.2, 0.16, 0.1],
          [-1.16, 0.2, 1.1],
          [-0.8, 0.22, 1.78],
          [0, 0.24, 1.93],
          [0.8, 0.22, 1.78],
          [1.16, 0.2, 1.1],
          [1.2, 0.16, 0.1],
        ],
        0.085,
      ),
      GOLD,
    );
    for (let i = 0; i < 8; i++) {
      const a = (i / 7 - 0.5) * 2.1;
      add(bar(0.115, 0.13, 0.07, 0.45).rotateY(a), GOLD, Math.sin(a) * 0.98, 0.07, 0.86 + Math.cos(a) * 0.86);
    }
    // A great flared nose.
    add(ball(0.42, 0.27, 0.3), RED, 0, 0.83, 1.66);
    for (const s of [-1, 1]) {
      add(ball(0.22, 0.19, 0.2), RED, s * 0.36, 0.76, 1.68);
      add(ball(0.115, 0.095, 0.06), BLACK, s * 0.36, 0.75, 1.85);
      add(hoop(0.15, 0.03, 18).scale(1, 0.85, 1), GOLD, s * 0.36, 0.755, 1.84);
      // Gold curls on its cheeks.
      add(
        cord(
          Array.from({ length: 12 }, (_, n) => {
            const t = n / 11,
              a = s * t * 5.4 - 0.6,
              r = 0.3 - 0.22 * t;
            return [s * (1.27 - 0.03 * t), 0.55 + Math.sin(a) * r, 0.62 + Math.cos(a) * r];
          }),
          0.05,
          6,
          36,
        ),
        GOLD,
      );
    }
    // Hollows for its eyes to sit in.
    for (const s of [-1, 1]) add(ball(0.47, 0.4, 0.2), DEEP, s * 0.55, 1.18, 1.18);
    // A knob of gold between its ears.
    add(ball(0.24, 0.3, 0.24), GOLD, 0, 1.6, 0.55);
    add(hoop(0.25, 0.06, 20).rotateX(Math.PI / 2), DEEP, 0, 1.42, 0.55);
  });
  part(head, 'mane', 0, 0.9, -0.45, add => {
    for (let i = 0; i < 9; i++) {
      const a = (i / 8 - 0.5) * 3.9;
      tuft(add, dice, [0.46, 0.44, 0.42], [Math.sin(a) * 1.2, Math.cos(a) * 0.74 - 0.05, 0.05], 95, 0.34);
    }
    tuft(add, dice, [0.62, 0.4, 0.5], [0, 0.72, 0.42], 130, 0.36);
  });
  part(head, 'eyes', 0, 1.2, 1.26, add => {
    for (const s of [-1, 1]) {
      add(ball(0.38, 0.36, 0.2), IVORY, s * 0.54, 0, 0);
      add(hoop(0.385, 0.05, 26).scale(1, 0.94, 1), GOLD, s * 0.54, 0, 0.03);
      add(ball(0.17, 0.19, 0.08), BLACK, s * 0.47, -0.01, 0.165);
      add(ball(0.06), IVORY, s * 0.47 - 0.07, 0.09, 0.225);
    }
  });
  part(head, 'lids', 0, 1.2, 1.26, add => {
    for (const s of [-1, 1])
      add(
        new T.SphereGeometry(1, 20, 9, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.42, 0.4, 0.25),
        RED,
        s * 0.54,
        0,
        0.015,
      );
  });
  part(head, 'brows', 0, 1.72, 1.08, add => {
    for (const s of [-1, 1]) {
      const g = [];
      coat((x, c) => g.push([x, c]), dice, 60, [0.42, 0.13, 0.16], 0.13, 0.045, FUR);
      add(ball(0.42, 0.13, 0.16).rotateZ(s * 0.28), MANE2, s * 0.55, 0.03, 0);
      for (const [x, c] of g) add(x.rotateZ(s * 0.28), c, s * 0.55, 0.03, 0);
    }
  });
  for (const s of [-1, 1])
    part(head, s < 0 ? 'left' : 'right', s * 1.12, 1.28, 0.25, add => {
      add(ball(0.17, 0.44, 0.33).rotateZ(-s * 0.75), RED, s * 0.27, 0.24, 0);
      add(ball(0.1, 0.32, 0.23).rotateZ(-s * 0.75), GOLD, s * 0.31, 0.21, 0.13);
    });
  const jaw = part(head, 'jaw', 0, -0.1, -0.2, add => {
    add(bar(1.1, 0.2, 1.12, 0.5), RED, 0, -0.16, 0.85);
    add(bar(0.98, 0.1, 1.02, 0.5), THROAT, 0, 0.0, 0.85);
    for (let i = 0; i < 8; i++) {
      const a = (i / 7 - 0.5) * 2.0;
      add(bar(0.11, 0.12, 0.065, 0.45).rotateY(a), GOLD, Math.sin(a) * 0.92, 0.07, 0.98 + Math.cos(a) * 0.86);
    }
    tuft(add, dice, [0.3, 0.32, 0.24], [0, -0.38, 1.7], 80, 0.3);
  });
  part(jaw, 'tongue', 0, 0.06, 0.5, add => {
    add(ball(0.42, 0.09, 0.82), TONGUE, 0, 0, 0.55);
    add(ball(0.04, 0.03, 0.6), DEEP, 0, 0.075, 0.55);
  });
  for (const s of [-1, 1])
    part(scene, s < 0 ? 'pawL' : 'pawR', s * 0.85, 0.24, 0.55, add => {
      add(ball(0.36, 0.25, 0.46), RED);
      for (const t of [-1, 0, 1]) add(ball(0.1, 0.09, 0.12), GOLD, t * 0.2, -0.04, 0.4);
      add(hoop(0.27, 0.07, 18).rotateX(1.35), MANE, 0, 0.12, -0.12);
    });
  for (let i = 0; i < HUMPS; i++) part(scene, `h${i}`, 0, 0, -1.4 - i * 0.95, add => hump(add, i, dice));
  return scene;
}
