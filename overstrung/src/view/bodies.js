/** Small hard things that bounce, roll, topple and come to rest. Contact points against the floor and the rim; nothing hits anything else. */
import * as THREE from 'three';
import { ARENA } from '../sim/arena.js';

const STEP = 1 / 120,
  G = 38;
const r = new THREE.Vector3(),
  v = new THREE.Vector3(),
  j = new THREE.Vector3(),
  t = new THREE.Vector3(),
  q = new THREE.Quaternion(),
  k = new THREE.Vector3();
export const EDGES = ARENA.map((a, i) => {
  const b = ARENA[(i + 1) % ARENA.length],
    x = b[0] - a[0],
    z = b[1] - a[1],
    l = Math.hypot(x, z);
  return { x: a[0], z: a[1], nx: z / l, nz: -x / l, tx: x / l, tz: z / l, l };
});
// Point the normals inward whichever way the outline is wound.
for (const e of EDGES)
  if ((0 - e.x) * e.nx + (0 - e.z) * e.nz < 0) {
    e.nx *= -1;
    e.nz *= -1;
  }
const inside = (x, z) => Math.min(...EDGES.map(e => (x - e.x) * e.nx + (z - e.z) * e.nz));
/** How far from a point, along a direction, to the rim. */
export const toRim = (x, z, dx, dz) => {
  let best = 60;
  for (const e of EDGES) {
    const d = dx * e.nx + dz * e.nz;
    if (d < -1e-6) {
      const s = -((x - e.x) * e.nx + (z - e.z) * e.nz) / d;
      if (s < best) best = Math.max(0, s);
    }
  }
  return best;
};

/** The eight corners of a box, or two rings for something round. */
export function hull(size, round = null) {
  const [x, y, z] = [size.x / 2, size.y / 2, size.z / 2],
    p = [];
  if (round === 'ball') return [];
  if (round === 'y')
    for (const s of [-1, 1])
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        p.push(new THREE.Vector3(Math.cos(a) * x, s * y, Math.sin(a) * z));
      }
  else for (const a of [-x, x]) for (const b of [-y, y]) for (const c of [-z, z]) p.push(new THREE.Vector3(a, b, c));
  return p;
}

