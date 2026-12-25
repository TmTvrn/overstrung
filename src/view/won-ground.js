/** Which of the floor is yours, as a small picture the boards' shader reads: how far the shine has come, and how deep inside its own
    piece each spot lies. From the second the shader draws every piece its edge, sharp however small the picture, and a frame that fits. */
import * as THREE from 'three';
import { damp } from '../shared/math.js';

const ACROSS = 256;
const DEEP = 160;
const HALF = [13, 8.125]; // units, from the middle to the picture's edge
const TEXEL = (2 * HALF[0]) / ACROSS;
export const FATHOM = 2.55; // units: deeper than this is all the same
export const SHORE = 0.5; // units past the edge, where depth is less than nothing. An edge is only sharp if both its sides are known
const SPREAD = 34; // units a second: how fast it runs out
const FADE = 7; // a second, once it has got there
const FRONT = 5; // units: how soft its edge is as it goes
const NOTHING = [];

export class WonGround {
  constructor() {
    const size = ACROSS * DEEP;
    this.wanted = new Float32Array(size); // 0 to 1
    this.now = new Float32Array(size);
    this.depth = new Float32Array(size); // units, in from the nearest edge of its piece; outside, below zero
    this.seen = new Float32Array(size);
    this.bytes = new Uint8Array(size * 2);
    this.texture = new THREE.DataTexture(this.bytes, ACROSS, DEEP, THREE.RGFormat);
    this.texture.minFilter = this.texture.magFilter = THREE.LinearFilter;
    this.texture.unpackAlignment = 1;
    this.half = new THREE.Vector2(...HALF);
    this.from = [0, 0];
    this.reset();
  }
  reset() {
    this.last = NOTHING;
    this.moving = false;
    this.contest = 0; // 0 to 1: is this a floor to be won at all
    this.reach = 0;
    for (const a of [this.wanted, this.now, this.bytes]) a.fill(0);
    this.depth.fill(-SHORE);
    this.seen.fill(-SHORE);
    this.texture.needsUpdate = true;
  }
  pose({ claimed, territory, player }, dt) {
    this.contest = damp(this.contest, territory ? 1 : 0, 3, dt);
    const list = (territory && claimed) || NOTHING;
    if (list !== this.last && (list.length || this.last.length)) this.draw(list, player);
    this.last = list;
    if (this.moving) this.spread(dt);
  }
  draw(list, { x, z }) {
    this.moving = true;
    this.reach = 0;
    this.from[0] = x;
    this.from[1] = z;
    this.wanted.fill(0);
    for (const poly of list) this.piece(poly);
    this.join();
  }
  /** The shore of one piece can become part of the next. It starts as bright as the old one where they meet and fades to nothing, all of
      it at once: a step between two neighbouring texels would show along the whole seam. */
  join() {
    const { wanted, now, depth, seen } = this;
    for (let i = 0; i < wanted.length; i++) {
      // A new claim writes depth before the shine reaches it. If the floor
      // clears first, those dark pixels have no fade to finish in spread().
      if (!wanted[i]) {
        if (!now[i] && (seen[i] !== -SHORE || depth[i] !== -SHORE)) {
          seen[i] = depth[i] = -SHORE;
          this.write(i);
        }
        continue;
      }
      if (seen[i] >= 0 || depth[i] < 0) continue;
      now[i] *= Math.max(0, 1 - depth[i] / SHORE);
      seen[i] = depth[i];
      this.write(i);
    }
  }
  write(i) {
    this.bytes[i * 2] = this.now[i] * 255;
    this.bytes[i * 2 + 1] = ((this.seen[i] + SHORE) / (FATHOM + SHORE)) * 255;
  }
  /** One piece of ground, measured from its edges. */
  piece(poly) {
    const past = SHORE / TEXEL;
    let l = ACROSS,
      r = 0,
      t = DEEP,
      b = 0;
    for (const [x, z] of poly) {
      const u = (x + HALF[0]) / TEXEL,
        v = (z + HALF[1]) / TEXEL;
      l = Math.max(0, Math.min(l, Math.floor(u - past)));
      r = Math.min(ACROSS - 1, Math.max(r, Math.ceil(u + past)));
      t = Math.max(0, Math.min(t, Math.floor(v - past)));
      b = Math.min(DEEP - 1, Math.max(b, Math.ceil(v + past)));
    }
    for (let j = t; j <= b; j++) {
      const z = (j + 0.5) * TEXEL - HALF[1];
      for (let n = l; n <= r; n++) {
        const x = (n + 0.5) * TEXEL - HALF[0];
        let inside = false,
          near = 1e9;
        for (let i = 0, k = poly.length - 1; i < poly.length; k = i++) {
          const ax = poly[k][0],
            az = poly[k][1],
            dx = poly[i][0] - ax,
            dz = poly[i][1] - az;
          if (az > z !== az + dz > z && x < ax + (dx * (z - az)) / dz) inside = !inside;
          const along = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))),
            ox = x - ax - dx * along,
            oz = z - az - dz * along;
          near = Math.min(near, ox * ox + oz * oz);
        }
        const d = Math.min(FATHOM, Math.sqrt(near) * (inside ? 1 : -1)),
          at = j * ACROSS + n;
        if (d < -SHORE || (this.wanted[at] && d <= this.depth[at])) continue;
        this.wanted[at] = 1;
        this.depth[at] = d;
      }
    }
  }
  spread(dt) {
    this.reach += SPREAD * dt;
    const { now, wanted, seen, depth, from, reach } = this;
    const k = Math.min(1, FADE * dt);
    let left = reach < 30 + FRONT;
    for (let j = 0, i = 0; j < DEEP; j++) {
      const dz = (j + 0.5) * TEXEL - HALF[1] - from[1];
      for (let n = 0; n < ACROSS; n++, i++) {
        const gap = wanted[i] - now[i],
          sink = depth[i] - seen[i];
        if (!gap && !sink) continue;
        const dx = (n + 0.5) * TEXEL - HALF[0] - from[0];
        const near = (reach - Math.sqrt(dx * dx + dz * dz)) / FRONT;
        if (near <= 0) continue;
        const step = k * Math.min(1, near);
        // Ground cut in two is framed afresh, as smoothly as it was won. On bare boards there is no old frame to move.
        seen[i] = now[i] < 0.02 || Math.abs(sink) < 0.01 ? depth[i] : seen[i] + sink * step;
        if (Math.abs(gap) < 0.01) now[i] = wanted[i];
        else {
          now[i] += gap * step;
          left = true;
        }
        // Ground that has gone back to bare boards forgets how deep it lay, or the next piece beside it is drawn a stray edge.
        if (!now[i] && !wanted[i]) seen[i] = depth[i] = -SHORE;
        if (seen[i] !== depth[i]) left = true;
        this.write(i);
      }
    }
    this.moving = left;
    this.texture.needsUpdate = true;
  }
}
