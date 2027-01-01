/** Seats for a held load: along the wire you can see, from the crook outward on both legs, and the slide from where a ball landed to its seat. */
import { keepIn } from '../../shared/arena.js';
import { clamp, hyp } from '../../shared/math.js';
import { RADIUS } from './wire-geometry.js';

export const FIRST = 6; // units a second along the wire as it lands,
const ROBOT = 0.72,
  GAIN = 220, // how fast that grows,
  MOST = 30, // and where it stops
  STEP = 0.04,
  // the marble is the biggest thing you hold, and you are tall: it keeps this much further off, along the wire and round you
  ALONG = 1.4,
  ROUND = 0.5,
  ROWS = 4,
  MANY = 24;
export const CLOSE = 0.15; // a seat that moved less than this has only moved with the wire

export class Seating {
  constructor() {
    this.line = []; // one string's load, from the a end to the b end
    this.spot = { x: 0.5, z: 0.5, r: 0.5, inx: 0.5, inz: 0.5 };
    this.wire = { ax: 0, az: 0, mx: 0, mz: 0, nx: 0, nz: 0, bx: 0, bz: 0, flat: 0, dirx: 0, dirz: 0 };
    this.placed = new Float32Array(MANY * 3);
    this.count = 0;
  }

  /** The drawn wire of a held string: end, hand, hand, end. */
  lie(s, strings) {
    const q = strings.live.get(s.id);
    if (!q) return false;
    const p = q.last,
      w = this.wire;
    w.ax = p[0];
    w.az = p[2];
    w.mx = p[3];
    w.mz = p[5];
    w.nx = p[6];
    w.nz = p[8];
    w.bx = p[9];
    w.bz = p[11];
    w.flat = hyp(w.nx - w.mx, w.nz - w.mz);
    w.dirx = s.dir[0];
    w.dirz = s.dir[1];
    return w.flat > 0.01;
  }

  /** Where `s` along leg `side` is, `h` off the wire toward the way it will be thrown. Below nothing, `s` runs along the flat. */
  point(side, s, h, you, r) {
    const w = this.wire,
      out = this.spot,
      fx = side < 0 ? w.mx : w.nx,
      fz = side < 0 ? w.mz : w.nz;
    let tx, tz;
    if (s < 0) {
      tx = fx - (side < 0 ? w.nx : w.mx);
      tz = fz - (side < 0 ? w.nz : w.mz);
    } else {
      tx = (side < 0 ? w.ax : w.bx) - fx;
      tz = (side < 0 ? w.az : w.bz) - fz;
    }
    const l = Math.sqrt(tx * tx + tz * tz) || 1;
    tx /= l;
    tz /= l;
    let px = -tz,
      pz = tx;
    if (px * w.dirx + pz * w.dirz < 0) {
      px = -px;
      pz = -pz;
    }
    out.inx = px;
    out.inz = pz;
    out.x = fx + tx * s + px * h;
    out.z = fz + tz * s + pz * h;
    // over the flat it rolls round the front of you, not through you
    const dx = out.x - you.x,
      dz = out.z - you.z,
      d = Math.sqrt(dx * dx + dz * dz),
      clear = ROBOT + r + (r > 0.6 ? ROUND : 0);
    if (s < 0 && d < clear && d > 0.01) {
      out.x = you.x + (dx / d) * clear;
      out.z = you.z + (dz / d) * clear;
    }
    // With a wall at the wire's back there is no room behind it for a second row, and none of it is to lie in the woodwork.
    out.r = r;
    keepIn(out);
    return out;
  }

  /** Read a ball's place off where it is drawn: the nearest of the two legs and the flat. */
  land(c) {
    const w = this.wire;
    let best = 1e9;
    for (let k = -1; k <= 1; k++) {
      const x0 = k > 0 ? w.nx : w.mx,
        z0 = k > 0 ? w.nz : w.mz,
        ex = (k < 0 ? w.ax : k > 0 ? w.bx : w.nx) - x0,
        ez = (k < 0 ? w.az : k > 0 ? w.bz : w.nz) - z0,
        l = Math.sqrt(ex * ex + ez * ez) || 1,
        along = clamp(((c.x - x0) * ex + (c.z - z0) * ez) / l, 0, l),
        ox = c.x - x0 - (ex / l) * along,
        oz = c.z - z0 - (ez / l) * along,
        d = ox * ox + oz * oz;
      if (d >= best) continue;
      best = d;
      let px = -ez / l,
        pz = ex / l;
      if (px * w.dirx + pz * w.dirz < 0) {
        px = -px;
        pz = -pz;
      }
      c.h = ox * px + oz * pz;
      if (k) {
        c.side = k;
        c.s = along;
      } else {
        c.side = along < l / 2 ? -1 : 1;
        c.s = c.side < 0 ? -along : along - l;
      }
    }
  }

