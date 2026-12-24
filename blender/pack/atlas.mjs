/** Lays each model's surface out again in a smaller picture, giving the room to what the camera can see. */
import { View, cross, dot, sub, unit } from './raster.mjs';

export const CELL = 4; // packing works in cells of this many texels
const GUTTER = 3, // texels of bleed kept round every island, so three mip levels stay clean
  DENSITY = 100; // pixels a unit when looking for what can be seen

const turned = (v, q) => {
  const [x, y, z, w] = q,
    t = cross([x, y, z], v).map(k => 2 * k),
    u = cross([x, y, z], t);
  return [v[0] + w * t[0] + u[0], v[1] + w * t[1] + u[1], v[2] + w * t[2] + u[2]];
};
/** Where a point of one part stands on the whole model. `pose` turns parts further, as { name: [axis, angle] }. */
export function toModel(parts, part, v, pose = {}) {
  for (let p = part; p; p = parts[p.parent]) {
    if (pose[p.name]) {
      const [axis, angle] = pose[p.name],
        s = Math.sin(angle / 2);
      v = turned(v, [...axis.map(a => a * s), Math.cos(angle / 2)]);
    }
    v = turned(v, p.r).map((k, i) => k + p.t[i]);
  }
  return v;
}

/** Patches of surface that hang together in the old picture. */
export function islands(parts) {
  const all = [];
  for (const part of parts) {
    if (!part.mesh) continue;
    const { uv, index, position } = part.mesh,
      up = new Map(),
      find = k => {
        while (up.get(k) !== k) k = up.get(k);
        return k;
      },
      key = i => `${Math.round(uv[i * 2] * 16384)},${Math.round(uv[i * 2 + 1] * 16384)}`;
    for (let i = 0; i < index.length; i += 3) {
      const k = [0, 1, 2].map(n => key(index[i + n]));
      for (const q of k) if (!up.has(q)) up.set(q, q);
      up.set(find(k[1]), find(k[0]));
      up.set(find(k[2]), find(k[0]));
    }
    const mine = new Map();
    for (let i = 0; i < index.length; i += 3) {
      const root = find(key(index[i]));
      let isle = mine.get(root);
      if (!isle) {
        mine.set(root, (isle = { part, faces: [], area: 0, seen: 0, lo: [1, 1], hi: [0, 0] }));
        all.push(isle);
      }
      isle.faces.push(i);
      const [a, b, c] = [0, 1, 2].map(n => index[i + n]),
        P = [a, b, c].map(n => position.subarray(n * 3, n * 3 + 3)),
        U = [a, b, c].map(n => uv.subarray(n * 2, n * 2 + 2));
      isle.area += Math.hypot(...cross(sub(P[1], P[0]), sub(P[2], P[0]))) / 2;
      for (const u of U)
        for (const k of [0, 1]) {
          isle.lo[k] = Math.min(isle.lo[k], u[k]);
          isle.hi[k] = Math.max(isle.hi[k], u[k]);
        }
    }
  }
  return all;
}

/** Looks at the model from every side the game shows, and notes the largest share of each island ever seen. */
export function look(parts, isles, { yaws, tilts = [0.87], poses = [{}] }) {
  const view = new View(1100, 1100);
  for (const pose of poses) {
    const world = new Map();
    for (const p of parts) {
      if (!p.mesh) continue;
      const at = [];
      for (let i = 0; i < p.mesh.position.length; i += 3)
        at.push(toModel(parts, p, [...p.mesh.position.subarray(i, i + 3)], pose));
      world.set(p, at);
    }
    for (const tilt of tilts)
      for (const yaw of yaws) {
        // Orthographic is near enough: the camera is thirty units off and the models are two to seven tall.
        const back = [Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt)],
          right = unit(cross([0, 1, 0], back)),
          up = cross(back, right);
        view.clear();
        isles.forEach((isle, n) => {
          const at = world.get(isle.part),
            { index } = isle.part.mesh;
          for (const f of isle.faces)
            view.triangle(
              ...[0, 1, 2].map(k => {
                const v = at[index[f + k]];
                return [550 + dot(v, right) * DENSITY, 700 - dot(v, up) * DENSITY, -dot(v, back)];
              }),
              n,
            );
        });
        const count = new Uint32Array(isles.length);
        for (const n of view.id) if (n >= 0) count[n]++;
        isles.forEach((isle, n) => (isle.seen = Math.max(isle.seen, count[n] / (isle.area * DENSITY ** 2 + 1))));
      }
  }
}

