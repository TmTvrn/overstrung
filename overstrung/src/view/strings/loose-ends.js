/** Cut ends. Each keeps its hook in the iron; all the tension it held goes into the loose end, which curls, lashes, falls and lies there
 *  until the iron takes it back. The only wire with a memory, so the only wire worked out here instead of on the card. */
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../shared/math.js';
import { EDGES } from '../../shared/arena.js';
import { ENDS, POINTS, RADIUS } from './wire-geometry.js';

const STEP = 1 / 120,
  FALL = 30 * STEP * STEP,
  TIGHTEN = 12, // passes to keep the wire its own length while it lashes
  LYING = 5, // ...and once it is down
  REEL = 1.75, // seconds before it is taken back...
  GONE = 2.35; // ...and when the last of it has gone
export const LIFETIME = GONE;

class Whip {
  constructor() {
    this.p = new Float64Array(POINTS * 3);
    this.was = new Float64Array(POINTS * 3);
    this.age = GONE;
  }
}

export class LooseEnds {
  constructor(rand) {
    this.rand = rand;
    this.all = Array.from({ length: ENDS }, () => new Whip());
    this.points = new Float32Array(POINTS * ENDS * 4);
    const t = new THREE.DataTexture(this.points, POINTS, ENDS, THREE.RGBAFormat, THREE.FloatType);
    t.needsUpdate = true;
    this.picture = { value: t };
    this.next = 0;
  }
  clear() {
    for (const w of this.all) w.age = GONE;
  }
  /** `corners` are the four the wire ran through, `along` how far each is from its hook. The half from `from` to `to` (0..1) comes loose at `to`. */
  add(corners, from, to) {
    const w = this.all[this.next],
      { p, was } = w,
      last = POINTS - 1;
    this.next = (this.next + 1) % ENDS;
    let len = 0;
    for (let i = 0; i < POINTS; i++) {
      place(corners, lerp(from, to, i / last), p, i * 3);
      if (i) len += apart(p, i, i - 1);
    }
    if (len < 0.8) return;
    let dx = p[0] - p[last * 3],
      dz = p[2] - p[last * 3 + 2];
    const l = Math.sqrt(dx * dx + dz * dz) || 1;
    dx /= l;
    dz /= l;
    w.side = this.rand() < 0.5 ? -1 : 1;
    // Mostly sideways and up. Sent straight back along itself it would only crumple.
    const back = clamp(len * 0.9, 5, 14),
      lash = w.side * clamp(len * 1.3, 7, 17),
      hop = 4 + this.rand() * 4;
    for (let i = 0; i < POINTS; i++) {
      const k = (i / last) ** 2 * STEP,
        o = i * 3;
      was[o] = p[o] - (dx * back - dz * lash) * k;
      was[o + 1] = p[o + 1] - hop * k;
      was[o + 2] = p[o + 2] - (dz * back + dx * lash) * k;
    }
    w.len = len;
    w.seg = len / last;
    w.curl = 0.3 + this.rand() * 0.18;
    w.age = w.left = 0;
  }
  step(dt) {
    let any = false;
    for (let row = 0; row < ENDS; row++) {
      const w = this.all[row];
      if (w.age >= GONE) continue;
      any = true;
      w.age += dt;
      for (w.left += dt; w.left >= STEP - 1e-9; w.left -= STEP) this.move(w);
      this.show(w, row);
    }
    if (any) this.picture.value.needsUpdate = true;
  }
  move(w) {
    const { p, was, age } = w,
      pull = smooth((age - REEL) / (GONE - REEL)),
      seg = w.seg * (1 - pull) + 1e-4,
      drag = lerp(0.94, 0.45, smooth((age - 0.55) / 0.5)); // it is heavy: once down it lies where it fell
    for (let o = 3; o < POINTS * 3; o += 3) {
      const f = p[o + 1] < RADIUS * 1.3 ? drag : 0.985,
        vx = (p[o] - was[o]) * f,
        vy = (p[o + 1] - was[o + 1]) * 0.99,
        vz = (p[o + 2] - was[o + 2]) * f;
      was[o] = p[o];
      was[o + 1] = p[o + 1];
      was[o + 2] = p[o + 2];
      p[o] += vx;
      p[o + 1] += vy - FALL;
      p[o + 2] += vz;
    }
    curl(p, (w.side * (w.curl * smooth(age * 5) * seg)) / 0.35);
    for (let n = age > 1.2 ? LYING : TIGHTEN; n--;) hold(p, seg);
    keep(p);
  }
  /** Between two steps, carry on the way it was going, so a fast screen sees no stutter. */
  show(w, row) {
    const k = w.left / STEP,
      { p, was } = w,
      out = this.points;
    for (let i = 0, o = 0, q = row * POINTS * 4; i < POINTS; i++, o += 3, q += 4) {
      const j = i ? k : 0;
      out[q] = p[o] + (p[o] - was[o]) * j;
      out[q + 1] = Math.max(RADIUS, p[o + 1] + (p[o + 1] - was[o + 1]) * j);
      out[q + 2] = p[o + 2] + (p[o + 2] - was[o + 2]) * j;
    }
  }
}

