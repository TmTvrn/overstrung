// Small flat geometry. Points are [x, z].
// Whatever has more than one number to give back writes it into a scratch object, so asking costs nothing: read it before you ask again.
import { clamp, hyp } from '../shared/math.js';

export { polygonArea, insidePolygon } from '../shared/polygon.js';

/** A nearest point on a segment: how far, how far along (0..1), where, and which side of it you asked from. */
export const createSpot = () => ({ d: 0.5, t: 0.5, x: 0.5, z: 0.5, side: 1 });
const NEAR = createSpot();
/** Nearest point to (x,z) on the segment a-b. */
export function nearestOnSegment(x, z, a, b, out = NEAR) {
  const ex = b[0] - a[0];
  const ez = b[1] - a[1];
  const L2 = ex * ex + ez * ez || 1e-9;
  const t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / L2, 0, 1);
  out.t = t;
  out.x = a[0] + ex * t;
  out.z = a[1] + ez * t;
  out.d = hyp(x - out.x, z - out.z);
  out.side = sideOf(x, z, a, b);
  return out;
}
/** Which side of the line a-b: 1 or -1. */
export const sideOf = (x, z, a, b) => ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0 ? -1 : 1);

const CROSS = [0.5, 0.5];
/** Where the segments a-b and c-d cross, or null. */
export function segmentCrossing(a, b, c, d) {
  const rx = b[0] - a[0];
  const rz = b[1] - a[1];
  const sx = d[0] - c[0];
  const sz = d[1] - c[1];
  const k = rx * sz - rz * sx;
  if (Math.abs(k) < 1e-9) return null;
  const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / k;
  const u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / k;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  CROSS[0] = a[0] + rx * t;
  CROSS[1] = a[1] + rz * t;
  return CROSS;
}
