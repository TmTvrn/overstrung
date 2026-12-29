/** The Umbrella: oiled paper on sixteen ribs, indigo with a white bull's-eye, one great eye looking out from under it, a tongue it can't keep in, and one
    foot in a wooden sandal. Its panels are parts of their own, hinged at the ferrule, so that it can really open, and really blow inside out. */
import * as T from 'three';
import { paintBox } from '../../build/paint.js';
import { ball, bar, cord, hoop, rod, sheet } from '../../build/shapes.js';

export const RADIUS = 1.95; // as modelled, open
export const PANELS = 12;
export const LONG = 2.12; // from the ferrule to the hem

const PAINT = [
  [0x20439a, 120], // indigo paper
  [0x16306f, 130],
  [0xfff3d8, 130], // the white of the ring
  [0xe2442f, 120], // vermilion, at the hem and the crown
  [0xe3b271, 150], // bamboo
  [0x20141a, 70], // lacquer
  [0xfffaf0, 45], // eye
  [0x120c14, 40],
  [0xf2a22e, 60], // iris
  [0xf0637a, 90], // tongue
  [0xf0c49c, 160], // foot
];
const [INDIGO, NIGHT, WHITE, RED, BAMBOO, LACQUER, IVORY, BLACK, AMBER, TONGUE, SKIN] = PAINT.map((_, i) => i);
const part = paintBox(PAINT);

/** One panel hanging along -y from the ferrule, bellied a little, as wide at the hem as it is when open. */
function panel(add, i) {
  const half = (Math.PI / PANELS) * 1.06 * 0.93,
    bands = [
      [0, 0.16, RED],
      [0.16, 0.44, i % 2 ? INDIGO : NIGHT],
      [0.44, 0.68, WHITE],
      [0.68, 0.93, i % 2 ? INDIGO : NIGHT],
      [0.93, 1, RED],
    ];
  for (const [from, to, tone] of bands)
    add(
      sheet(
        (u, v) => {
          const t = from + (to - from) * v,
            r = t * LONG,
            a = (u * 2 - 1) * half,
            hem = t > 0.9 ? 0.1 * (1 - (u * 2 - 1) ** 2) * (t - 0.9) * 10 : 0; // scalloped between the ribs
          return [Math.sin(a) * r * 0.96, -r + hem, 0.13 * Math.sin(t * Math.PI) + 0.05 * (1 - (u * 2 - 1) ** 2) * t];
        },
        4,
        3,
        true,
      ),
      tone,
    );
  add(
    rod(0.032, 0.026, LONG, 6).rotateZ(half),
    BAMBOO,
    Math.sin(half) * LONG * 0.5,
    -Math.cos(half) * LONG * 0.5,
    0.05,
  );
}

/** It looks along +z and stands on 0. */
export function umbrella() {
  const scene = new T.Group();
  const top = part(scene, 'crown', 0, 2.62, 0, add => {
    add(rod(0.17, 0.05, 0.36), LACQUER, 0, 0.14);
    add(ball(0.09), RED, 0, 0.36);
    add(hoop(0.2, 0.045, 20).rotateX(Math.PI / 2), RED, 0, 0.0);
  });
  for (let i = 0; i < PANELS; i++) part(top, `p${i}`, 0, 0, 0, add => panel(add, i));
  part(scene, 'pole', 0, 1.2, 0, add => {
    add(rod(0.09, 0.09, 2.7), BAMBOO, 0, 0.1);
    add(hoop(0.13, 0.05, 16).rotateX(Math.PI / 2), LACQUER, 0, -0.35);
    add(hoop(0.15, 0.05, 16).rotateX(Math.PI / 2), RED, 0, 0.62);
  });
  // All of its face is on one card, which rides out with the panel in front of it.
  part(scene, 'face', 0, 1.5, 0.62, add => {
    add(ball(0.56, 0.52, 0.3), IVORY);
    add(hoop(0.55, 0.07, 32).scale(1, 0.94, 1), LACQUER, 0, 0, 0.02);
    add(ball(0.32, 0.33, 0.1), AMBER, 0, 0, 0.235);
    add(ball(0.18, 0.22, 0.07), BLACK, 0, 0, 0.315);
    add(ball(0.08), IVORY, -0.11, 0.14, 0.36);
  });
  part(scene, 'lid', 0, 1.5, 0.62, add => {
    add(new T.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.6, 0.57, 0.36), NIGHT);
  });
  part(scene, 'tongue', 0, 0.86, 0.62, add => {
    add(ball(0.34, 0.075, 0.07), BLACK, 0, 0.02);
    add(
      sheet(
        (u, v) => {
          const x = (u * 2 - 1) * 0.2 * (1 - 0.35 * v ** 4);
          return [
            x,
            -0.02 - 0.42 * v + 0.05 * (1 - (u * 2 - 1) ** 2),
            0.1 + 0.3 * Math.sin(v * 2.2) + 0.04 * (1 - (u * 2 - 1) ** 2),
          ];
        },
        6,
        8,
        true,
      ),
      TONGUE,
    );
  });
  part(scene, 'foot', 0, 0.16, 0.06, add => {
    add(bar(0.27, 0.05, 0.42, 0.4), BAMBOO, 0, 0.02, 0.04);
    for (const z of [-0.12, 0.24]) add(bar(0.24, 0.07, 0.05, 0.4), BAMBOO, 0, -0.08, z);
    add(ball(0.17, 0.13, 0.27), SKIN, 0, 0.15, 0.04);
    add(rod(0.1, 0.12, 0.4), SKIN, 0, 0.36, -0.08);
    for (const s of [-1, 1])
      add(
        cord(
          [
            [0, 0.08, 0.27],
            [s * 0.1, 0.27, 0.12],
            [s * 0.2, 0.08, -0.06],
          ],
          0.03,
          6,
        ),
        RED,
      );
  });
  return scene;
}
