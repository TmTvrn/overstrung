/** Daruma: papier-mache over lead, as round as an egg, in seven coats of red. Gold round his face, brows like brushstrokes, and where his eyes
    should be, two white rounds waiting for somebody to paint them. */
import * as T from 'three';
import { paintBox } from '../../build/paint.js';
import { ball, cord, hoop, sheet } from '../../build/shapes.js';

export const RADIUS = 1.8; // as modelled

const PAINT = [
  [0xd4281c, 95], // red
  [0x9c1518, 130], // red, in the folds
  [0xf4b53a, 75, 130], // gold
  [0xffe9c9, 150], // face
  [0xfffaf0, 70], // the whites
  [0x17110f, 60], // ink
  [0xf2a18c, 190], // cheeks
  [0x7b4a2a, 200], // his weighted seat
  [0x2f7d6b, 140], // green leaf
];
const [RED, DEEP, GOLD, SKIN, WHITE, INK, PINK, WOOD, GREEN] = PAINT.map((_, i) => i);
const part = paintBox(PAINT);

const SHAPE = [1.72, 1.66, 1.62];
/** A place on his front: x and y across him, pushed out to the skin and `off` beyond it. */
const on = (x, y, off = 0) => {
  const k = Math.sqrt(Math.max(0.02, 1 - (x / SHAPE[0]) ** 2 - (y / SHAPE[1]) ** 2));
  return [x, y, SHAPE[2] * k + off];
};
/** A brushstroke laid on him: thick in the middle and nothing at the ends. */
function stroke(points, wide, off = 0.05) {
  const g = cord(
      points.map(([x, y]) => on(x, y, off)),
      1,
      8,
      26,
    ),
    p = g.attributes.position,
    curve = new T.CatmullRomCurve3(points.map(([x, y]) => new T.Vector3(...on(x, y, off)))),
    at = new T.Vector3(),
    v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / 9) / 26;
    curve.getPointAt(t, at);
    v.fromBufferAttribute(p, i)
      .sub(at)
      .multiplyScalar(wide * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)) ** 0.8);
    p.setXYZ(i, at.x + v.x, at.y + v.y, at.z + v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** He looks along +z and stands on 0. His middle is where he rocks and rolls about. */
export function darumaDoll() {
  const scene = new T.Group();
  const body = part(scene, 'body', 0, SHAPE[1], 0, add => {
    add(ball(...SHAPE), RED);
    add(ball(1.05, 0.2, 1.0), WOOD, 0, -SHAPE[1] + 0.13);
    // The window his face looks out of.
    const window_ = (k, off) =>
      sheet(
        (u, v) => {
          const a = u * Math.PI * 2,
            r = v * k;
          return on(Math.cos(a) * r * 1.13, 0.32 + Math.sin(a) * r * 0.86, off);
        },
        40,
        8,
        true,
      );
    add(window_(0.99, 0.05), GOLD);
    add(window_(0.89, 0.075), SKIN);
    // Brows and beard: a crane and a tortoise, if you half shut your eyes.
    for (const s of [-1, 1]) {
      add(
        stroke(
          [
            [s * 0.12, 0.66],
            [s * 0.42, 0.92],
            [s * 0.78, 0.86],
            [s * 0.95, 0.55],
          ],
          0.13,
          0.11,
        ),
        INK,
      );
      add(
        stroke(
          [
            [s * 0.18, -0.1],
            [s * 0.5, -0.16],
            [s * 0.76, 0.02],
            [s * 0.86, 0.28],
          ],
          0.085,
          0.1,
        ),
        INK,
      );
      add(ball(0.17, 0.12, 0.05), PINK, ...on(s * 0.66, 0.16, 0.07));
      // Gold folds down his robe.
      for (let i = 0; i < 3; i++)
        add(
          stroke(
            [
              [s * (0.28 + i * 0.36), -0.68 - i * 0.02],
              [s * (0.52 + i * 0.36), -0.95 + i * 0.05],
              [s * (0.6 + i * 0.34), -1.3 + i * 0.14],
            ],
            0.06,
            0.03,
          ),
          GOLD,
        );
    }
    // A leaf of gold on his front, not a word: a pine sprig.
    add(ball(0.24, 0.24, 0.06), GOLD, ...on(0, -0.98, 0.02));
    for (const a of [-0.6, 0, 0.6])
      add(ball(0.05, 0.16, 0.05).rotateZ(a), GREEN, ...on(-Math.sin(a) * 0.1, -0.95, 0.09));
    add(
      hoop(1.0, 0.05, 48)
        .rotateX(Math.PI / 2)
        .scale(1, 1, 0.96),
      GOLD,
      0,
      1.33,
    );
    add(
      hoop(0.62, 0.045, 40)
        .rotateX(Math.PI / 2)
        .scale(1, 1, 0.96),
      DEEP,
      0,
      1.53,
    );
    // A nose to come down on.
    add(ball(0.14, 0.12, 0.12), SKIN, ...on(0, 0.22, 0.1));
  });
  part(body, 'whites', 0, 0, 0, add => {
    for (const s of [-1, 1]) add(ball(0.3, 0.3, 0.12), WHITE, ...on(s * 0.4, 0.45, 0.07));
  });
  // Painted in one at a time.
  for (const s of [-1, 1])
    part(body, s < 0 ? 'left' : 'right', ...on(s * 0.385, 0.45, 0.17), add => {
      add(ball(0.17, 0.19, 0.06), INK);
      add(ball(0.05), WHITE, -0.05, 0.07, 0.05);
    });
  part(body, 'mouth', ...on(0, 0.0, 0.08), add => {
    add(ball(0.2, 0.06, 0.05), DEEP);
    add(ball(0.12, 0.025, 0.04), INK, 0, 0, 0.03);
  });
  return scene;
}
