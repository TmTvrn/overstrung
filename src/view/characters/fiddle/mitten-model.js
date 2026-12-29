/** The Mitten: knitted by a grandmother, in rows, with a snowflake on the back of it. It walks on its cuff. */
import * as T from 'three';
import { paintBox } from '../../build/paint.js';
import { ball, eyes } from '../../build/shapes.js';

const PAINT = [
  [0xc22b33, 245], // red wool
  [0xd8474a, 240], // where a stitch catches the light
  [0xf6eee0, 245], // white wool
  [0xfff6e2, 50],
  [0x15101a, 40],
  [0x8c1c28, 250], // between the rows
  [0xe9d8c4, 245],
];
const [RED, LIGHT, WHITE, IVORY, INK, DEEP, CREAM] = PAINT.map((_, i) => i);
const part = paintBox(PAINT);
/** The other pair in the box. */
export const GREEN = { [RED]: 0x1f6a55, [LIGHT]: 0x35866c, [DEEP]: 0x144a3e };

/** Stocking stitch: little slanting beads in pairs, row over row, on a surface at(u 0..1 round, v 0..1 up) -> [x, y, z, nx, ny, nz]. */
function knit(add, at, rows, round, size, colour) {
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < round; i++) {
      const [x, y, z, a] = at(i / round, (r + 0.5) / rows);
      for (const lean of [-1, 1]) {
        const g = new T.SphereGeometry(1, 5, 4).scale(size * 0.5, size * 0.95, size * 0.42).rotateZ(lean * 0.5);
        g.translate(lean * size * 0.42, 0, 0).rotateY(Math.PI / 2 - a);
        add(g, colour(i, r), x, y, z);
      }
    }
}
/** The hand of it, seen from the side it claps with: broad, flat, and rounded at the top. */
const hand = (u, v) => {
  const a = u * Math.PI * 2,
    y = v * 1.95,
    round = Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.52) / 0.48) ** 2.2)),
    w = (0.56 + 0.16 * Math.min(1, v * 2.4)) * round,
    d = (0.36 + 0.06 * Math.min(1, v * 3)) * Math.max(round, 0.12);
  return [Math.cos(a) * w, y, Math.sin(a) * d, Math.atan2(Math.sin(a) * w, Math.cos(a) * d)];
};
const STAR = ['...x...', '.x.x.x.', '..xxx..', 'xxx.xxx', '..xxx..', '.x.x.x.', '...x...'];

export function mittenPair() {
  const scene = new T.Group();
  part(scene, 'cuff', 0, 0.1, 0, add => {
    add(new T.CylinderGeometry(0.56, 0.62, 0.5, 24).scale(1, 1, 0.72), DEEP, 0, 0.25);
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      add(ball(0.08, 0.3, 0.08), i % 2 ? WHITE : CREAM, Math.cos(a) * 0.62, 0.26, Math.sin(a) * 0.44);
    }
    add(new T.TorusGeometry(0.62, 0.09, 8, 28).rotateX(Math.PI / 2).scale(1, 1, 0.72), WHITE, 0, 0.02);
  });
  const palm = part(scene, 'hand', 0, 0.6, 0, add => {
    const under = new T.SphereGeometry(1, 20, 14).scale(0.66, 0.98, 0.35);
    add(under, DEEP, 0, 0.92, 0);
    add(new T.CylinderGeometry(0.66, 0.54, 0.6, 20).scale(1, 1, 0.58), DEEP, 0, 0.28);
    const round = 30,
      rows = 18;
    knit(add, hand, rows, round, 0.088, (i, r) => {
      if (r === 1 || r === 3) return WHITE;
      if (r === 2) return i % 2 ? WHITE : RED;
      // The flake is on its back, which is u = .75.
      const col = Math.round((i / round - 0.75) * round) + 3,
        row = r - 5;
      if (STAR[row]?.[col] === 'x') return WHITE;
      return (i * 7 + r * 3) % 5 ? RED : LIGHT;
    });
    add(ball(0.2, 0.09, 0.14), RED, 0, 1.9, 0);
  });
  for (const side of [1, -1])
    part(palm, side > 0 ? 'thumbL' : 'thumbR', side * 0.6, 0.42, 0.04, add => {
      add(ball(0.25, 0.46, 0.25).rotateZ(side * -0.55), DEEP, side * 0.22, 0.28);
      for (let r = 0; r < 6; r++)
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2,
            v = r / 5,
            w = 0.26 * Math.sqrt(1 - (v * 0.88) ** 2.6),
            y = v * 0.78 - 0.05,
            g = ball(0.05, 0.075, 0.05).translate(Math.cos(a) * w, y, Math.sin(a) * w);
          add(g.rotateZ(side * -0.55), (i + r) % 4 ? RED : LIGHT, side * 0.04, 0, 0);
        }
    });
  const face = part(palm, 'eyes', 0, 1.12, 0.38, add => eyes(add, IVORY, INK, 0.21, 0.23));
  part(face, 'brows', 0, 0.22, 0.05, add => {
    for (const side of [-1, 1]) add(ball(0.18, 0.055, 0.07).rotateZ(side * 0.12), WHITE, side * 0.21);
  });
  part(palm, 'mouth', 0, 0.78, 0.42, add => add(ball(0.11, 0.05, 0.05), INK));
  return scene;
}