/** The cells an island needs at a given scale, gutter included, as rows of bits. */
function footprint(isle, scale) {
  const { uv, index } = isle.part.mesh,
    w = Math.ceil(((isle.hi[0] - isle.lo[0]) * scale + 2 * GUTTER) / CELL) + 1,
    h = Math.ceil(((isle.hi[1] - isle.lo[1]) * scale + 2 * GUTTER) / CELL) + 1,
    on = new Uint8Array(w * h),
    at = i => [
      ((uv[i * 2] - isle.lo[0]) * scale + GUTTER) / CELL,
      ((uv[i * 2 + 1] - isle.lo[1]) * scale + GUTTER) / CELL,
    ],
    reach = GUTTER / CELL + 0.5;
  for (const f of isle.faces) {
    const T = [0, 1, 2].map(k => at(index[f + k])),
      x0 = Math.max(0, Math.floor(Math.min(...T.map(t => t[0])) - reach)),
      x1 = Math.min(w - 1, Math.floor(Math.max(...T.map(t => t[0])) + reach)),
      y0 = Math.max(0, Math.floor(Math.min(...T.map(t => t[1])) - reach)),
      y1 = Math.min(h - 1, Math.floor(Math.max(...T.map(t => t[1])) + reach));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) if (!on[y * w + x] && near(T, x + 0.5, y + 0.5) <= reach + 0.21) on[y * w + x] = 1;
  }
  return { w, h, on, cells: on.reduce((a, b) => a + b, 0) };
}
function near(T, x, y) {
  let inside = 0,
    best = Infinity;
  for (let i = 0; i < 3; i++) {
    const a = T[i],
      b = T[(i + 1) % 3],
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      k = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(a[0] + dx * k - x, a[1] + dy * k - y));
    inside += Math.sign(dx * (y - a[1]) - dy * (x - a[0]));
  }
  return Math.abs(inside) === 3 ? 0 : best;
}

function place(isles, size, k) {
  const n = size / CELL,
    full = new Uint8Array(n * n),
    order = isles.map(isle => ({ isle, scale: isle.want * k })).map(o => ({ ...o, print: footprint(o.isle, o.scale) }));
  if (order.reduce((a, o) => a + o.print.cells, 0) > n * n) return null;
  order.sort((a, b) => b.print.cells - a.print.cells);
  const free = new Uint16Array(n).fill(0); // the first cell in each row that might be empty
  for (const o of order) {
    const { w, h, on } = o.print,
      cells = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on[y * w + x]) cells.push(x, y);
    let done = false;
    for (let Y = 0; Y <= n - h && !done; Y++)
      seek: for (let X = Math.max(0, free[Y] - w); X <= n - w; X++) {
        for (let i = 0; i < cells.length; i += 2) if (full[(Y + cells[i + 1]) * n + X + cells[i]]) continue seek;
        for (let i = 0; i < cells.length; i += 2) full[(Y + cells[i + 1]) * n + X + cells[i]] = 1;
        o.cell = [X, Y];
        o.x = X * CELL + GUTTER;
        o.y = Y * CELL + GUTTER;
        for (let y = Y; y < Y + h; y++) while (free[y] < n && full[y * n + free[y]]) free[y]++;
        done = true;
        break;
      }
    if (!done) return null;
  }
  return { order, used: full.reduce((a, b) => a + b, 0) / (n * n) };
}

/**
 * Finds the largest scale at which every island fits a square of `size` texels. An island never seen keeps `hidden` of
 * its share: it shows for a moment when the thing is knocked over. Nothing is turned, so tangent-space normals stay true.
 */
export function pack(isles, size, hidden = 0.35) {
  for (const isle of isles) {
    // Sizes stay in the proportions of the bake, where small lettering was already given extra room.
    isle.want = isle.seen > 0.04 ? 1 : hidden + (1 - hidden) * (isle.seen / 0.04);
  }
  let lo = 0,
    hi = size * 1.6,
    best = null;
  for (let i = 0; i < 12; i++) {
    const k = i ? (lo + hi) / 2 : hi,
      fit = place(isles, size, k);
    if (fit) {
      best = { ...fit, k };
      lo = k;
      if (!i) break;
    } else hi = k;
  }
  // Move every vertex to its new place. Islands don't share vertices once split by UV, so each is moved once.
  for (const { isle, scale, x, y } of best.order) {
    const { uv, index } = isle.part.mesh,
      moved = (isle.part.mesh.moved ||= new Float32Array(uv.length));
    for (const f of isle.faces)
      for (let k = 0; k < 3; k++) {
        const i = index[f + k];
        moved[i * 2] = ((uv[i * 2] - isle.lo[0]) * scale + x) / size;
        moved[i * 2 + 1] = ((uv[i * 2 + 1] - isle.lo[1]) * scale + y) / size;
      }
  }
  return best;
}
