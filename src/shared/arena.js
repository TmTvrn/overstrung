import { hyp } from './math.js';
import { insidePolygon, nearestOnRing, polygonArea } from './polygon.js';

// The fighting floors, one to each place in the piano, seen from above. 1 unit is about a centimetre. x runs right, z runs toward the
// camera, y is up. Each is wound clockwise on screen, and fills about the same share of it. The Blender sets are built to these same
// outlines. Where a wall juts in it makes somewhere to be cornered: no such corner is larger than a trap, so one string shuts it.
const GRAND = [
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

const BERTH = 1.6; // how wide of a corner to walk
const round = v => Math.round(v * 1000) / 1000; // the same numbers on every machine
const mirrored = half => [...half, ...half.toReversed().map(([x, z]) => [round(-x), z])];
/** Points at `n` even steps from 0 to 1, both ends included. */
const curve = (n, at) => Array.from({ length: n + 1 }, (_, i) => at(i / n).map(round));

/** Two arches with a pillar between them, for the hammers to stand round. */
function arcade() {
  const [pillar, wide, spring, tall] = [1.35, 5.55, -1.7, 5.8];
  const full = v => Math.sign(v) * Math.abs(v) ** 0.84; // a squarer arch than half a circle
  const arch = curve(15, t => [
    pillar + wide + wide * full(Math.cos(t * Math.PI)),
    spring - tall * full(Math.sin(t * Math.PI)),
  ]);
  const tip = curve(3, t => [pillar * Math.cos((t * Math.PI) / 2), spring + pillar * Math.sin((t * Math.PI) / 2)]);
  const right = [[11.7, 7], [12.45, 6.25], ...arch, ...tip.slice(1, -1)];
  return [
    [-11.7, 7],
    ...right,
    [0, spring + pillar],
    ...right
      .slice(1)
      .toReversed()
      .map(([x, z]) => [-x, z]),
  ];
}

/** Where the black keys are, on white ones as wide as KEY: two together, a gap, and the first of three. The rest are off the end. */
export const KEY = 5.12;
export const SHARPS = [-1.5, -0.5, 1.5].map(k => k * KEY);
/** One long run of white keys, and the black ones reaching in over them. */
function keyboard() {
  const [half, tip, back] = [1.15, -2.7, -6.7];
  const sharps = SHARPS.toReversed().flatMap(x => [
    [x + half, back],
    [x + half, tip - 0.35],
    [x + half - 0.35, tip],
    [x - half + 0.35, tip],
    [x - half, tip - 0.35],
    [x - half, back],
  ]);
  const ends = [
    [-12.2, 6.9],
    [12.2, 6.9],
    [12.8, 6.3],
    [12.8, -6.1],
    [12.2, back],
  ];
  return [...ends, ...sharps.map(v => v.map(round)), [-12.2, back], [-12.8, -6.1], [-12.8, 6.3]];
}

/** An hourglass: two rooms and a throat. */
function hourglass() {
  const [wide, deep, neck] = [12.6, 7.15, 5.6];
  const waist = curve(12, t => [neck * (1 - 2 * t), deep - 2.1 * (1 + Math.cos((2 * t - 1) * Math.PI))]);
  const near = waist.toReversed();
  const corner = [
    [11.4, deep],
    [12.25, 6.8],
    [wide, 5.95],
  ];
  const right = [...corner, ...corner.toReversed().map(([x, z]) => [x, -z])];
  return [...near, ...right, ...waist.map(([x, z]) => [x, -z]), ...right.toReversed().map(([x, z]) => [-x, z])];
}

/** A stage: wide at the curtain, with a round front reaching out among the seats. */
function thrust() {
  const front = curve(7, t => [8.35 * Math.sin((t * Math.PI) / 2), 3.4 + 4 * Math.cos((t * Math.PI) / 2)]);
  const wing = [
    [8.45, 2.6],
    [8.8, 1.95],
    [9.45, 1.55],
    [11.9, 0.95],
    [12.5, 0.5],
    [12.7, -0.2],
    [12.7, -6.5],
    [12, -7.2],
  ];
  const right = [...front.slice(1), ...wing];
  return [front[0], ...right, ...right.toReversed().map(([x, z]) => [-x, z])];
}

/** `iron`: which of its edges a hook rings on, from and to; the rest are wood. `title`: how far down it the name of a wave is written.
    `print`: is there room for a line of print along the back? */
export const FLOORS = {
  soundboard: { ...floor(GRAND, [2, 7]), print: true },
  hammers: floor(arcade()),
  keys: floor(keyboard()),
  pedals: { ...floor(hourglass(), [0, 99]), title: 2.5 },
  concert: { ...floor(thrust(), [0, 99]), print: true },
};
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
  mother: 1,
  key: 1,
  metronome: 1.2,
  shot: 1.35,
};
// The game camera. Blender photographs the set from exactly here. Angles in degrees; fov is vertical.
export const CAMERA = { at: [0, 29.04, 24.13], to: [0, 0.7, 0.35], fov: 26, aspect: 16 / 9 };

/** An outline and all that is asked of it. EDGES is the rim, edge by edge: where it starts (ax, az), how it runs (ex, ez; tx, tz for one
    unit of that), and which way is in (nx, nz). */
function floor(outline, iron = [1, 0]) {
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
    title: 4.9,
    print: false,
    posts: convex ? [] : posts(outline, edges),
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

/** Among walls that jut in, only the nearest is the one you are touching. Out of that, and into the next, a few times at most. */
function keepInAlcoves(b) {
  const { r } = b;
  let { x, z } = b;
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
