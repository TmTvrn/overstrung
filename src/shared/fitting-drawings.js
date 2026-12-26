/** What the brass parts of the road look like (the rules for them are in sim/road/fittings.js). Each is drawn once, flat, as a pile of plates
    cut from sheet: the stage makes real brass of them, and the card prints the same drawing in ink. x runs right and y up, and each fits a
    circle about 0.62 from the middle.
    A plate: { out: its edge, holes: more edges, from, to: how far back and forward it reaches }. Edges are lists of [x, y]. */
import { TAU } from './math.js';

const oval = (x, y, rx, ry = rx, n = 28) =>
  Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * rx, y + Math.sin((i / n) * TAU) * ry]);
/** A box, turned by `a` about its own middle. */
function bar(x, y, w, h, a = 0) {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return [
    [-w, -h],
    [w, -h],
    [w, h],
    [-w, h],
  ].map(([u, v]) => [x + (u * c - v * s) / 2, y + (u * s + v * c) / 2]);
}
const star = (x, y, points, out, inside, a = Math.PI / 2) =>
  Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 ? inside : out;
    const t = a + (i / points) * Math.PI;
    return [x + Math.cos(t) * r, y + Math.sin(t) * r];
  });
/** Through all of these, smoothly. */
function smoothly(points, closed = false, steps = 7) {
  const n = points.length;
  const at = i => points[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  const line = [];
  for (let i = 0; i < (closed ? n : n - 1); i++)
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      line.push(
        [0, 1].map(
          j =>
            0.5 *
            (2 * b[j] +
              (c[j] - a[j]) * t +
              (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
              (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t),
        ),
      );
    }
  if (!closed) line.push(points[n - 1]);
  return line;
}
/** Bent wire: as wide as `wide` says all the way along, 0 to 1. */
function wire(points, wide, smooth = true) {
  const line = smooth ? smoothly(points) : points;
  const left = [];
  const right = [];
  line.forEach(([x, y], i) => {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(line.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const w = (typeof wide === 'number' ? wide : wide(i / (line.length - 1))) / 2;
    left.push([x - ((b[1] - a[1]) / l) * w, y + ((b[0] - a[0]) / l) * w]);
    right.unshift([x + ((b[1] - a[1]) / l) * w, y - ((b[0] - a[0]) / l) * w]);
  });
  return [...left, ...right];
}
const arc = (x, y, r, from, to, n = 12) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = from + ((to - from) * i) / n;
    return [x + Math.cos(t) * r, y + Math.sin(t) * r];
  });

const THIN = 0.06;
const plate = (out, to = THIN, from = -THIN, holes = []) => ({ out, holes, from, to });

/** Which side of the paper a pig is on. */
const PIG = [
  [-0.5, 0.02],
  [-0.42, 0.26],
  [-0.1, 0.37],
  [0.2, 0.33],
  [0.32, 0.4],
  [0.36, 0.26],
  [0.46, 0.16],
  [0.58, 0.12],
  [0.58, -0.06],
  [0.42, -0.1],
  [0.3, -0.26],
  [0, -0.32],
  [-0.34, -0.26],
];

const DRAWN = {
  sparepeg: () => [
    plate(oval(0, 0.32, 0.36, 0.25), 0.09, -0.09, [oval(0, 0.34, 0.12, 0.1)]),
    plate(bar(0, -0.02, 0.3, 0.12), 0.13, -0.13),
    plate(
      [
        [-0.1, -0.06],
        [0.1, -0.06],
        [0.06, -0.62],
        [-0.06, -0.62],
      ].reverse(),
      0.07,
      -0.07,
    ),
    plate(oval(0, -0.42, 0.035), 0.1, 0.07),
  ],
  longscale: () => [
    plate(bar(0, -0.12, 0.24, 0.98), 0.05, -0.05),
    plate(
      smoothly(
        [
          [-0.12, 0.36],
          [-0.2, 0.44],
          [-0.17, 0.62],
          [0, 0.66],
          [0.17, 0.62],
          [0.2, 0.44],
          [0.12, 0.36],
        ].reverse(),
        true,
      ),
      0.05,
      -0.05,
    ),
    ...[0.24, 0.02, -0.17, -0.33, -0.47].map(y => plate(bar(0, y, 0.3, 0.045), 0.1, 0.03)),
    ...[-1, 1].flatMap(s => [0.45, 0.57].map(y => plate(oval(s * 0.25, y, 0.065, 0.05), 0.08, -0.04))),
    plate(bar(0.26, -0.1, 0.03, 0.9), 0.03, -0.03),
    ...[0.35, -0.55].map(y => plate(bar(0.26, y, 0.14, 0.035), 0.03, -0.03)),
  ],
  silk: () => [
    ...[-1, 1].map(s =>
      plate(
        smoothly(
          [
            [-0.42, 0.44 * s - 0.07],
            [0.42, 0.44 * s - 0.07],
            [0.46, 0.44 * s],
            [0.42, 0.44 * s + 0.07],
            [-0.42, 0.44 * s + 0.07],
            [-0.46, 0.44 * s],
          ],
          true,
        ),
        0.24,
        -0.24,
      ),
    ),
    ...[-0.29, -0.175, -0.06, 0.055, 0.17, 0.285].map((y, i) =>
      plate(bar(0, y + 0.003, 0.6 + 0.05 * Math.sin(i * 1.1), 0.085, 0.07), 0.19, -0.19),
    ),
    plate(
      wire(
        [
          [0.28, -0.24],
          [0.44, -0.18],
          [0.52, -0.3],
          [0.46, -0.42],
          [0.56, -0.56],
        ],
        0.05,
      ),
      0.04,
      -0.02,
    ),
  ],
  bumper: () => [
    plate(oval(0, 0, 0.58, 0.58, 36), -0.02, -0.12),
    plate(oval(0, 0, 0.5, 0.5, 36), 0.1, -0.05, [oval(0, 0, 0.38, 0.38, 32)]),
    plate(star(0, 0, 5, 0.31, 0.135), 0.13, -0.05),
    ...Array.from({ length: 8 }, (_, i) =>
      plate(
        oval(Math.cos((i / 8) * TAU + 0.39) * 0.44, Math.sin((i / 8) * TAU + 0.39) * 0.44, 0.03, 0.03, 10),
        0.13,
        0.08,
      ),
    ),
  ],
  shortfuse: () => [
    plate(oval(-0.08, -0.16, 0.4, 0.4, 32), 0.13, -0.13),
    plate(oval(-0.08, -0.16, 0.29, 0.29, 28), 0.19, 0.1),
    plate(bar(0.17, 0.19, 0.24, 0.16, -0.7), 0.1, -0.1),
    plate(
      wire(
        [
          [0.2, 0.22],
          [0.28, 0.4],
          [0.18, 0.5],
          [0.3, 0.6],
          [0.42, 0.5],
        ],
        0.055,
      ),
      0.03,
      -0.03,
    ),
    plate(star(0.45, 0.46, 7, 0.17, 0.07, 0.3), 0.05, -0.05),
  ],
  catgut: () => [
    plate(
      wire(
        [
          [-0.2, 0.62],
          [0.12, 0.46],
          [0.3, 0.2],
          [0.24, 0],
          [0.3, -0.2],
          [0.12, -0.46],
          [-0.2, -0.62],
        ],
        t => 0.06 + 0.08 * Math.sin(t * Math.PI),
      ),
      0.07,
      -0.07,
    ),
    plate(
      wire(
        [
          [-0.2, 0.62],
          [-0.42, 0],
          [-0.2, -0.62],
        ],
        0.035,
        false,
      ),
      0.02,
      -0.02,
    ),
    plate(bar(0.02, 0, 0.88, 0.05), 0.11, 0.06),
    plate(
      [
        [0.62, 0],
        [0.4, 0.12],
        [0.44, 0],
        [0.4, -0.12],
      ],
      0.12,
      0.05,
    ),
    ...[-0.4, -0.31].flatMap(x => [
      plate(bar(x, 0.06, 0.04, 0.13, 0.7), 0.1, 0.06),
      plate(bar(x, -0.06, 0.04, 0.13, -0.7), 0.1, 0.06),
    ]),
  ],
  stitch: () => [
    plate(
      wire(
        [
          [0.44, 0.46],
          [0.1, 0.12],
          [-0.5, -0.5],
        ],
        t => 0.13 * (1 - t) ** 0.6 + 0.012,
        false,
      ),
      0.05,
      -0.05,
      [
        wire(
          [
            [0.37, 0.39],
            [0.26, 0.28],
          ],
          0.045,
          false,
        ),
      ],
    ),
    plate(
      wire(
        [
          [0.32, 0.34],
          [0.12, 0.52],
          [-0.18, 0.5],
          [-0.3, 0.26],
          [-0.1, 0.12],
          [0.12, -0.06],
          [0.06, -0.34],
          [0.32, -0.46],
          [0.54, -0.26],
        ],
        0.05,
      ),
      0.1,
      0.045,
    ),
  ],
  plectrum: () => [
    plate(
      smoothly(
        [
          [-0.5, 0.4],
          [0, 0.5],
          [0.5, 0.4],
          [0.5, 0.2],
          [0.26, -0.24],
          [0, -0.6],
          [-0.26, -0.24],
          [-0.5, 0.2],
        ].reverse(),
        true,
      ),
      0.05,
      -0.05,
    ),
    plate(
      smoothly(
        [
          [-0.38, 0.32],
          [0, 0.39],
          [0.38, 0.32],
          [0.37, 0.18],
          [0.19, -0.18],
          [0, -0.42],
          [-0.19, -0.18],
          [-0.37, 0.18],
        ].reverse(),
        true,
      ),
      0.09,
      0.04,
      [
        smoothly(
          [
            [-0.31, 0.27],
            [0, 0.33],
            [0.31, 0.27],
            [0.3, 0.16],
            [0.15, -0.15],
            [0, -0.33],
            [-0.15, -0.15],
            [-0.3, 0.16],
          ].reverse(),
          true,
        ),
      ],
    ),
    ...[
      [0, -0.06],
      [-0.12, 0.14],
      [0.12, 0.14],
    ].map(([x, y]) => plate(oval(x, y, 0.07, 0.07, 16), 0.11, 0.04)),
  ],
  spur: () => [
    plate(
      wire(
        [
          [-0.58, 0.36],
          [-0.3, 0.42],
          [-0.06, 0.22],
          [-0.06, -0.06],
          [-0.3, -0.26],
          [-0.58, -0.2],
        ],
        0.12,
      ),
      0.08,
      -0.08,
    ),
    plate(bar(0.08, 0.08, 0.36, 0.1), 0.06, -0.06),
    plate(star(0.33, 0.08, 8, 0.29, 0.13, 0), 0.05, -0.05),
    plate(oval(0.33, 0.08, 0.07, 0.07, 14), 0.1, -0.1),
    ...[0.37, -0.21].map(y => plate(oval(-0.54, y, 0.09, 0.09, 14), 0.1, -0.1)),
  ],
  nutcracker: () => [
    ...[-1, 1].map(s =>
      plate(
        wire(
          [
            [0.06 * s, 0.56],
            [0.22 * s, 0.4],
            [0.27 * s, 0.14],
            [0.13 * s, -0.12],
            [0.15 * s, -0.36],
            [0.3 * s, -0.62],
          ],
          t => 0.13 - 0.03 * t,
        ),
        0.06,
        -0.06,
      ),
    ),
    plate(oval(0, 0.54, 0.11, 0.11, 18), 0.11, -0.11),
    plate(
      smoothly(
        [
          [0, 0.32],
          [0.14, 0.2],
          [0.12, 0.02],
          [0, -0.08],
          [-0.12, 0.02],
          [-0.14, 0.2],
        ].reverse(),
        true,
      ),
      0.13,
      -0.13,
    ),
    plate(
      wire(
        [
          [0, 0.3],
          [0.03, 0.12],
          [0, -0.06],
        ],
        0.03,
      ),
      0.16,
      0.12,
    ),
  ],
  lodestone: () => [
    plate(
      wire(
        [[-0.36, -0.52], [-0.36, 0.1], ...arc(0, 0.12, 0.36, Math.PI, 0, 16), [0.36, 0.1], [0.36, -0.52]],
        0.24,
        false,
      ),
      0.09,
      -0.09,
    ),
    ...[-1, 1].map(s => plate(bar(0.36 * s, -0.42, 0.27, 0.22), 0.13, -0.13)),
    ...[
      [-0.06, -0.3],
      [0.08, -0.44],
      [0, -0.14],
    ].map(([x, y]) => plate(oval(x, y, 0.055, 0.055, 12), 0.055, -0.055)),
  ],
  snail: () => [
    plate(
      smoothly(
        [
          [-0.6, -0.42],
          [-0.3, -0.34],
          [0.1, -0.36],
          [0.36, -0.28],
          [0.42, 0],
          [0.5, 0.12],
          [0.62, 0.06],
          [0.62, -0.16],
          [0.54, -0.36],
          [0.3, -0.5],
          [-0.3, -0.5],
        ].reverse(),
        true,
      ),
      0.08,
      -0.08,
    ),
    plate(oval(-0.06, 0.04, 0.42, 0.4, 32), 0.12, -0.12),
    plate(
      wire(
        Array.from({ length: 22 }, (_, i) => {
          const a = -0.6 + i * 0.46;
          const r = 0.36 - i * 0.0155;
          return [-0.06 + Math.cos(a) * r, 0.04 + Math.sin(a) * r * 0.96];
        }),
        0.065,
      ),
      0.18,
      0.1,
    ),
    ...[
      [0.49, 0.1, 0.44, 0.32],
      [0.57, 0.1, 0.62, 0.3],
    ].flatMap(([a, b, c, d]) => [
      plate(
        wire(
          [
            [a, b],
            [c, d],
          ],
          0.04,
          false,
        ),
        0.03,
        -0.03,
      ),
      plate(oval(c, d, 0.05, 0.05, 12), 0.05, -0.05),
    ]),
  ],
  pigeon: () => [
    plate(
      smoothly(
        [
          [0.62, 0.3],
          [0.5, 0.36],
          [0.42, 0.46],
          [0.28, 0.44],
          [0.22, 0.3],
          [0.06, 0.16],
          [-0.24, 0.06],
          [-0.62, 0.02],
          [-0.6, -0.1],
          [-0.3, -0.16],
          [-0.04, -0.26],
          [0.2, -0.2],
          [0.36, 0],
          [0.42, 0.22],
        ],
        true,
      ).reverse(),
      0.09,
      -0.09,
    ),
    plate(
      smoothly(
        [
          [0.18, 0.1],
          [0, 0.4],
          [-0.3, 0.62],
          [-0.34, 0.44],
          [-0.44, 0.38],
          [-0.32, 0.26],
          [-0.36, 0.16],
          [-0.12, 0],
        ],
        true,
      ),
      0.15,
      0.06,
    ),
    ...[
      [-0.02, 0.24, -0.2, 0.44],
      [-0.06, 0.13, -0.28, 0.27],
    ].map(([a, b, c, d]) =>
      plate(
        wire(
          [
            [a, b],
            [c, d],
          ],
          0.035,
          false,
        ),
        0.18,
        0.13,
      ),
    ),
    plate(oval(0.36, 0.34, 0.035, 0.035, 10), 0.13, 0.08),
    plate(
      wire(
        [
          [0.02, -0.24],
          [0, -0.44],
        ],
        0.05,
        false,
      ),
      0.03,
      -0.03,
    ),
    plate(bar(-0.02, -0.46, 0.3, 0.16), 0.06, -0.06),
  ],
  anchor: () => [
    plate(oval(0, 0.48, 0.15, 0.15, 22), 0.05, -0.05, [oval(0, 0.48, 0.08, 0.08, 18)]),
    plate(bar(0, -0.06, 0.12, 0.9), 0.07, -0.07),
    plate(bar(0, 0.24, 0.56, 0.1), 0.1, -0.1),
    ...[-1, 1].map(s => plate(oval(0.28 * s, 0.24, 0.07, 0.07, 14), 0.1, -0.1)),
    plate(
      wire(arc(0, -0.04, 0.5, Math.PI * 1.08, Math.PI * 1.92, 16), t => 0.07 + 0.09 * Math.sin(t * Math.PI), false),
      0.07,
      -0.07,
    ),
    ...[-1, 1].map(s => {
      const p = [
        [0.6 * s, 0.02],
        [0.34 * s, -0.12],
        [0.58 * s, -0.3],
      ];
      return plate(s > 0 ? p : p.reverse(), 0.07, -0.07);
    }),
  ],
  clapper: () => [
    plate(
      smoothly(
        [
          [-0.07, 0.6],
          [0.07, 0.6],
          [0.08, 0.1],
          [0.22, -0.2],
          [0.24, -0.44],
          [0, -0.62],
          [-0.24, -0.44],
          [-0.22, -0.2],
          [-0.08, 0.1],
        ],
        true,
      ).reverse(),
      0.07,
      -0.05,
    ),
    plate(
      smoothly(
        [
          [0, -0.02],
          [0.13, -0.24],
          [0.14, -0.42],
          [0, -0.52],
          [-0.14, -0.42],
          [-0.13, -0.24],
        ],
        true,
      ).reverse(),
      0.12,
      0.06,
    ),
    plate(bar(0, 0.42, 0.44, 0.12), 0.1, -0.12),
    ...[-1, 1].flatMap(s =>
      [0.32, 0.47].map((r, i) =>
        plate(
          wire(
            arc(0, -0.3, r + 0.02, s > 0 ? -0.5 : Math.PI + 0.5, s > 0 ? 0.6 : Math.PI - 0.6, 9),
            t => 0.02 + (0.05 - i * 0.012) * Math.sin(t * Math.PI),
            false,
          ),
          0.03,
          -0.03,
        ),
      ),
    ),
  ],
  twinbarrel: () => [
    ...[-0.27, 0.27].flatMap((x, k) => [
      plate(bar(x, 0, 0.42, 0.9), 0.15, -0.15),
      ...[-1, 1].map(s => plate(bar(x, 0.48 * s, 0.5, 0.1), 0.2, -0.2)),
      plate(bar(x, 0.6 * (k ? 1 : -1), 0.1, 0.16), 0.05, -0.05),
      ...[0.3, 0.1, -0.1, -0.3].map((y, i) =>
        plate(oval(x + [-0.11, 0.05, 0.13, -0.03][(i + k * 2) % 4], y, 0.045, 0.045, 10), 0.21, 0.14),
      ),
    ]),
  ],
  plate: () => [
    plate(
      smoothly(
        [
          [-0.62, -0.06],
          [0.62, -0.06],
          [0.44, -0.32],
          [0.16, -0.42],
          [-0.16, -0.42],
          [-0.44, -0.32],
        ],
        true,
        6,
      ),
      0.16,
      -0.16,
    ),
    plate(bar(0, -0.07, 1.26, 0.09), 0.22, -0.22),
    plate(bar(0, -0.48, 0.5, 0.09), 0.14, -0.14),
    ...[
      [-0.24, 0.12, 0.17],
      [0.16, 0.14, 0.19],
      [-0.02, 0.42, 0.17],
    ].flatMap(([x, y, r]) => [
      plate(oval(x, y, r, r, 22), 0.05, -0.05),
      plate(oval(x, y, r * 0.7, r * 0.7, 20), 0.09, 0.03, [oval(x, y, r * 0.5, r * 0.5, 18)]),
    ]),
  ],
  piggy: () => [
    ...[-0.28, -0.08, 0.12, 0.28].map((x, i) =>
      plate(bar(x, -0.34, 0.12, 0.26), i % 2 ? 0.14 : -0.02, i % 2 ? 0.02 : -0.14),
    ),
    plate(smoothly(PIG, true).reverse(), 0.13, -0.13),
    plate(oval(0.57, 0.03, 0.07, 0.1, 18), 0.09, -0.09),
    plate(
      [
        [0.14, 0.3],
        [0.3, 0.52],
        [0.34, 0.26],
      ].reverse(),
      0.19,
      0.08,
    ),
    plate(oval(0.38, 0.13, 0.03, 0.03, 10), 0.16, 0.12),
    plate(bar(-0.12, 0.35, 0.26, 0.05), 0.16, 0.1),
    plate(
      wire(
        [
          [-0.48, 0.1],
          [-0.6, 0.16],
          [-0.62, 0.04],
          [-0.54, 0.02],
        ],
        0.04,
      ),
      0.03,
      -0.03,
    ),
    plate(oval(-0.12, 0.56, 0.11, 0.11, 18), 0.035, -0.035),
  ],
};

const area = edge =>
  edge.reduce((n, [x, y], i) => {
    const [u, v] = edge[(i + 1) % edge.length];
    return n + x * v - u * y;
  }, 0);
/** Every edge is wound the same way round, whichever way it was easiest to write down. */
const wound = (edge, way) => (area(edge) * way < 0 ? edge.toReversed() : edge);

export const FITTING_KINDS = Object.keys(DRAWN);
const DONE = {};
export const platesOf = kind =>
  (DONE[kind] ||= DRAWN[kind]().map(({ out, holes, from, to }) => ({
    out: wound(out, 1),
    holes: holes.map(h => wound(h, -1)),
    from,
    to,
  })));