export class Bodies {
  constructor(scene, max = 110) {
    this.scene = scene;
    this.max = max;
    this.keep = 8;
    this.list = [];
    this.left = 0;
    this.onHit = null;
  }
  /** `mesh` has its origin at its own middle; `size` is its box. */
  add(mesh, size, vel, spin, { round = null, bounce = 0.32, grip = 0.5, life = Infinity } = {}) {
    const s = size,
      m = 1,
      I =
        round === 'ball'
          ? new THREE.Vector3(1, 1, 1).multiplyScalar(0.4 * (s.x / 2) ** 2)
          : new THREE.Vector3(s.y * s.y + s.z * s.z, s.x * s.x + s.z * s.z, s.x * s.x + s.y * s.y).multiplyScalar(
              m / 12,
            );
    I.addScalar(0.0012);
    const b = {
      mesh,
      v: vel,
      w: spin,
      I,
      pts: hull(s, round),
      r: s.x / 2,
      ball: round === 'ball',
      bounce,
      grip,
      still: 0,
      asleep: false,
      age: 0,
      life,
      reach: s.length() / 2,
    };
    this.scene.add(mesh);
    this.list.push(b);
    while (this.list.length > this.max) this.drop(0);
    return b;
  }
  send(b) {
    const p = b.mesh.position;
    let best = null,
      d = 1e9;
    for (const e of EDGES) {
      const k = (p.x - e.x) * e.nx + (p.z - e.z) * e.nz;
      if (k < d) {
        d = k;
        best = e;
      }
    }
    b.going = { x: -best.nx, z: -best.nz, v: 0, left: d + 1.1 + b.reach };
  }
  leave(b, dt) {
    const g = b.going;
    g.v = Math.min(5, g.v + dt * 5);
    const s = g.v * dt;
    b.mesh.position.x += g.x * s;
    b.mesh.position.z += g.z * s;
    g.left -= s;
    if (g.left < 1.1 + b.reach) b.mesh.position.y -= s * 0.9;
    b.mesh.quaternion.premultiply(q.setFromAxisAngle(t.set(g.z, 0, -g.x), s / Math.max(0.35, b.r)));
    b.dull = Math.min(1, (b.dull || 0) + dt * 2);
    this.tint(b);
    if (g.left <= 0) b.gone = true;
  }
  tint(b) {
    if (!b.dull) return;
    for (const m of b.mesh.children) {
      const k = m.material;
      k.userData.full ||= k.color.clone();
      k.color.copy(k.userData.full).multiplyScalar(1 - 0.58 * b.dull);
      k.envMapIntensity = 1 - 0.6 * b.dull;
    }
  }
  drop(i) {
    const [b] = this.list.splice(i, 1);
    this.scene.remove(b.mesh);
  }
  clear() {
    while (this.list.length) this.drop(0);
  }
  /** Something heavy went past: nudge whatever was lying there. */
  shove(x, z, radius, vx, vz) {
    for (const b of this.list) {
      const p = b.mesh.position,
        dx = p.x - x,
        dz = p.z - z,
        d = Math.hypot(dx, dz);
      if (d > radius || p.y > 1.2) continue;
      const f = 1 - d / radius,
        s = Math.hypot(vx, vz) * 0.16 * f;
      if (s < 0.25) continue;
      b.asleep = false;
      b.still = 0;
      b.v.x += (dx / (d + 0.01)) * s + vx * 0.1 * f;
      b.v.z += (dz / (d + 0.01)) * s + vz * 0.1 * f;
      b.v.y += s * 0.4;
      b.w.x += dz * s * 3;
      b.w.z -= dx * s * 3;
    }
  }
  step(dt) {
    this.left = Math.min(this.left + dt, 0.1);
    while (this.left >= STEP - 1e-9) {
      this.left -= STEP;
      for (const b of this.list) if (!b.asleep && !b.going) this.move(b);
    }
    // Once things have settled only a few may lie about; the oldest roll away under the rim.
    let rest = 0;
    for (let i = this.list.length; i--;) {
      const b = this.list[i];
      if (b.going) continue;
      if (b.asleep) {
        b.dull = Math.min(1, (b.dull || 0) + dt / 1.2);
        if (++rest > this.keep) this.send(b);
      } else if (b.age > 3.5 && this.list.length > this.keep) this.send(b);
      this.tint(b);
    }
    for (const b of this.list) if (b.going) this.leave(b, dt);
    for (let i = this.list.length; i--;) {
      const b = this.list[i];
      b.age += dt;
      if (b.age > b.life) {
        b.mesh.scale.multiplyScalar(Math.max(0, 1 - dt * 6));
        if (b.age > b.life + 0.8) this.drop(i);
      }
      if (b.gone) this.drop(i);
    }
  }
  /** Push at a contact, `n` pointing out of the surface, `deep` how far in. */
  touch(b, at, nx, ny, nz, deep) {
    const Q = b.mesh.quaternion;
    v.crossVectors(b.w, at).add(b.v);
    const vn = v.x * nx + v.y * ny + v.z * nz;
    if (vn >= 0) return 0;
    const heft = (x, y, z) => {
      t.crossVectors(at, k.set(x, y, z));
      const c = t.clone().applyQuaternion(q.copy(Q).invert());
      return 1 + (c.x * c.x) / b.I.x + (c.y * c.y) / b.I.y + (c.z * c.z) / b.I.z;
    };
    const e = vn < -1.1 ? b.bounce : 0,
      jn = (-(1 + e) * vn) / heft(nx, ny, nz);
    let sx = v.x - vn * nx,
      sy = v.y - vn * ny,
      sz = v.z - vn * nz;
    const sl = Math.hypot(sx, sy, sz);
    j.set(nx * jn, ny * jn, nz * jn);
    if (sl > 1e-4) {
      sx /= sl;
      sy /= sl;
      sz /= sl;
      const jt = Math.min(b.grip * jn, sl / heft(sx, sy, sz));
      j.x -= sx * jt;
      j.y -= sy * jt;
      j.z -= sz * jt;
    }
    b.v.add(j);
    t.crossVectors(at, j).applyQuaternion(q.copy(Q).invert());
    t.set(t.x / b.I.x, t.y / b.I.y, t.z / b.I.z).applyQuaternion(Q);
    b.w.add(t);
    return -vn;
  }
  move(b) {
    const p = b.mesh.position,
      Q = b.mesh.quaternion;
    b.v.y -= G * STEP;
    let hit = 0,
      on = 0,
      low = 0;
    if (b.ball) {
      if (p.y < b.r + 0.002) {
        low = b.r - p.y;
        hit = this.touch(b, r.set(0, -b.r, 0), 0, 1, 0);
        on = 1;
      }
    } else if (p.y < b.reach + 0.02) {
      // Deepest first, twice over, so a flat side lands flat.
      for (let n = 0; n < 2; n++)
        for (const c of b.pts) {
          const w = c.clone().applyQuaternion(Q),
            y = p.y + w.y;
          if (y < 0.003) {
            if (!n) {
              low = Math.max(low, -y);
              on++;
            }
            hit = Math.max(hit, this.touch(b, r.copy(w), 0, 1, 0));
          }
        }
    }
    for (const e of EDGES) {
      const d = (p.x - e.x) * e.nx + (p.z - e.z) * e.nz - b.r * 0.7;
      if (d < 0) {
        p.x -= e.nx * d;
        p.z -= e.nz * d;
        const vn = b.v.x * e.nx + b.v.z * e.nz;
        if (vn < 0) {
          b.v.x -= 1.4 * vn * e.nx;
          b.v.z -= 1.4 * vn * e.nz;
          hit = Math.max(hit, -vn * 0.6);
        }
      }
    }
    if (hit > 2.5 && this.onHit) this.onHit(p, hit, b);
    p.y += low * 0.6;
    if (on) {
      b.v.multiplyScalar(0.994);
      b.w.multiplyScalar(b.ball ? 0.992 : 0.975);
    }
    if (b.w.length() > 40) b.w.setLength(40);
    p.addScaledVector(b.v, STEP);
    const w = b.w.length();
    if (w > 1e-5) Q.premultiply(q.setFromAxisAngle(t.copy(b.w).divideScalar(w), w * STEP)).normalize();
    b.still = on && b.v.lengthSq() < 0.16 && w < 0.9 ? b.still + STEP : 0;
    if (b.still > 0.35) {
      b.asleep = true;
      b.v.set(0, 0, 0);
      b.w.set(0, 0, 0);
    }
  }
}
