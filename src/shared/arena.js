import { hyp } from './math.js';

// The fighting floor, seen from above. 1 unit is about a centimetre. x runs right, z runs toward the camera, y is up.
// Convex, wound clockwise on screen. The Blender set is built to this same outline.
export const ARENA = [
  [-11.2, 7],
  [11.2, 7],
  [12, 6.2],
  [12, 1.4],
  [11.5, -0.9],
  [10.2, -3],
  [8, -4.9],
  [5.2, -6.3],
  [2.2, -7],
  [-11.2, -7],
  [-12, -6.2],
  [-12, 6.2],
];
export const HEIGHT = 0.7; // strings and shots all live at this height
// How much larger than their models the characters stand on this floor, so they read from the camera.
export const SIZE = {
  tuner: 1.35,
  bobbin: 1,
  fork: 1,
  bell: 1,
  thimble: 1.3,
  marble: 1.3,
  scissors: 1.3,
  cushion: 1.2,
  bunny: 1,
  moth: 1,
  cymbal: 1,
  key: 1,
  metronome: 1.2,
  shot: 1.35,
};
// The game camera. Blender photographs the set from exactly here. Angles in degrees; fov is vertical.
export const CAMERA = { at: [0, 29.04, 24.13], to: [0, 0.7, 0.35], fov: 26, aspect: 16 / 9 };

/** The rim, edge by edge: where it starts (ax, az), how it runs (ex, ez; tx, tz for one unit of that), and which way is in (nx, nz). */
export const EDGES = ARENA.map(([ax, az], i) => {
  const [bx, bz] = ARENA[(i + 1) % ARENA.length];
  const ex = bx - ax;
  const ez = bz - az;
  const length = hyp(ex, ez);
  const side = -ez * -ax + ex * -az < 0 ? -1 : 1; // the middle of the floor is at the origin
  return {
    ax,
    az,
    ex,
    ez,
    tx: ex / length,
    tz: ez / length,
    nx: (side * -ez) / length,
    nz: (side * ex) / length,
    length,
  };
});

const inFrom = (e, x, z) => (x - e.ax) * e.nx + (z - e.az) * e.nz;

export function nearestEdge(x, z) {
  let best = EDGES[0];
  let least = Infinity;
  for (let i = 0; i < EDGES.length; i++) {
    const d = inFrom(EDGES[i], x, z);
    if (d >= least) continue;
    least = d;
    best = EDGES[i];
  }
  return best;
}
/** How far a point is inside the rim; less than nothing outside. */
export const depthInside = (x, z) => inFrom(nearestEdge(x, z), x, z);

/** How far from (x,z) along the unit direction (dx,dz) to the rim. */
export function toRim(x, z, dx, dz) {
  let best = 1e9;
  for (let i = 0; i < EDGES.length; i++) {
    const { ax, az, ex, ez } = EDGES[i];
    const den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((ax - x) * ez - (az - z) * ex) / den;
    const u = ((ax - x) * dz - (az - z) * dx) / den;
    if (t > 1e-6 && u >= -1e-6 && u <= 1 + 1e-6 && t < best) best = t;
  }
  return best;
}

/** Push a round body back inside the rim. Returns the edge it was touching (nx, nz point inward), or null. */
export function keepIn(b) {
  // bodies come in many shapes, and reading a number off one costs a little: so once each
  const { r } = b;
  let { x, z } = b;
  let hit = null;
  for (let i = 0; i < EDGES.length; i++) {
    const e = EDGES[i];
    const d = (x - e.ax) * e.nx + (z - e.az) * e.nz;
    if (d >= r) continue;
    x += e.nx * (r - d);
    z += e.nz * (r - d);
    hit = e;
  }
  if (!hit) return null;
  b.x = x;
  b.z = z;
  return hit;
}
