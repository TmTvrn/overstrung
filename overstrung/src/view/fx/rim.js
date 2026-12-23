/** The outline of the floor as inward-facing edges, for everything that bounces off it or stops at it. */
import { ARENA } from '../../sim/arena.js';

/** Each edge: a point on it, its inward normal, its direction and its length. */
export const EDGES = ARENA.map((a, i) => {
  const b = ARENA[(i + 1) % ARENA.length],
    x = b[0] - a[0],
    z = b[1] - a[1],
    l = Math.sqrt(x * x + z * z),
    side = (z * a[0] - x * a[1]) / l > 0 ? -1 : 1; // the middle of the floor is at the origin
  return { x: a[0], z: a[1], nx: (side * z) / l, nz: (-side * x) / l, tx: x / l, tz: z / l, l };
});

/** How far a point is from the nearest edge; less than nothing outside. */
export function within(x, z) {
  let least = 1e9;
  for (const e of EDGES) least = Math.min(least, (x - e.x) * e.nx + (z - e.z) * e.nz);
  return least;
}

/** How far from a point, along a unit direction, to the rim. */
export function toRim(x, z, dx, dz) {
  let best = 60;
  for (const e of EDGES) {
    const d = dx * e.nx + dz * e.nz;
    if (d < -1e-6) best = Math.min(best, Math.max(0, -((x - e.x) * e.nx + (z - e.z) * e.nz) / d));
  }
  return best;
}
