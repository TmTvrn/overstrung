/** Where caught balls are drawn. The rules keep a load as a tidy grid ahead of the crook and throw it all from one point;
    the picture has it sit against the wire you can see, slide there from where it landed, and leave from where it sat.
    Only the picture's copy of the world is moved, never the rules'. A thrown ball is back where the rules have it in BLEND seconds,
    or sooner if something is close enough to be hit first. */
import { SIZE } from '../../shared/arena.js';
import { clamp, hyp, smooth } from '../../shared/math.js';
import { RADIUS } from './wire-geometry.js';

export const LEAD = 1.12; // lead is drawn this much bigger than the rules have it
const GLASS = 0.75 * SIZE.marble, // the marble as modelled and scaled
  ROBOT = 0.72,
  BLEND = 0.12, // seconds a thrown ball takes to get back to the truth
  FIRST = 6, // units a second along the wire as it lands,
  GAIN = 220, // how fast that grows,
  MOST = 30, // and where it stops
  SINK = 14, // units a second, at least, on to the wire from where it was caught
  CLOSE = 0.15, // a seat that moved less than this has only moved with the wire
  STEP = 0.04,
  ROWS = 4,
  MANY = 24;

/** One ball, remembered from picture to picture. */
const record = () => ({
  stamp: 0,
  held: 0,
  // drawn, and how fast it got there
  x: 0.5,
  z: 0.5,
  r: 0.5,
  // on the wire: which leg (-1 the a end, 1 the b end), how far out from the hand (less than nothing: on the flat), how far off it
  side: 1,
  s: 0.5,
  h: 0.5,
  v: 0.5,
  sink: 0.5,
  toSide: 1,
  toS: 0.5,
  toH: 0.5,
  unseen: false,
  along: 0.5, // its place in the line of beads
  // thrown: how far from the truth it left, since when, and for how long
  dx: 0.5,
  dz: 0.5,
  since: 0.5,
  blend: 0.5,
});

export class Carried {
  constructor() {
    this.shots = new Map();
    this.rolls = new Map(); // where each marble was last drawn, for the catch
    this.spare = [];
    this.line = []; // one string's load, from the a end to the b end
    this.spot = { x: 0.5, z: 0.5 };
    this.wire = { ax: 0, az: 0, mx: 0, mz: 0, nx: 0, nz: 0, bx: 0, bz: 0, flat: 0, dirx: 0, dirz: 0 };
    this.placed = new Float32Array(MANY * 3);
    this.count = 0;
    this.clear();
  }
  clear() {
    for (const c of this.shots.values()) this.spare.push(c);
    this.shots.clear();
    this.rolls.clear();
    this.stamp = 0;
    this.clock = -1;
  }

  /** W is the picture's own world (it has `heard`); strings, for where each wire was last laid. */
  pose(W, strings) {
    if (!W.heard) return; // the rules' own world is never touched
    // The world's time, not the screen's: stopped for a blow, so is everything here.
    const now = Math.max(this.clock, W.t),
      dt = this.clock < 0 ? 0 : Math.min(0.05, now - this.clock);
    this.clock = now;
    this.stamp++;
    for (let i = 0; i < W.shots.length; i++) this.meet(W.shots[i], W);
    for (let i = 0; i < W.strings.length; i++) {
      const s = W.strings[i];
      if (s.mode === 'hold') this.load(s, W, strings, dt);
    }
    for (let i = 0; i < W.shots.length; i++) this.draw(W.shots[i], W, dt);
    for (let i = 0; i < W.enemies.length; i++) this.marble(W.enemies[i], W);
    for (const [id, c] of this.shots)
      if (c.stamp !== this.stamp) {
        this.spare.push(c);
        this.shots.delete(id);
      }
  }

