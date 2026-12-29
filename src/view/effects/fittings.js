/** The brass parts of the road (shared/fitting-drawings.js), cut from sheet: three of them standing on the floor to be chosen between, and all those
    you have chosen, small, hung round your reel. */
import * as THREE from 'three';
import { platesOf } from '../../shared/fitting-drawings.js';
import { onFloor } from '../../shared/arena.js';
import { smooth } from '../../shared/math.js';
import { COPPER } from './colours.js';
import { Chunks } from './chunks.js';
import { GLEAM, STREAK } from './sprites.js';

const LEAN = -0.62; // tipped back, to face the camera
const GOLD = new THREE.Color('#ffc65c');
const PALE = new THREE.Color('#ffcc70').multiplyScalar(1.3); // broad flat plates have more of the dark house in them than a charm has
const GLOW = new THREE.Color(1.5, 0.86, 0.3);
const FIRE = new THREE.Color(2.4, 0.95, 0.25);
const turn = new THREE.Quaternion();
const euler = new THREE.Euler();

const line = edge => edge.map(([x, y]) => new THREE.Vector2(x, y));
/** All the plates of one, as sheet metal with its edges broken so that they catch the lamp. `deep`: how many times as thick as drawn. */
function cut(kind, deep = 1.5) {
  return platesOf(kind).map(({ out, holes, from, to }) => {
    const shape = new THREE.Shape(line(out));
    shape.holes = holes.map(h => new THREE.Path(line(h)));
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: (to - from) * deep,
      bevelSegments: 2,
      bevelSize: 0.02,
      bevelThickness: 0.03,
      bevelOffset: -0.012,
      curveSegments: 1,
    }).translate(0, 0, from * deep);
    dome(g);
    return g;
  });
}
/** Polished by hand, a flat plate is never quite flat: its light falls off toward the edges. Only the normals know. */
function dome({ attributes: { position: p, normal: n } }) {
  for (let i = 0; i < n.count; i++) {
    if (n.getZ(i) < 0.9) continue;
    const [x, y] = [p.getX(i) * DOME, p.getY(i) * DOME];
    const l = Math.hypot(x, y, 1);
    n.setXYZ(i, x / l, y / l, 1 / l);
  }
}
const DOME = 0.9;
/** One geometry of many. */
function gather(pieces) {
  let n = 0;
  for (const g of pieces) n += g.attributes.position.count;
  const all = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const list = new Float32Array(n * 3);
    let i = 0;
    for (const g of pieces) {
      list.set(g.attributes[name].array, i);
      i += g.attributes[name].array.length;
    }
    all.setAttribute(name, new THREE.BufferAttribute(list, 3));
  }
  for (const g of pieces) g.dispose();
  return all;
}

const BELT = { up: 0.62, r: 0.6, size: 0.36, most: 12 }; // where they hang on you, in its body's own units
export class Fittings {
  constructor(scene, solid) {
    Object.assign(this, { scene, solid });
    this.lying = {}; // each made the first time one of them is laid out
    this.belt = new Chunks(scene, new THREE.BufferGeometry(), solid, { each: 1 });
    this.worn = '';
    this.list = [this.belt];
  }
  of(kind) {
    if (!this.lying[kind]) {
      this.lying[kind] = new Chunks(this.scene, gather(cut(kind)), this.solid, { each: 2 });
      this.list.push(this.lying[kind]);
    }
    return this.lying[kind];
  }
  /** Hang these round the reel, the newest in front. */
  hang(order) {
    const worn = order.join();
    if (worn === this.worn) return;
    this.worn = worn;
    const { belt } = this;
    const pieces = [];
    const some = order.slice(-BELT.most);
    const apart = Math.min(0.72, (Math.PI * 2) / some.length);
    some.forEach((kind, i) => {
      const at = (some.length - 1 - i) * apart - 0.5;
      const place = new THREE.Matrix4()
        .makeRotationY(at)
        .multiply(new THREE.Matrix4().makeTranslation(0, BELT.up, BELT.r))
        .multiply(new THREE.Matrix4().makeRotationX(-0.16))
        .multiply(new THREE.Matrix4().makeScale(BELT.size, BELT.size, BELT.size));
      for (const g of cut(kind, 1)) pieces.push(g.applyMatrix4(place));
    });
    const old = belt.mesh.geometry;
    belt.pool.shape = null;
    belt.mesh.geometry = belt.pool.dress(gather(pieces));
    old.dispose();
  }
  /** `body`: where your body is, as a matrix. */
  wear(order, body) {
    if (!order?.length) return;
    this.hang(order);
    body.decompose(AT, turn, SIZE);
    this.belt.put(AT.x, AT.y, AT.z, SIZE.x, SIZE.x, SIZE.x, turn, GOLD, 0.9, 0.24);
  }
  pose(W, effects) {
    const { road, t } = W;
    if (!road?.parts.length) return;
    const nearest = road.parts.reduce((a, b) => (b.near < a.near ? b : a));
    for (const c of road.parts) {
      if (c.age <= 0) continue;
      // It drops, bounces once, and stands turning from side to side. The one you are nearest to stands up taller.
      const up = smooth(Math.min(1, c.age * 5));
      const fall = Math.abs(Math.cos(Math.min(1, c.age * 1.9) * Math.PI * 1.5)) * (1 - Math.min(1, c.age * 1.9)) * 3.4;
      const keen = c === nearest ? smooth(Math.max(0, Math.min(1, (4.5 - c.near) / 2.5))) : 0;
      const k = 1.62 * up * (1 + 0.2 * keen);
      const y = 1.12 + 0.07 * Math.sin(t * 2.3 + c.id) + fall + 0.22 * keen;
      turn.setFromEuler(euler.set(LEAN, 0.42 * Math.sin(t * 1.5 + c.id * 2), 0.05 * Math.sin(t * 1.3 + c.id), 'XYZ'));
      this.of(c.kind).put(c.x, y, c.z, k, k, k, turn, PALE, 0.8, 0.27);
      effects.shade(c.x, c.z, 0.62 * k);
      effects.air.put(GLEAM, c.x, y, c.z, 0, 0, 0, GLOW, (0.03 + 0.06 * keen) * up, 2.1, 1);
      effects.air.put(GLEAM, c.x + 0.5 * Math.sin(t * 1.5 + c.id), y + 0.4, c.z, 0, 0, 0, GLOW, 0.7 * up, 0.16, 1);
    }
  }
}
const AT = new THREE.Vector3();
const SIZE = new THREE.Vector3();

