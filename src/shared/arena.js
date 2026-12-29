import { hyp } from './math.js';
import { insidePolygon, nearestOnRing, polygonArea } from './polygon.js';
import { INSTRUMENTS } from './tour.js';
export { KEY, SHARPS } from './instruments/piano.js';

// The fighting floors, one to each place on the tour, seen from above. 1 unit is about a centimetre. x runs right, z runs toward the
// camera, y is up. Their outlines are in instruments/. Each is wound clockwise on screen, and fills about the same share of it. The
// Blender sets are built to these same outlines. Where a wall juts in it makes somewhere to be cornered.
const BERTH = 1.6; // how wide of a corner to walk
const HOME = [0, 3];
const LANDING = [-9, 8, -5, 1.5];

/** `iron`: which of its edges a hook rings on, from and to; the rest are wood. `title`: how far down it the name of a wave is written.
    `print`: is there room for a line of print along the back? `home`: where you stand when a night begins there. `landing`: where
    creatures may come down, x from and to, z from and to. `hook`: a wall doubles back, so that the nearest corner may be the wrong one. `steps`: the notes its strings are cut to, up from D. */
export const FLOORS = Object.fromEntries(
  INSTRUMENTS.flatMap(({ steps, stops }) => stops.map(stop => [stop.id, { ...floor(stop), steps }])),
);
export const HEIGHT = 0.7; // strings and shots all live at this height
// How much larger than their models the characters stand on this floor, so they read from the camera.
export const SIZE = {
  tuner: 1.35,
  shot: 1.35,
  ...Object.assign({}, ...INSTRUMENTS.map(i => i.sizes)),
};
// The game camera. Blender photographs the set from exactly here. Angles in degrees; fov is vertical.
export const CAMERA = { at: [0, 29.04, 24.13], to: [0, 0.7, 0.35], fov: 26, aspect: 16 / 9 };

/** An outline and all that is asked of it. EDGES is the rim, edge by edge: where it starts (ax, az), how it runs (ex, ez; tx, tz for one
    unit of that), and which way is in (nx, nz). */
function floor({ outline, iron = [1, 0], title = 4.9, print = false, home = HOME, landing = LANDING, hook = false }) {
  const edges = outline.map(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length];
    const ex = bx - ax;
    const ez = bz - az;
    const length = hyp(ex, ez);
    return { ax, az, ex, ez, tx: ex / length, tz: ez / length, nx: ez / length, nz: -ex / length, length };
  });
  const [xs, zs] = [0, 1].map(k => outline.map(v => v[k]));
  const convex = edges.every((e, i) => {
    const next = edges[(i + 1) % edges.length];
    return e.ex * next.ez - e.ez * next.ex <= 1e-9;
  });
  edges.forEach((e, i) => (e.iron = i >= iron[0] && i <= iron[1]));
  return {
    outline,
    edges,
    convex,
    area: polygonArea(outline),
    half: Math.max(...xs),
    back: Math.min(...zs),
    near: Math.max(...zs),
    title,
    print,
    home,
    landing,
    posts: convex ? [] : posts(outline, edges),
    hook,
    room: null, // how clear of the walls each square of it is, as far as anybody has asked
    ways: null, // how far it is from any post to any other, once somebody has had to ask
  };
}

/** Where to turn, to get round what juts in: a step off each corner that does, and no two in the same place. */
function posts(outline, edges) {
  const found = [];
  const near = { d: 0.5, x: 0.5, z: 0.5, nx: 0.5, nz: 0.5, i: 0 };
  edges.forEach((e, i) => {
    const last = edges[(i || edges.length) - 1];
    if (last.ex * e.ez - last.ez * e.ex < 0.02) return;
    const nx = last.nx + e.nx;
    const nz = last.nz + e.nz;
    const l = hyp(nx, nz);
    const x = e.ax + (nx / l) * BERTH;
    const z = e.az + (nz / l) * BERTH;
    if (nearestOnRing(x, z, outline, near).d < 1.2 || found.some(p => hyp(p[0] - x, p[1] - z) < 1)) return;
    found.push([x, z]);
  });
  return found;
}

// The floor in use. Games take turns to step, and each says which is its own before it does.
export let FLOOR = FLOORS.soundboard;
export let ARENA = FLOOR.outline;
export let EDGES = FLOOR.edges;
export function useFloor(id) {
  if (FLOOR === FLOORS[id]) return;
  FLOOR = FLOORS[id];
  ARENA = FLOOR.outline;
  EDGES = FLOOR.edges;
}

const inFrom = (e, x, z) => (x - e.ax) * e.nx + (z - e.az) * e.nz;
const RIM = { d: 0.5, x: 0.5, z: 0.5, nx: 0.5, nz: 0.5, i: 0 };

/** The nearest of the rim to a point: which edge (i), how deep inside it the point is (d; less than nothing outside), and the way in from
    there (nx, nz), which at a corner that juts in is straight off the corner. Scratch: read it before you ask again. */
