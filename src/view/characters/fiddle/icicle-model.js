/** The Icicle: long, cold, and thinner the further down you look. What it hung from has come away with it, and it wears that as a hat. */
import * as T from 'three';
import { paintBox } from '../../build/paint.js';
import { ball, eyes, turned } from '../../build/shapes.js';

const PAINT = [
  [0x8fc8e6, 12, 40, 0x1f6fb0], // ice, with the snow light in it
  [0xd4f0fb, 8, 60, 0x4aa0d8], // where it is thin
  [0xf4f9fd, 220, 0, 0x26364a], // snow
  [0xfffaf0, 40, 0, 0x2a2a30],
  [0x0f1626, 40],
  [0x5fa4cc, 10, 60, 0x154f86], // deeper in
];
const [ICE, THIN, SNOW, IVORY, INK, DEEP] = PAINT.map((_, i) => i);
const part = paintBox(PAINT);

/** Ringed, as they grow: a drop at a time. */
const spike = (r, long, rings, sides = 11) => {
  const line = [];
  for (let i = 0; i <= rings * 3; i++) {
    const t = i / (rings * 3);
    line.unshift([r * (1 - t) ** 0.8 * (1 + 0.09 * Math.sin(t * rings * Math.PI * 2)), -t * long]);
  }
  return turned(line, sides);
};

export function hanger() {
  const scene = new T.Group();
  // Its point is at nothing at all. Everything hangs from its crown.
  part(scene, 'body', 0, 2.2, 0, add => {
    add(spike(0.6, 2.2, 6), ICE);
    for (const [a, r, long] of [
      [0.4, 0.2, 1.05],
      [1.7, 0.17, 0.75],
      [2.7, 0.21, 1.2],
      [3.9, 0.16, 0.8],
      [5.3, 0.19, 0.95],
    ])
      add(spike(r, long, 4, 8), a > 2 && a < 4 ? DEEP : THIN, Math.cos(a) * 0.46, -0.04, Math.sin(a) * 0.46);
    add(ball(0.62, 0.16, 0.62), ICE, 0, 0.02);
    // A long light down the front of it.
    add(ball(0.05, 0.5, 0.05).rotateZ(-0.12), THIN, -0.27, -0.75, 0.29);
  });
  const { children } = scene,
    body = children[0];
  part(body, 'hat', 0, 0.06, 0, add => {
    add(ball(0.64, 0.22, 0.6), SNOW, 0, 0.08, -0.08);
    add(ball(0.36, 0.2, 0.34), SNOW, -0.1, 0.22, -0.14);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7;
      add(ball(0.18, 0.13 + 0.05 * (i % 3), 0.18), SNOW, Math.cos(a) * 0.53, 0.0, Math.sin(a) * 0.48 - 0.1);
    }
  });
  const face = part(body, 'eyes', 0, -0.4, 0.42, add => eyes(add, IVORY, INK, 0.225, 0.24));
  part(face, 'brows', 0, 0.24, 0.06, add => {
    for (const side of [-1, 1]) add(ball(0.2, 0.06, 0.09).rotateZ(side * -0.22), SNOW, side * 0.22);
  });
  part(body, 'mouth', 0, -0.74, 0.42, add => add(ball(0.09, 0.05, 0.05), INK));
  return scene;
}

/** What it leaves when it snaps: as long as your hand, and pointed. Lying along x, as things in a sling do. */
export function shard() {
  const g = spike(0.24, 1, 4, 8);
  g.rotateZ(Math.PI / 2).translate(-0.42, 0, 0);
  return g;
}
/** Ice on the floor: no two edges the same, and thin. One across. */
export function sheetOfIce() {
  const n = 40,
    at = [0, 0.03, 0],
    index = [];
  for (let ring = 0; ring < 2; ring++)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        r = (0.9 + 0.07 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7)) * (ring ? 1 : 0.9);
      at.push(Math.cos(a) * r, ring ? 0.004 : 0.03, Math.sin(a) * r);
    }
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    index.push(0, 1 + k, 1 + i, 1 + i, 1 + k, 1 + n + i, 1 + k, 1 + n + k, 1 + n + i);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
/** What grows up round somebody who is frozen where they stand: a ring of it, leaning in. One across, so that it fits anybody. */
export function rime() {
  const all = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + 0.2 * Math.sin(i * 3.7),
      tall = 0.8 + 0.65 * Math.abs(Math.sin(i * 2.3)),
      g = new T.ConeGeometry(0.24, tall, 5).translate(0, tall / 2, 0).rotateY(i);
    g.rotateZ(0.2 + 0.1 * Math.sin(i * 1.9))
      .rotateY(-a)
      .translate(Math.cos(a) * 0.98, -0.05, Math.sin(a) * 0.98);
    all.push(g);
  }
  return all;
}
