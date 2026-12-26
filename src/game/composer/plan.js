// The one hard thing to see: from where, and which way, a single wire would shut somebody in.
import { ARENA, onFloor, rimAt } from '../../shared/arena.js';
import { hyp } from '../../shared/math.js';
import { createPocket, cutBeyond } from '../../shared/pocket.js';
import { insidePolygon, polygonArea } from '../../sim/geometry.js';
import { closesOff, nearestOnString } from '../../sim/strings/wire.js';
import { ENEMIES } from '../../sim/enemies/registry.js';
import { TUNE } from '../../sim/tuning.js';

const POCKET = createPocket();
const TURNS = 24;

/** Everybody in `marks` by one wire, as things stand, or null: { x, z, a, area, cost }. `near`: how far they would walk for it.
    A mark is anything with x, z and r. `clear`: the same, for where no wire is wanted. */
export function plan(h, marks, { near = 8, most = TUNE.tuned - 3, clear = [], way } = {}) {
  const p = h.me;
  const { W } = h;
  const [first] = marks;
  const wires = W.strings.filter(s => s.mode === 'set' && !s.old);
  // One more than you may have, and the oldest goes: no use planning on it.
  const kept = W.strings.filter(s => closesOff(s) && (wires.length < TUNE.most || s !== wires[0]));
  let poly = ARENA;
  for (const s of kept) {
    const x = (s.a[0] + s.b[0]) / 2;
    const z = (s.a[1] + s.b[1]) / 2;
    const c = (s.a[1] - s.b[1]) / s.L;
    const n = (s.b[0] - s.a[0]) / s.L;
    const side = (first.x - x) * c + (first.z - z) * n > 0 ? 1 : -1;
    poly = cutBeyond(poly, x, z, c * side, n * side, POCKET).poly.map(v => v.slice());
  }
  const bodies = W.enemies.filter(f => !f.dead && !ENEMIES[f.kind].fixed);
  let best = null;
  const weigh = (x, z, a) => {
    const c = Math.cos(a);
    const n = Math.sin(a);
    if (marks.some(f => (f.x - x) * c + (f.z - z) * n < f.r * 0.6 + 0.2)) return;
    if (bodies.some(f => Math.abs((f.x - x) * c + (f.z - z) * n) < f.r * 0.6 + 0.2)) return;
    if (clear.some(o => Math.abs((o.x - x) * c + (o.z - z) * n) < o.r)) return;
    const { poly: left, cut } = cutBeyond(poly, x, z, c, n, POCKET);
    if (!cut) return;
    const area = polygonArea(left);
    if (area >= most || marks.some(f => !insidePolygon(f.x, f.z, left))) return;
    const cost = hyp(x - p.x, z - p.z) + area / 40;
    if (!best || cost < best.cost) best = { x, z, a, area, cost };
  };
  const free = (x, z) =>
    onFloor(x, z) &&
    rimAt(x, z).d > p.r + 0.02 &&
    !wires.some(s => nearestOnString(x, z, s).d < TUNE.grab + 0.2) &&
    !bodies.some(f => hyp(f.x - x, f.z - z) < f.r + p.r + 0.3);
  const about = (x, z) => {
    for (let i = 0; i < TURNS; i++) weigh(x, z, (i / TURNS) * 2 * Math.PI);
  };
  if (!wires.some(s => nearestOnString(p.x, p.z, s).d < TUNE.grab + 0.2)) {
    if (way !== undefined) for (let i = -3; i < 4; i++) weigh(p.x, p.z, way + i * 0.05);
    about(p.x, p.z);
  }
  for (let ring = 0.7; ring <= near; ring += 0.7)
    for (let k = 0; k < 6 + ring * 3; k++) {
      const b = (k / (6 + ring * 3)) * 2 * Math.PI;
      const x = p.x + Math.cos(b) * ring;
      const z = p.z + Math.sin(b) * ring;
      if (free(x, z)) about(x, z);
    }
  // and close up, looking at them
  for (let k = 0; near && k < TURNS; k++)
    for (let d = 1; d < 4.5; d += 0.2) {
      const b = (k / TURNS) * 2 * Math.PI;
      const x = first.x + Math.cos(b) * d;
      const z = first.z + Math.sin(b) * d;
      if (hyp(x - p.x, z - p.z) <= near && free(x, z)) weigh(x, z, b + Math.PI);
    }
  return best;
}

/** Goes and does it. True if they were all still there when it closed; or, if it was to stand `empty`, that it stands. */
export function* shut(h, marks, options) {
  const some = () => (typeof marks === 'function' ? marks() : marks).filter(f => !f.dead);
  for (let go = 0; go < 6; go++) {
    if (!some().length) return true;
    const way = plan(h, some(), options);
    if (!way) return false;
    if (hyp(h.me.x - way.x, h.me.z - way.z) > 0.3) {
      yield* h.walk(way.x, way.z, options?.empty ? 0.15 : 0.25, options?.empty ? 2 : 0.5);
      if (hyp(h.me.x - way.x, h.me.z - way.z) > 0.6) continue;
    }
    if (!some().length) return true; // the last one rang while they were on their way
    const again = plan(h, some(), { ...options, near: 0, way: way.a, clear: [] });
    if (!again && !options?.empty) continue;
    yield* h.lay((again || way).a);
    if (options?.empty) return true;
    yield;
    yield;
    if (!some().length) return true;
  }
  return false;
}
