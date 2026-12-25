/** The Dust Bunny: what collects under a piano. Lint, hair and ends of wool, wound round nothing much, that has grown ears.
    Every fibre is modelled, but it is all one mesh, so a floor full of them is a handful of draw calls. */
import * as T from 'three';
import { seededRandom } from '../../shared/random.js';
import { join } from './rig.js';

export const RADIUS = 0.8; // as modelled; the rules say how big each one is

/* sRGB, roughness. None of it is metal. */
const PAINT = [
  [0x6f6488, 240], // lint, in the shade
  [0x9a8db0, 240], // lint
  [0xc9bccf, 235], // lint, where the lamp gets at it
  [0xd8452f, 215], // ends of wool
  [0x27a79c, 215],
  [0xf0b23c, 215],
  [0xf08c98, 200], // felt, inside the ears
  [0xfff4dc, 70], // eyes and teeth
  [0x120d18, 40], // pupils
  [0x6d6480, 245], // soles
];
const [SHADE, LINT, PALE, RED, TEAL, GOLD, PINK, IVORY, BLACK, SOLE] = PAINT.map((_, i) => i);
const strip = (pixel, space = T.NoColorSpace) => {
  const t = new T.DataTexture(new Uint8Array(PAINT.flatMap(pixel)), PAINT.length, 1);
  t.colorSpace = space;
  t.needsUpdate = true;
  return t;
};
const map = strip(([c]) => [c >> 16, (c >> 8) & 255, c & 255, 255], T.SRGBColorSpace),
  rough = strip(([, r]) => [0, r, 0, 255]);
const FLUFF = new T.MeshStandardMaterial({ map, roughnessMap: rough, metalnessMap: rough, metalness: 1 });

const ball = (x, y = x, z = x) =>
  (x < 0.21 ? new T.SphereGeometry(1, 14, 9) : new T.SphereGeometry(1, 20, 13)).scale(x, y, z);

const ALONG = new T.Vector3(),
  SIDE = new T.Vector3();
/** One fibre: a flat thread along `points`, lying on the ball, thick at the root and nothing at the tip. It takes the light as the ball does:
    `out` is the way the ball faces there. That is what makes hundreds of hairs read as something soft. */
function fibre(points, thick, out) {
  const at = [],
    normal = [],
    index = [],
    n = points.length;
  for (let i = 0; i < n; i++) {
    ALONG.subVectors(points[Math.min(n - 1, i + 1)], points[Math.max(0, i - 1)]).normalize();
    SIDE.crossVectors(ALONG, out).setLength(thick * Math.sqrt(1 - i / (n - 1)) + 0.003);
    const { x, y, z } = points[i];
    at.push(x - SIDE.x, y - SIDE.y, z - SIDE.z, x + SIDE.x, y + SIDE.y, z + SIDE.z);
    normal.push(out.x, out.y, out.z, out.x, out.y, out.z);
    if (i === n - 1) break;
    const p = i * 2;
    index.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); // seen from outside...
    index.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); // ...and from under, where it curls over
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(at, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(n * 4), 2));
  g.setIndex(index);
  return g;
}

/** A coat of `many` fibres on an ellipsoid, swept back as if it had been rolling. */
function coat(add, dice, many, [rx, ry, rz], long, thick, bald = () => false) {
  for (let i = 0; i < many; i++) {
    // Evenly over the ball, then nudged, so that it is neither combed nor patchy.
    const y = 1 - (2 * (i + 0.5)) / many,
      a = i * 2.39996 + dice() * 0.5,
      w = Math.sqrt(1 - y * y),
      out = new T.Vector3(Math.cos(a) * w, y, Math.sin(a) * w);
    if (bald(out)) continue;
    // Each lies over sideways and curls back in, so what you see is loops and not points.
    const from = new T.Vector3(out.x * rx, out.y * ry, out.z * rz).multiplyScalar(0.96),
      lie = new T.Vector3(dice() - 0.5, dice() - 0.5, dice() - 0.65).cross(out).normalize(),
      reach = long * (0.55 + dice() * 0.75),
      bend = 1.5 + dice() * 1.4;
    const points = [0, 1, 2, 3].map(k => {
      const t = (k / 3) * bend;
      return from
        .clone()
        .addScaledVector(out, reach * Math.sin(t))
        .addScaledVector(lie, reach * (1 - Math.cos(t)) * 1.1);
    });
    const lit = out.y * 0.6 + dice() * 0.9;
    add(fibre(points, thick, out), lit > 0.75 ? PALE : lit > 0.15 ? LINT : SHADE);
  }
}
/** An end of wool, wound part of the way round and left hanging. */
function wool(add, colour, r, tilt, start, turns) {
  const spin = new T.Euler(tilt, start, tilt * 0.6),
    curve = new T.CatmullRomCurve3(
      Array.from({ length: 9 }, (_, i) => {
        const t = i / 8,
          a = t * turns * Math.PI * 2,
          d = r * (1 + 0.05 * Math.sin(i * 2.1) + 0.5 * Math.max(0, t - 0.82));
        return new T.Vector3(Math.cos(a) * d, 0.07 * Math.sin(i * 1.7), Math.sin(a) * d).applyEuler(spin);
      }),
    );
  add(new T.TubeGeometry(curve, 26, 0.025, 5), colour);
}

