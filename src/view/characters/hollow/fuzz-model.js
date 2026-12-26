/** The Fuzz: a round stomp-box in toad green, with two dials for eyes, a switch on its head, and the widest smile anybody ever stamped. */
import * as T from 'three';
import { stained } from '../../effects/chunks.js';
import { ball } from '../soft.js';
import { hoop, litBox, tin, turned } from '../lit.js';

export const RADIUS = 1.2;
const PAINT = [
  [0x5fb52e, 80, 30], // enamel
  [0xa6e04a, 75, 30],
  [0x2f6d1f, 110, 20], // warts and shade
  [0xe8eef2, 55, 235], // chrome
  [0xfff1c4, 130], // belly and throat
  [0x1c1420, 90], // mouth
  [0xfff4dc, 60],
  [0x120d18, 40],
  [0xff3b2f, 60, 0, 0xff2a18], // the light that says it is on
  [0xf28aa0, 150], // tongue
];
const [ENAMEL, LIGHT, WART, CHROME, CREAM, MOUTH, IVORY, BLACK, LAMP, TONGUE] = PAINT.map((_, i) => i);
const part = litBox(PAINT);

export function stompToad() {
  const scene = new T.Group();
  const body = part(scene, 'body', 0, 0.1, 0, add => {
    add(
      turned([
        [0.001, 1.02],
        [0.5, 1.0],
        [0.86, 0.9],
        [1.08, 0.7],
        [1.2, 0.42],
        [1.18, 0.2],
        [1.04, 0.05],
      ]),
      ENAMEL,
    );
    add(hoop(1.17, 0.07, 36), CHROME, 0, 0.2);
    // The smile: once round the front of it, and up at the ends.
    const grin = [];
    for (let i = 0; i <= 16; i++) {
      const a = -1.25 + (i / 16) * 2.5,
        up = 0.44 + 0.2 * (Math.abs(a) / 1.25) ** 2.4;
      grin.push(new T.Vector3(Math.sin(a) * 1.2, up, Math.cos(a) * 1.2));
    }
    add(new T.TubeGeometry(new T.CatmullRomCurve3(grin), 36, 0.055, 7), MOUTH);
    for (const side of [-1, 1]) add(ball(0.13, 0.1, 0.1), LIGHT, side * 1.13, 0.68, 0.38);
    for (const [x, z, r] of [
      [-0.75, -0.35, 0.13],
      [-0.5, -0.7, 0.1],
      [0.68, -0.5, 0.14],
      [0.88, -0.1, 0.09],
      [0.2, -0.9, 0.11],
      [-0.95, 0.05, 0.08],
    ])
      add(ball(r, r * 0.7, r), WART, x, 1.02 - 0.32 * (x * x + z * z) ** 1.5 * 0.9, z);
    add(ball(0.11), LAMP, 0, 0.93, 0.52);
    add(hoop(0.13, 0.03, 16), CHROME, 0, 0.92, 0.52);
  });
  part(body, 'switch', 0, 1.0, -0.12, add => {
    add(hoop(0.27, 0.07, 6), CHROME, 0, 0.04);
    add(tin(0.17, 0.3), CHROME, 0, 0.16);
    add(ball(0.2, 0.09, 0.2), CHROME, 0, 0.31);
  });
  for (const side of [-1, 1]) {
    const dial = part(body, side < 0 ? 'left' : 'right', side * 0.62, 0.92, 0.42, add => {
      add(tin(0.4, 0.26, 0.36), ENAMEL, 0, 0.02);
      add(hoop(0.38, 0.05, 22), CHROME, 0, 0.12);
      add(ball(0.36), IVORY, 0, 0.2, 0.05);
      // A toad's eye goes the other way.
      add(ball(0.24, 0.12, 0.12), BLACK, 0, 0.41, 0.26);
      add(ball(0.055), IVORY, -0.09, 0.5, 0.33);
    });
    part(dial, side < 0 ? 'lidL' : 'lidR', 0, 0.2, 0.05, add =>
      add(new T.SphereGeometry(0.4, 20, 9, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-0.6), LIGHT),
    );
  }
  part(scene, 'throat', 0, 0.3, 0.84, add => {
    add(ball(0.5, 0.36, 0.4), CREAM);
  });
  part(scene, 'tongue', 0, 0.58, 1.12, add => add(ball(0.2, 0.05, 0.3), TONGUE));
  for (const side of [-1, 1]) {
    part(scene, side < 0 ? 'handL' : 'handR', side * 0.8, 0.16, 0.86, add => {
      add(ball(0.24, 0.17, 0.3), ENAMEL);
      for (let i = -1; i < 2; i++) add(ball(0.09, 0.07, 0.16), LIGHT, i * 0.14, -0.04, 0.28);
    });
    part(scene, side < 0 ? 'legL' : 'legR', side * 1.05, 0.3, -0.42, add => {
      add(ball(0.36, 0.34, 0.52), ENAMEL);
      add(ball(0.2, 0.1, 0.4), LIGHT, side * 0.16, -0.2, 0.3);
      for (let i = -1; i < 2; i++) add(ball(0.08, 0.06, 0.15), LIGHT, side * 0.16 + i * 0.13, -0.22, 0.66);
    });
  }
  return scene;
}

/** The rug, where the Fuzz has settled into it: the pile standing up all round, a little of it leaning over its edge. A unit across the middle
    is one of the floor's. The same every time, so the tufts are placed by the golden angle and not by dice. */
export function pileShape() {
  const tufts = [];
  for (let i = 0; i < 150; i++) {
    const a = i * 2.39996,
      k = (i * 0.618) % 1,
      own = Math.abs(Math.sin(i * 5.13)),
      tall = (0.66 - 0.42 * k) * (0.7 + 0.5 * own),
      g = new T.ConeGeometry(0.15 - 0.05 * k, tall, 4, 1, true).translate(0, tall / 2, 0);
    g.rotateZ(0.5 - 1.25 * k + 0.5 * Math.sin(i * 1.7)); // in over it, or away from it
    g.rotateX(0.55 * Math.sin(i * 3.7));
    g.translate(0.98 + 0.42 * k, -0.03, 0).rotateY(a);
    // Lit as the floor is, or it would be a fence round it and not the floor.
    const { normal } = g.attributes;
    for (let j = 0; j < normal.count; j++) normal.setXYZ(j, 0, 1, 0);
    tufts.push([g, new T.Color(1, 1, 1).multiplyScalar(0.62 + 0.38 * own)]);
  }
  return stained(tufts);
}
