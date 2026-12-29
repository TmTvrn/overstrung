/** What colour the pieces are. A creature built in code wears a strip of a few colours, so that it is still one mesh and one draw call; a
    small solid thing that there are many of has its colours in its points. */
import * as T from 'three';
import { join } from '../characters/rig.js';

/** A paint box: `paint` is [sRGB, roughness 0..255, metal 0..255 (none, if left out), glow (sRGB, if there is a light on inside)][]. How far
    the light is turned up is each creature's own (rig.material.emissiveIntensity). Returns `part(parent, name, x, y, z, build)`, which makes
    one named part. `build` is handed `add(geometry, colour, dx, dy, dz)`; a colour is its place in the box. */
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

/** One shape out of several, each its own colour. What a copy is coloured comes per copy, so this is what is taken away from it: nothing, where a
    shape has no stain at all. `pieces`: [geometry, THREE.Color] */
export function stained(pieces) {
  let n = 0;
  for (const [g] of pieces) n += g.attributes.position.count;
  const at = new Float32Array(n * 3),
    normal = new Float32Array(n * 3),
    stain = new Float32Array(n * 3),
    index = [];
  let v = 0;
  for (const [g, c] of pieces) {
    const { position: p, normal: m } = g.attributes;
    if (g.index) for (const i of g.index.array) index.push(v + i);
    else for (let i = 0; i < p.count; i++) index.push(v + i);
    at.set(p.array, v * 3);
    normal.set(m.array, v * 3);
    for (let i = 0; i < p.count; i++, v++) {
      stain[v * 3] = 1 - c.r;
      stain[v * 3 + 1] = 1 - c.g;
      stain[v * 3 + 2] = 1 - c.b;
    }
  }
  const whole = new T.BufferGeometry();
  whole.setAttribute('position', new T.BufferAttribute(at, 3));
  whole.setAttribute('normal', new T.BufferAttribute(normal, 3));
  whole.setAttribute('stain', new T.BufferAttribute(stain, 3));
  whole.setIndex(index);
  return whole;
}