export function rimAt(x, z) {
  if (!FLOOR.convex) return nearestOnRing(x, z, ARENA, RIM);
  RIM.d = Infinity;
  for (let i = 0; i < EDGES.length; i++) {
    const d = inFrom(EDGES[i], x, z);
    if (d >= RIM.d) continue;
    RIM.d = d;
    RIM.i = i;
  }
  RIM.nx = EDGES[RIM.i].nx;
  RIM.nz = EDGES[RIM.i].nz;
  return RIM;
}
export const nearestEdge = (x, z) => EDGES[rimAt(x, z).i];
/** How far a point is inside the rim; less than nothing outside. */
export const depthInside = (x, z) => rimAt(x, z).d;
export const onFloor = (x, z) => insidePolygon(x, z, ARENA);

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

/** Is there nothing but floor between the two? */
export function sees(x, z, tx, tz) {
  if (FLOOR.convex) return true;
  const d = hyp(tx - x, tz - z);
  return d < 0.1 || toRim(x, z, (tx - x) / d, (tz - z) / d) >= d;
}
/** The way to walk from (x,z) to (tx,tz), radians: straight there, or for the best corner to go round. */
export function wayTo(x, z, tx, tz) {
  if (!sees(x, z, tx, tz)) {
    if (FLOOR.hook) return wayRound(x, z, tx, tz);
    let least = Infinity;
    let best = null;
    for (const p of FLOOR.posts) {
      const d = hyp(p[0] - x, p[1] - z);
      const long = d + hyp(p[0] - tx, p[1] - tz) + (sees(p[0], p[1], tx, tz) ? 0 : 8);
      if (d < 0.4 || long >= least || !sees(x, z, p[0], p[1])) continue;
      least = long;
      best = p;
    }
    if (best) [tx, tz] = best;
  }
  return Math.atan2(tz - z, tx - x);
}

/** The same where a wall doubles back on itself, and going for the nearest corner would end at the bottom of the bay: the whole way is looked at. */
function wayRound(x, z, tx, tz) {
  const { posts } = FLOOR;
  const ways = (FLOOR.ways ||= measure(posts));
  const n = posts.length;
  for (let q = 0; q < n; q++)
    LAST[q] = sees(posts[q][0], posts[q][1], tx, tz) ? hyp(posts[q][0] - tx, posts[q][1] - tz) : 1e9;
  let least = 1e9;
  let best = -1;
  for (let i = 0; i < n; i++) {
    const d = hyp(posts[i][0] - x, posts[i][1] - z);
    if (d < 0.4 || d >= least || !sees(x, z, posts[i][0], posts[i][1])) continue;
    for (let q = 0; q < n; q++) {
      const long = d + ways[i * n + q] + LAST[q];
      if (long >= least) continue;
      least = long;
      best = i;
    }
  }
  if (best >= 0) [tx, tz] = posts[best];
  return Math.atan2(tz - z, tx - x);
}
const LAST = new Float64Array(64);
/** From every post to every other, by way of the rest. */
function measure(posts) {
  const n = posts.length;
  const ways = new Float64Array(n * n).fill(1e9);
  posts.forEach(([x, z], i) =>
    posts.forEach(([tx, tz], q) => {
      if (sees(x, z, tx, tz)) ways[i * n + q] = hyp(x - tx, z - tz);
    }),
  );
  for (let by = 0; by < n; by++)
    for (let i = 0; i < n; i++)
      for (let q = 0; q < n; q++) ways[i * n + q] = Math.min(ways[i * n + q], ways[i * n + by] + ways[by * n + q]);
  return ways;
}

/** Push a round body back inside the rim. Returns the edge it was touching (nx, nz point inward), or null. */
export function keepIn(b) {
  // bodies come in many shapes, and reading a number off one costs a little: so once each
  if (!FLOOR.convex) return keepInAlcoves(b);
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

/** Up in the air, only the far walls count: it goes over whatever juts in. */
export function keepOver(b) {
  const { half, back, near } = FLOOR;
  b.x = Math.max(b.r - half, Math.min(half - b.r, b.x));
  b.z = Math.max(back + b.r, Math.min(near - b.r, b.z));
}

/** At least so far from any wall. An outline of eighty corners is a lot to go round for everybody, every tick, and most are nowhere near it: so
    each square unit of floor is measured the first time anybody stands on it. */
const WIDE = 32;
function roomAt(x, z) {
  const room = (FLOOR.room ||= new Float32Array(WIDE * WIDE).fill(NaN));
  const i = Math.floor(x + WIDE / 2);
  const k = Math.floor(z + WIDE / 2);
  if (i < 0 || k < 0 || i >= WIDE || k >= WIDE) return -1;
  const at = i * WIDE + k;
  if (Number.isNaN(room[at]))
    room[at] = nearestOnRing(i - WIDE / 2 + 0.5, k - WIDE / 2 + 0.5, ARENA, RIM).d - HALF_ACROSS;
  return room[at];
}
const HALF_ACROSS = 0.71; // of a square: from its middle to a corner

/** Among walls that jut in, only the nearest is the one you are touching. Out of that, and into the next, a few times at most. */
function keepInAlcoves(b) {
  const { r } = b;
  let { x, z } = b;
  if (roomAt(x, z) > r) return null;
  let hit = null;
  for (let n = 0; n < 4; n++) {
    const e = nearestOnRing(x, z, ARENA, RIM);
    if (e.d >= r - 1e-6) break;
    x = e.x + e.nx * r;
    z = e.z + e.nz * r;
    hit = e;
  }
  if (!hit) return null;
  b.x = x;
  b.z = z;
  return hit;
}
