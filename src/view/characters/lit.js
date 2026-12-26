/** Things with a light on inside. A paint box as in soft.js, where a colour may also say what it glows with, and how the light is turned up is
    each creature's own (rig.material.emissiveIntensity). And the few shapes that electrical things are made of. */
import * as T from 'three';
import { ball, paintBox } from './soft.js';

const ACROSS = Math.PI / 2;
/** `paint`: [sRGB, roughness, metal, glow (sRGB, or nothing)][] */
export function litBox(paint) {
  const part = paintBox(paint),
    glow = new T.DataTexture(
      new Uint8Array(paint.flatMap(([, , , c = 0]) => [c >> 16, (c >> 8) & 255, c & 255, 255])),
      paint.length,
      1,
    );
  glow.colorSpace = T.SRGBColorSpace;
  glow.needsUpdate = true;
  return (...of) => {
    const mesh = part(...of);
    mesh.material.emissiveMap = glow;
    return mesh;
  };
}

/** Upright, unless it is turned: a tin, a peg, a knob. */
export const tin = (r, h, r1 = r, sides = 20) => new T.CylinderGeometry(r1, r, h, sides);
/** Lying along z. */
export const pipe = (r, h, r1 = r, sides = 20) => new T.CylinderGeometry(r1, r, h, sides).rotateX(ACROSS);
/** Flat on the floor. */
export const hoop = (r, wire, sides = 28) => new T.TorusGeometry(r, wire, 8, sides).rotateX(ACROSS);
/** Turned on a lathe: [radius, height][], from the top down. */
export const turned = (line, sides = 28) =>
  new T.LatheGeometry(
    line.map(([r, y]) => new T.Vector2(Math.max(r, 1e-3), y)).reverse(), // three wants it from the bottom up
    sides,
  );
/** A box with its corners taken off. */
export function block(w, h, d, soft = 0.12) {
  const x = w / 2 - soft,
    z = d / 2 - soft,
    shape = new T.Shape();
  shape.moveTo(-x, -z - soft);
  shape.lineTo(x, -z - soft);
  shape.absarc(x, -z, soft, -ACROSS, 0);
  shape.lineTo(x + soft, z);
  shape.absarc(x, z, soft, 0, ACROSS);
  shape.lineTo(-x, z + soft);
  shape.absarc(-x, z, soft, ACROSS, Math.PI);
  shape.lineTo(-x - soft, -z);
  shape.absarc(-x, -z, soft, Math.PI, Math.PI * 1.5);
  const lip = Math.min(soft * 0.7, h / 3),
    g = new T.ExtrudeGeometry(shape, {
      depth: h - lip * 2,
      bevelSize: lip,
      bevelOffset: -lip,
      bevelThickness: lip,
      bevelSegments: 2,
      curveSegments: 4,
    });
  g.translate(0, 0, -(h - lip * 2) / 2).rotateX(ACROSS);
  return indexed(g);
}
/** The rig joins indexed geometry only. */
export function indexed(g) {
  if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  return g;
}
/** A pair of eyes looking a little up, as everybody down here does. `at`: half the way between them. */
export function eyes(add, white, black, r, at, y = 0, z = 0) {
  for (const side of [-1, 1]) {
    const x = side * at;
    add(ball(r), white, x, y, z);
    add(ball(r * 0.6, r * 0.62, r * 0.5), black, x * 0.93, y + r * 0.34, z + r * 0.56);
    add(ball(r * 0.2), white, x * 0.93 - r * 0.2, y + r * 0.72, z + r * 0.86);
  }
}