  meet(q, W) {
    let c = this.shots.get(q.id);
    const fresh = !c;
    if (fresh) {
      this.shots.set(q.id, (c = this.spare.pop() || record()));
      c.held = 0;
      c.blend = 0;
      c.x = q.x;
      c.z = q.z;
      // the marble was being drawn somewhere already
      const was = q.heavy && this.rolls.get(q.enemy);
      if (was) {
        c.x = was.x;
        c.z = was.z;
      }
    }
    c.stamp = this.stamp;
    c.r = q.heavy ? GLASS : q.r * LEAD;
    if (q.held && c.held !== q.held) {
      c.blend = 0;
      // no `side` yet: load() reads it off where the ball is
      c.side = fresh && !q.heavy ? 0 : 2;
      c.sink = Math.max(SINK, Math.sqrt(q.vx * q.vx + q.vz * q.vz));
      c.v = FIRST;
    } else if (!q.held && c.held) this.thrown(c, q, W);
    c.held = q.held;
  }
  /** Leaves from where it was drawn. Anything in its way shortens the trip back. */
  thrown(c, q, W) {
    c.dx = c.x - q.x;
    c.dz = c.z - q.z;
    c.since = this.clock;
    const speed = Math.sqrt(q.vx * q.vx + q.vz * q.vz) || 1,
      ux = q.vx / speed,
      uz = q.vz / speed;
    let soon = BLEND;
    for (let i = 0; i < W.enemies.length; i++) {
      const f = W.enemies[i];
      if (f.ghost) continue;
      const along = (f.x - q.x) * ux + (f.z - q.z) * uz,
        aside = Math.abs((f.x - q.x) * uz - (f.z - q.z) * ux),
        reach = f.r + q.r + 0.1;
      if (along > -reach && aside < reach + 0.8) soon = Math.min(soon, Math.max(0, along - reach) / speed);
    }
    c.blend = Math.max(1 / 60, soon);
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
    out.x = fx + tx * s + px * h;
    out.z = fz + tz * s + pz * h;
    // over the flat it rolls round the front of you, not through you
    const dx = out.x - you.x,
      dz = out.z - you.z,
      d = Math.sqrt(dx * dx + dz * dz),
      clear = ROBOT + r;
    if (s < 0 && d < clear && d > 0.01) {
      out.x = you.x + (dx / d) * clear;
      out.z = you.z + (dz / d) * clear;
    }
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
  load(s, W, strings, dt) {
    if (!this.lie(s, strings)) return;
    const line = this.line,
      w = this.wire;
    line.length = 0;
    for (let i = 0; i < W.shots.length; i++) {
      if (W.shots[i].held !== s.id) continue;
      const c = this.shots.get(W.shots[i].id),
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

  /** Move the picture's ball to where it is to be seen, and say how fast it is sliding. */
  draw(q, W, dt) {
    const c = this.shots.get(q.id);
    q.slideX = q.slideZ = 0;
    if (q.held) {
      // a wire not yet laid: leave it where it is
      if (c.side !== 0 && c.side !== 2) {
        const p = this.point(c.side, c.s, c.h, W.player, c.r);
        // slid, and not merely carried along as you walk
        if (dt > 0 && (c.side !== c.toSide || Math.abs(c.toS - c.s) > CLOSE)) {
          q.slideX = (p.x - c.x) / dt;
          q.slideZ = (p.z - c.z) / dt;
        }
        c.x = p.x;
        c.z = p.z;
      }
      q.x = c.x;
      q.z = c.z;
      return;
    }
    if (c.blend) {
      const k = q.spent > 0 ? 1 : (this.clock - c.since) / c.blend;
      if (k >= 1) c.blend = 0;
      else {
        const left = 1 - smooth(k);
        q.x += c.dx * left;
        q.z += c.dz * left;
      }
    }
    c.x = q.x;
    c.z = q.z;
  }

  /** While it rides a shot, the marble is wherever the shot is drawn, and not the tick behind that the rules' copy is. */
  marble(f, W) {
    if (f.kind !== 'marble') return;
    if (f.shot)
      for (let i = 0; i < W.shots.length; i++)
        if (W.shots[i].id === f.shot) {
          f.x = W.shots[i].x;
          f.z = W.shots[i].z;
        }
    let at = this.rolls.get(f.id);
    if (!at) this.rolls.set(f.id, (at = { x: 0.5, z: 0.5 }));
    at.x = f.x;
    at.z = f.z;
  }
}
