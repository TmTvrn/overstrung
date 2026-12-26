/** What the creatures of the beach are made of: one paint box between them, eyes, and a horn, which is an arm, a tail or a shell depending on
    how you wind it. */
import * as T from 'three';
import { ball, paintBox } from '../soft.js';

const PAINT = {
  BLACK: [0x140f1a, 45],
  IVORY: [0xfff6e0, 60],
  LEAF: [0x4fc22e, 105], // gecko
  LEAFDARK: [0x1f8a35, 130],
  LEAFPALE: [0xd8ec7a, 120],
  RED: [0xe23a28, 100],
  SKY: [0x2fb4e8, 90],
  GOLD: [0xffc62e, 90],
  BARK: [0x6b3d1e, 235], // coconut
  BARKDARK: [0x3f2212, 240],
  STRAW: [0xc08a4a, 235],
  MILK: [0xfffaf0, 130],
  CORAL: [0xff6a4d, 85], // crab, rubber, pool toy
  CORALDARK: [0xc93a2c, 100],
  PEACH: [0xffc7a0, 120],
  SHELL: [0xffe9c9, 95],
  STRIPE: [0xe0874a, 105],
  STRIPEDARK: [0x9a5230, 120],
  PINK: [0xff8fa3, 75],
  AQUA: [0x23c4c0, 60],
  AQUAPALE: [0xa9f2e4, 50],
  SEA: [0x0e6f86, 55],
  ROPE: [0xe5c88f, 235],
  ROPEDARK: [0x9c7440, 240],
  PLUM: [0x9b3fc4, 80], // octopus
  PLUMDARK: [0x6a2494, 95],
  LILAC: [0xf0b8f4, 85],
  PETAL: [0xfffdf4, 150], // plumeria
  YOLK: [0xffb81f, 150],
  GREY: [0xd9d4cc, 235], // eyebrows
  THROAT: [0x5a1630, 200],
};
/** By name, its place in the box. */
export const INK = Object.fromEntries(Object.keys(PAINT).map((name, i) => [name, i]));
export const part = paintBox(Object.values(PAINT));

const UP = new T.Vector3(0, 1, 0);
/** A rod from one point to another. */
export function rod(from, to, r0, r1 = r0, sides = 9) {
  const a = new T.Vector3(...from),
    b = new T.Vector3(...to),
    along = b.clone().sub(a),
    g = new T.CylinderGeometry(r1, r0, along.length(), sides);
  return g
    .applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, along.normalize()))
    .translate(...a.add(b).multiplyScalar(0.5));
}

/** A round thing that bends and tapers. `at(t)` gives [x, y, z] and `thick(t)` how thick it is there, t from `from` to `to`. */
export function horn(at, thick, { from = 0, to = 1, steps = 16, sides = 12, flat = 1, level = false } = {}) {
  const place = [],
    normal = [],
    uv = [],
    index = [];
  const here = new T.Vector3(),
    ahead = new T.Vector3(),
    along = new T.Vector3(),
    side = new T.Vector3(),
    up = new T.Vector3(),
    out = new T.Vector3();
  let last = null;
  for (let i = 0; i <= steps; i++) {
    const t = from + ((to - from) * i) / steps;
    here.set(...at(t));
    ahead.set(...at(t + 1e-3));
    along.subVectors(ahead, here).normalize();
    // Carry the last ring's sideways along, so that nothing twists.
    // `level`: from the upright each time, so that two lengths of the same horn meet.
    side.copy((!level && last) || (Math.abs(along.y) < 0.9 ? UP : new T.Vector3(1, 0, 0)));
    side.addScaledVector(along, -side.dot(along)).normalize();
    last ||= new T.Vector3();
    last.copy(side);
    up.crossVectors(along, side);
    const r = Math.max(1e-3, thick(t));
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      out
        .set(0, 0, 0)
        .addScaledVector(side, Math.cos(a) * flat)
        .addScaledVector(up, Math.sin(a));
      place.push(here.x + out.x * r, here.y + out.y * r, here.z + out.z * r);
      out.normalize();
      normal.push(out.x, out.y, out.z);
      uv.push(0, 0);
    }
    if (!i) continue;
    const row = sides + 1,
      n = i * row;
    for (let k = 0; k < sides; k++) index.push(n + k - row, n + k + 1 - row, n + k, n + k, n + k + 1 - row, n + k + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(place, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** Two big round eyes, looking a little up, because that is where you are. */
export function eyes(add, { r = 0.24, apart = 0.26, x = 0, y = 0, z = 0, rim = -1, pupil = 0.62, look = 0.42 } = {}) {
  for (const side of [-1, 1]) {
    const ex = x + side * apart;
    if (rim >= 0) add(ball(r * 1.16, r * 1.16, r * 0.9), rim, ex, y, z - r * 0.16);
    add(ball(r), INK.IVORY, ex, y, z);
    add(ball(r * pupil), INK.BLACK, ex - side * r * 0.1, y + r * look, z + r * 0.5);
    add(ball(r * 0.21), INK.IVORY, ex - side * r * 0.1 - r * 0.22, y + r * 0.92, z + r * 0.86);
  }
}

/** A shell wound round the upright, wide at the mouth and nothing at the tip. The stripes are its own turns. */
export function whorl(add, { wide, tall, turns, fat, colours, bands = 18, start = 0, shift = [0, 0, 0], tilt = null }) {
  const at = t => {
      const left = Math.max(0, 1 - t),
        k = left ** 1.45,
        a = start + t * turns * Math.PI * 2,
        r = wide * k;
      return [Math.sin(a) * r, tall * (1 - left ** 1.2), Math.cos(a) * r];
    },
    // closed off round at the mouth, not cut
    thick = t => fat * Math.max(0, 1 - t) ** 1.3 * Math.sqrt(1 - Math.max(0, 1 - t / 0.06) ** 2) + 0.012;
  for (let i = 0; i < bands; i++) {
    const g = horn(at, thick, { from: i / bands, to: (i + 1) / bands, steps: 5, sides: 16, level: true });
    if (tilt) g.applyMatrix4(tilt);
    add(g, colours[i % colours.length], ...shift);
  }
}

/** Five petals and a yellow heart. */
export function plumeria(add, x, y, z, r, lean = 0, turn = 0) {
  const place = new T.Matrix4().makeRotationFromEuler(new T.Euler(lean, turn, 0, 'YXZ')).setPosition(x, y, z);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const petal = ball(r * 0.36, r * 0.09, r * 0.58)
      .rotateX(-0.22)
      .translate(0, 0, r * 0.52)
      .rotateY(a);
    add(petal.applyMatrix4(place), INK.PETAL);
    add(
      ball(r * 0.16, r * 0.1, r * 0.3)
        .translate(0, r * 0.05, r * 0.2)
        .rotateY(a)
        .applyMatrix4(place),
      INK.YOLK,
    );
  }
}
export { ball };