  /** Seat everything this string holds: from the crook outward, half a side, in the order they already lie, so none passes through another. */
  load(s, W, strings, shots, dt) {
    if (!this.lie(s, strings)) return;
    const line = this.line,
      w = this.wire;
    line.length = 0;
    for (let i = 0; i < W.shots.length; i++) {
      if (W.shots[i].held !== s.id) continue;
      const c = shots.get(W.shots[i].id),
        unseen = c.side === 0;
      if (c.side === 0 || c.side === 2) this.land(c);
      // one that was never seen flying is simply there
      c.unseen = unseen;
      c.along = c.side * (c.s + w.flat / 2);
      let j = line.length;
      while (j > 0 && line[j - 1].along > c.along) {
        line[j] = line[j - 1];
        j--;
      }
      line[j] = c;
    }
    const n = line.length;
    let near = 0;
    while (near < n && line[near].along < 0) near++;
    let onA = clamp(near, n >> 1, (n + 1) >> 1);
    // a leg with no room for one gives its share to the other
    const lenA = hyp(w.ax - w.mx, w.az - w.mz),
      lenB = hyp(w.bx - w.nx, w.bz - w.nz);
    if (lenA < 0.6) onA = 0;
    else if (lenB < 0.6) onA = n;
    this.count = 0;
    this.pack(-1, onA - 1, -1, lenA, W.player);
    this.pack(1, onA, 1, lenB, W.player);
    for (let i = 0; i < n; i++) {
      const c = line[i];
      if (c.unseen) {
        c.side = c.toSide;
        c.s = c.toS;
        c.h = c.toH;
      } else this.slide(c, dt);
    }
  }
  /** Lay one leg's share, innermost first, each as near the hand as it can be without touching another or you. */
  pack(side, from, step, length, you) {
    const line = this.line,
      placed = this.placed;
    let row = 0,
      s = 0.1;
    for (let i = from; i >= 0 && i < line.length; i += step) {
      const c = line[i],
        base = RADIUS + c.r;
      if (c.r > 0.6) s = Math.max(s, Math.min(ALONG, length - c.r));
      let x = 0,
        z = 0,
        h = base;
      for (;;) {
        h = base + row * c.r * 1.9;
        const p = this.point(side, s, h, you, c.r);
        x = p.x;
        z = p.z;
        const ox = x - you.x,
          oz = z - you.z;
        let free = ox * ox + oz * oz >= (ROBOT + c.r) ** 2;
        for (let k = 0; free && k < this.count * 3; k += 3) {
          const dx = x - placed[k],
            dz = z - placed[k + 1],
            room = c.r + placed[k + 2] - 0.005;
          free = dx * dx + dz * dz >= room * room;
        }
        if (free) break;
        s += STEP;
        if (s > length - c.r) {
          if (++row >= ROWS) break;
          s = 0.1 + (row & 1) * c.r;
        }
      }
      c.toSide = side;
      c.toS = s;
      c.toH = h;
      if (this.count < MANY) {
        const k = this.count++ * 3;
        placed[k] = x;
        placed[k + 1] = z;
        placed[k + 2] = c.r;
      }
    }
  }
  /** Along the wire to its seat, faster and faster, and there it stops. Across to the other side goes by way of the crook. */
  slide(c, dt) {
    const flat = this.wire.flat,
      same = c.side === c.toSide,
      left = same ? Math.abs(c.toS - c.s) : c.s + flat + c.toS,
      v = Math.min(MOST, c.v + GAIN * dt),
      go = v * dt;
    if (left <= Math.max(go, c.v <= FIRST ? CLOSE : 0)) {
      c.side = c.toSide;
      c.s = c.toS;
      c.v = FIRST;
    } else {
      // at rest and already there is not a slide
      c.v = v;
      if (same) c.s += c.toS > c.s ? go : -go;
      else {
        c.s -= go;
        if (c.s < -flat) {
          c.side = c.toSide;
          c.s = -c.s - flat;
        }
      }
    }
    const sink = c.sink * dt;
    c.h += clamp(c.toH - c.h, -sink, sink);
  }
}
