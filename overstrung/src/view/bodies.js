/** Loose things: whatever has fallen off somebody, plus the glass a marble becomes. Whoever adds one draws it; this only says where it is.
 *  Things settle, lie about for a while, and when there are too many the oldest roll away under the rim. */
import * as THREE from 'three';
import { EDGES } from './fx/rim.js';
import { STEP, STUFF, knock, move, shoulder, spin, struck, wake } from './fx/rigid.js';
import { Glass } from './fx/glass.js';

export { EDGES, toRim } from './fx/rim.js';

const PUSHERS = 16;

export class Bodies {
  constructor(scene, max = 110) {
    this.scene = scene;
    this.max = max;
    this.keep = 8; // how many may lie about once they have settled
    this.list = [];
    this.left = 0;
    this.onHit = null; // (place, speed, body)
    this.pushers = new Float32Array(PUSHERS * 5);
    this.pushing = 0;
    this.shards = new Glass(scene, this);
    this.detail = 1;
  }
  configure({ detail }) {
    this.detail = detail ?? this.detail;
  }

  /** `object` has its origin at its own middle and is moved from here on; `size` is its box. `round`: null, 'y' (a drum) or 'ball'.
   *  The body that comes back can be watched: `dull` runs 0 to 1 as it stops mattering, and `gone` turns true when it is finished with. */
  add(object, size, vel, turning, { round = null, stuff = 'steel', bounce, grip } = {}) {
    const s = size,
      ball = round === 'ball',
      made = STUFF[stuff] || STUFF.steel,
      I = new THREE.Vector3(s.y * s.y + s.z * s.z, s.x * s.x + s.z * s.z, s.x * s.x + s.y * s.y).divideScalar(12);
    if (ball) I.setScalar(0.1 * s.x * s.x);
    I.addScalar(0.0012); // or needles would spin forever
    const b = {
      mesh: object,
      p: object.position.clone(),
      q: object.quaternion.clone(),
      v: vel,
      w: turning,
      I,
      stuff: { bounce: bounce ?? made.bounce, grip: grip ?? made.grip, roll: made.roll },
      pts: hull(s, round),
      ball,
      r: s.x / 2,
      reach: s.length() / 2,
      girth: ball ? s.x / 2 : (s.x + s.y + s.z) / 6,
      heavy: Math.max(0.004, s.x * s.y * s.z),
      still: 0,
      asleep: false,
      age: 0,
      dull: 0,
      going: 0, // speed at which it is leaving
      gone: false,
    };
    if (object.children.length || object.isMesh) this.scene.add(object);
    this.list.push(b);
    while (this.list.length > this.max) this.drop(0);
    return b;
  }
  /** A marble goes to pieces. */
  glass(x, z, dir, color) {
    this.shards.break(x, z, dir, color, this.detail);
  }
  drop(i) {
    const b = this.list[i];
    this.list.splice(i, 1);
    b.gone = true;
    b.mesh.removeFromParent();
  }
  clear() {
    while (this.list.length) this.drop(this.list.length - 1);
    this.left = this.pushing = 0;
    this.shards.clear();
  }

  /** Something big is passing, for the length of this picture. */
  shove(x, z, reach, vx, vz) {
    if (this.pushing === PUSHERS) return;
    const u = this.pushers,
      o = this.pushing++ * 5;
    u[o] = x;
    u[o + 1] = z;
    u[o + 2] = reach;
    u[o + 3] = vx;
    u[o + 4] = vz;
  }
  /** Everyone who can push things about, all at once. */
  feel(W) {
    const p = W.player;
    if (p.vx * p.vx + p.vz * p.vz > 1) this.shove(p.x, p.z, p.r + 0.1, p.vx, p.vz);
    for (const f of W.foes)
      if (!(f.enter > 0) && f.vx * f.vx + f.vz * f.vz > 0.5) this.shove(f.x, f.z, f.r, f.vx, f.vz);
    for (const s of W.shots) if (s.heavy && !s.held) this.shove(s.x, s.z, s.r, s.vx, s.vz);
  }

  step(dt) {
    this.left = Math.min(this.left + dt, 0.1);
    while (this.left >= STEP - 1e-9) {
      this.left -= STEP;
      this.advance();
    }
    this.pushing = 0;
    this.tidy(dt);
    this.place();
    this.shards.pose();
  }
  advance() {
    const list = this.list,
      u = this.pushers;
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (b.going) continue;
      for (let k = 0; k < this.pushing * 5; k += 5) shoulder(b, u[k], u[k + 1], u[k + 2], u[k + 3], u[k + 4]);
      if (b.asleep) continue;
      for (let j = 0; j < list.length; j++) {
        const o = list[j];
        if (o !== b && !o.going && (o.asleep || j > i)) knock(b, o);
      }
      move(b);
      if (struck[0] > 2.5 && this.onHit) this.onHit(b.p, struck[0], b);
    }
  }
  /** Only a few may lie about; the oldest roll away under the rim. */
  tidy(dt) {
    let rest = 0;
    for (let i = this.list.length; i--;) {
      const b = this.list[i];
      b.age += dt;
      if (b.going) this.leave(b, dt);
      else if (b.asleep) {
        b.dull = Math.min(1, b.dull + dt / 1.2);
        if (++rest > this.keep) send(b);
      } else if (b.age > 3.5 && this.list.length > this.keep) send(b);
      if (b.gone) this.drop(i);
    }
  }
  leave(b, dt) {
    b.going = Math.min(5, b.going + dt * 5);
    const s = b.going * dt;
    b.p.x += b.outX * s;
    b.p.z += b.outZ * s;
    b.far -= s;
    if (b.far < 1.1 + b.reach) b.p.y -= s * 0.9;
    const k = b.going / Math.max(0.35, b.r);
    b.w.set(b.outZ * k, 0, -b.outX * k);
    spin(b.q, b.w, dt);
    b.dull = Math.min(1, b.dull + dt * 2);
    if (b.far <= 0) b.gone = true;
  }
  /** Between two steps, carry each a little further the way it was going, so a fast screen sees no stutter. */
  place() {
    const t = this.left;
    for (let i = 0; i < this.list.length; i++) {
      const b = this.list[i],
        o = b.mesh;
      o.position.copy(b.p);
      o.quaternion.copy(b.q);
      if (b.asleep || b.going || t < 1e-6) continue;
      o.position.addScaledVector(b.v, t);
      o.position.y = Math.max(o.position.y, Math.min(b.p.y, b.ball ? b.r : 0.02));
      spin(o.quaternion, b.w, t);
    }
  }
}

/** Off to the nearest way out. */
function send(b) {
  let best = EDGES[0],
    d = 1e9;
  for (const e of EDGES) {
    const k = (b.p.x - e.x) * e.nx + (b.p.z - e.z) * e.nz;
    if (k < d) {
      d = k;
      best = e;
    }
  }
  wake(b);
  b.going = 0.01;
  b.outX = -best.nx;
  b.outZ = -best.nz;
  b.far = d + 1.1 + b.reach;
}

/** The eight corners of a box, or two rings for a drum, as flat numbers. */
function hull(size, round) {
  const x = size.x / 2,
    y = size.y / 2,
    z = size.z / 2,
    p = [];
  if (round === 'y')
    for (const s of [-1, 1])
      for (let i = 0; i < 10; i++) p.push(Math.cos((i / 5) * Math.PI) * x, s * y, Math.sin((i / 5) * Math.PI) * z);
  else if (round !== 'ball') for (const a of [-x, x]) for (const b of [-y, y]) for (const c of [-z, z]) p.push(a, b, c);
  return p;
}