/** Sparks all the way along a wire. */
function along([ax, az], [bx, bz], each) {
  const many = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.9);
  for (let i = 0; i < many; i++) {
    const k = (i + 0.5) / many;
    each(ax + (bx - ax) * k, az + (bz - az) * k, i);
  }
}
export const FITTING_EFFECTS = {
  fitted(effects, e) {
    effects.flash(e.x, 1, e.z, 1.6, 0.9, 0.14);
    effects.sparks(e.x, e.z, 30, 9);
    for (let i = 0; i < 8; i++) effects.gust(e.x, e.z, (i * Math.PI) / 4, 0.3, 2, 4.5, 0.45, 0.08);
  },
  partLeft(effects, e) {
    effects.smoke(e.x, e.z, 5, 1.6, 0.3, 0.4, 0.1);
  },
  /** A wire going up like a fuse, from one end to the other. */
  fuse(effects, e) {
    const now = effects.clock.value;
    effects.flash(e.x, 0.9, e.z, 1.7, 1.1, 0.12);
    along(e.a, e.b, (x, z, i) => {
      effects.air.throw(GLEAM, now, 0.26, x, 0.8, z, 0, 0, 0, FIRE, 0.34, 0.85, 0.5, 0);
      effects.sparks(x, z, 4, 8);
      if (i % 2) effects.smoke(x, z, 1, 1.8, 0.2, 0.5, 0.12);
    });
  },
  stitch(effects, e, W) {
    const s = W.strings.find(o => o.id === e.string);
    effects.fan(e.x, 0.8, e.z, e.dir, 0.25, 6, 9);
    effects.fan(e.x, 0.8, e.z, e.dir + Math.PI, 0.25, 6, 9);
    if (s) effects.flecks(e.x, 0.8, e.z, 6, 4, e.dir, 0.6, COPPER);
  },
  strum(effects, e) {
    effects.flash(e.x, 0.9, e.z, 0.7, 0.6, 0.07);
    effects.fan(e.x, 0.8, e.z, e.dir, 0.45, 10, 13);
  },
  bumper(effects, e) {
    effects.flash(e.x, 0.9, e.z, 0.9, 0.7, 0.08);
    effects.fan(e.x, 0.8, e.z, e.dir, 0.8, 8, 9);
    for (const side of [-1, 1]) effects.gust(e.x, e.z, e.dir + side * 0.5, 0.3, 2, 4, 0.35, 0.07);
  },
  /** The air goes in with them. */
  dragged(effects, e) {
    const now = effects.clock.value;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const [ux, uz] = [Math.cos(a), Math.sin(a)];
      const [x, z] = [e.x + ux * 3.4, e.z + uz * 3.4];
      if (!onFloor(x, z)) continue;
      effects.air.throw(STREAK, now, 0.22, x, 0.6, z, -ux * 1.5, 0, -uz * 1.5, GLOW, 0.8, 0.045, 0, 0);
      effects.gust(x, z, a + Math.PI, 0.2, 1, 5, 0.4, 0.07);
    }
  },
  spur(effects, e) {
    effects.flash(e.x, 0.8, e.z, 0.8, 0.6, 0.07);
  },
};
