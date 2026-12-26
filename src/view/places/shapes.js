/** Turned, cut and rolled shapes the places are made of. */
import * as THREE from 'three';
import { stained } from '../effects/chunks.js';

export const col = c => new THREE.Color(c);
export const ball = (sx, sy = sx, sz = sx, parts = 24) =>
  new THREE.SphereGeometry(1, parts, Math.round(parts * 0.7)).scale(sx, sy, sz);
/** Turned on a lathe: [radius, height][], from the bottom up. */
export const turned = (line, parts = 32) =>
  new THREE.LatheGeometry(
    line.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-3), y)),
    parts,
  );
export const rod = (r0, r1, long, parts = 12) => new THREE.CylinderGeometry(r1, r0, long, parts);
export const hoop = (r, thick, parts = 32) => new THREE.TorusGeometry(r, thick, 8, parts);
/** Cut from sheet with a soft edge: `line` is its outline, x and y. */
export function cut(line, thick, soft = 0.05) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(line.map(([x, y]) => new THREE.Vector2(x, y))), {
    depth: thick - soft * 2,
    bevelSegments: 3,
    bevelSize: soft,
    bevelThickness: soft,
    bevelOffset: -soft,
    curveSegments: 8,
  });
  return g.translate(0, 0, -(thick - soft * 2) / 2);
}
export { stained };
