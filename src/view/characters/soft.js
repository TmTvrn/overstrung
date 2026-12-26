/** Soft things made of nothing but geometry: balls of fluff, fibre by fibre, painted from a strip of a few colours, so that each creature is
    still one mesh and one draw call. For creatures built in code and not in Blender. */
import * as T from 'three';
import { join } from './rig.js';

export const ball = (x, y = x, z = x) =>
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

/** A coat of `many` fibres on an ellipsoid, swept back as if it had been rolling. The three colours run from shade to light. */
export function coat(add, dice, many, [rx, ry, rz], long, thick, [shade, mid, pale], bald = () => false) {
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
    add(fibre(points, thick, out), lit > 0.75 ? pale : lit > 0.15 ? mid : shade);
  }
}
/** The same strip of colours with some of them changed, for one of a kind that stands out: { place in the box: sRGB }. Made once for each
    set of changes, and shared. */
const REPAINTED = new WeakMap();
export function repainted(map, changes) {
  let done = REPAINTED.get(changes);
  if (done) return done;
  const data = map.image.data.slice();
  for (const i in changes) {
    data[i * 4] = changes[i] >> 16;
    data[i * 4 + 1] = (changes[i] >> 8) & 255;
    data[i * 4 + 2] = changes[i] & 255;
  }
  done = new T.DataTexture(data, map.image.width, 1);
  done.colorSpace = map.colorSpace;
  done.needsUpdate = true;
  REPAINTED.set(changes, done);
  return done;
}
/** A paint box: `paint` is [sRGB, roughness 0..255, metal 0..255 (none, if left out), glow (an sRGB of its own light, if it has any)][]. Returns `part(parent, name, x, y, z, build)`, which makes one
    named part. `build` is handed `add(geometry, colour, dx, dy, dz)`; a colour is its place in the box. */
export function paintBox(paint) {
  const strip = (pixel, space = T.NoColorSpace) => {
    const t = new T.DataTexture(new Uint8Array(paint.flatMap(pixel)), paint.length, 1);
    t.colorSpace = space;
    t.needsUpdate = true;
    return t;
  };
  const map = strip(([c]) => [c >> 16, (c >> 8) & 255, c & 255, 255], T.SRGBColorSpace),
    rough = strip(([, r, metal = 0]) => [0, r, metal, 255]),
    material = new T.MeshStandardMaterial({ map, roughnessMap: rough, metalnessMap: rough, metalness: 1 });
  if (paint.some(([, , , glow]) => glow))
    material.emissiveMap = strip(
      ([, , , glow = 0]) => [glow >> 16, (glow >> 8) & 255, glow & 255, 255],
      T.SRGBColorSpace,
    );
  return (parent, name, x, y, z, build) => {
    const pieces = [];
    build((g, colour, dx = 0, dy = 0, dz = 0) => {
      g.translate(dx, dy, dz);
      const { uv } = g.attributes;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (colour + 0.5) / paint.length, 0.5);
      pieces.push({ mesh: { geometry: g }, bone: 0 });
    });
    const mesh = new T.Mesh(join(pieces), material);
    mesh.name = name;
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
}
