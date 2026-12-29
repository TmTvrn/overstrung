/** A coat for a creature, fibre by fibre. */
import * as T from 'three';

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