function part(parent, name, x, y, z, build) {
  const pieces = [];
  build((g, colour, dx = 0, dy = 0, dz = 0) => {
    g.translate(dx, dy, dz);
    const { uv } = g.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (colour + 0.5) / PAINT.length, 0.5);
    pieces.push({ mesh: { geometry: g }, bone: 0 });
  });
  const mesh = new T.Mesh(join(pieces), FLUFF);
  mesh.name = name;
  mesh.position.set(x, y, z);
  parent.add(mesh);
}

/** It looks along +z and stands on 0. */
export function dustBunny() {
  const scene = new T.Group(),
    dice = seededRandom(5);
  part(scene, 'body', 0, 0.74, 0, add => {
    const size = [0.72, 0.64, 0.74],
      face = new T.Vector3(0, 0.42, 0.9).normalize();
    add(ball(...size), LINT);
    coat(add, dice, 640, size, 0.17, 0.03, out => out.dot(face) > 0.71);
    wool(add, RED, 0.87, 0.95, 0.4, 0.5);
    wool(add, TEAL, 0.87, -0.7, 2.4, 0.5);
    wool(add, GOLD, 0.89, 0.15, 4.1, 0.36);
    const scut = [0.2, 0.2, 0.2];
    const tail = (g, colour) => add(g, colour, 0, 0.12, -0.8);
    tail(ball(...scut), PALE);
    coat((g, c) => tail(g, Math.min(PALE, c + 1)), dice, 90, scut, 0.12, 0.022);
  });
  for (const side of [-1, 1]) {
    part(scene, side < 0 ? 'left' : 'right', side * 0.27, 1.22, -0.08, add => {
      const size = [0.17, 0.52, 0.1];
      add(ball(...size), LINT, 0, 0.44);
      add(ball(0.095, 0.38, 0.05), PINK, 0, 0.45, 0.075);
      coat(
        (g, c) => add(g, c, 0, 0.44),
        dice,
        120,
        size,
        0.075,
        0.02,
        out => out.z > 0.45,
      );
    });
    part(scene, side < 0 ? 'heel' : 'toe', side * 0.4, 0.14, 0.55, add => {
      add(ball(0.23, 0.15, 0.36), PALE);
      add(ball(0.13, 0.05, 0.16), SOLE, 0, -0.09, 0.1);
    });
  }
  part(scene, 'eyes', 0, 1.02, 0.52, add => {
    for (const side of [-1, 1]) {
      const x = side * 0.235;
      add(ball(0.215), IVORY, x);
      add(ball(0.135), BLACK, x * 0.92, 0.075, 0.105);
      add(ball(0.042), IVORY, x * 0.92 - 0.05, 0.175, 0.195);
    }
  });
  part(scene, 'nose', 0, 0.8, 0.74, add => {
    add(ball(0.1, 0.075, 0.08), PINK);
    for (const side of [-1, 1]) {
      add(ball(0.17, 0.13, 0.12), PALE, side * 0.13, -0.1, -0.03);
      add(ball(0.055, 0.095, 0.035), IVORY, side * 0.056, -0.22, 0.05);
    }
  });
  return scene;
}