const apart = (p, i, j) => {
  const x = p[i * 3] - p[j * 3],
    y = p[i * 3 + 1] - p[j * 3 + 1],
    z = p[i * 3 + 2] - p[j * 3 + 2];
  return Math.sqrt(x * x + y * y + z * z);
};
/** A share of the way along the line through four corners. */
function place(c, u, out, o) {
  const run = [0, 0, 0].map((_, i) => apart(c, i + 1, i));
  let left = u * (run[0] + run[1] + run[2]),
    i = 0;
  while (i < 2 && left > run[i]) left -= run[i++];
  const t = run[i] > 1e-6 ? left / run[i] : 0;
  for (let a = 0; a < 3; a++) out[o + a] = lerp(c[i * 3 + a], c[i * 3 + 3 + a], t);
}
/** Wound wire remembers the coil it came off: each piece wants to turn a little from the one before. */
function curl(p, c) {
  for (let i = 2, o = 6; i < POINTS; i++, o += 3) {
    const k = (i / POINTS) * c,
      cs = 1 - k * k * 0.5,
      sn = k,
      x = p[o - 3] - p[o - 6],
      z = p[o - 1] - p[o - 4],
      ex = (p[o - 3] + x * cs - z * sn - p[o]) * 0.22,
      ez = (p[o - 1] + x * sn + z * cs - p[o + 2]) * 0.22,
      ey = (2 * p[o - 2] - p[o - 5] - p[o + 1]) * 0.1;
    p[o] += ex;
    p[o + 1] += ey;
    p[o + 2] += ez;
    p[o - 3] -= ex;
    p[o - 2] -= ey;
    p[o - 1] -= ez;
    if (i > 2) {
      p[o - 6] += ex * 0.5;
      p[o - 4] += ez * 0.5;
    }
  }
}
/** Each piece back to its own length. The first point is in the iron and doesn't give. */
function hold(p, seg) {
  for (let i = 1, o = 3; i < POINTS; i++, o += 3) {
    const x = p[o] - p[o - 3],
      y = p[o + 1] - p[o - 2],
      z = p[o + 2] - p[o - 1],
      l = Math.sqrt(x * x + y * y + z * z) || 1e-6,
      e = (l - seg) / l,
      a = i === 1 ? 0 : e * 0.5,
      b = e - a;
    p[o] -= x * b;
    p[o + 1] -= y * b;
    p[o + 2] -= z * b;
    p[o - 3] += x * a;
    p[o - 2] += y * a;
    p[o - 1] += z * a;
  }
}
/** On the boards and inside the rim. */
function keep(p) {
  for (let o = 3; o < POINTS * 3; o += 3) {
    if (p[o + 1] < RADIUS + 0.01) p[o + 1] = RADIUS + 0.01;
    if (p[o] > -11 && p[o] < 7.7 && p[o + 2] > -4.5 && p[o + 2] < 6.8) continue; // nowhere near an edge
    for (const e of EDGES) {
      const d = (p[o] - e.ax) * e.nx + (p[o + 2] - e.az) * e.nz - 0.12;
      if (d < 0) {
        p[o] -= e.nx * d;
        p[o + 2] -= e.nz * d;
      }
    }
  }
}
