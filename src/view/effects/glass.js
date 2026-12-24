/** A marble breaking. The big pieces keep a curved, polished outside and flat broken faces inside; they are real loose bodies. */
import * as THREE from 'three';
import { TAU } from '../../shared/math.js';
import { Chunks, chunkMaterial } from './chunks.js';

const PIECES = 14,
  ROOM = 40,
  BALL = 0.95, // how big the marble was
  CORE = ['#4f9fd8', '#e8c65a', '#b04a30', '#a9d2c0'].map(c => new THREE.Color(c));

/** A wedge of the ball: a bowed triangle of its skin, closed off by three flat breaks that meet part-way in. */
function wedge() {
  const skin = [],
    corner = [0, 1, 2].map(i =>
      new THREE.Vector3(
        Math.cos((i * TAU) / 3 + 0.3) * [1, 0.7, 0.85][i],
        1.1,
        Math.sin((i * TAU) / 3 + 0.3) * 0.8,
      ).normalize(),
    ),
    N = 4,
    on = (i, j) =>
      new THREE.Vector3()
        .addScaledVector(corner[0], (N - i - j) / N)
        .addScaledVector(corner[1], i / N)
        .addScaledVector(corner[2], j / N)
        .normalize(),
    p = [],
    n = [],
    face = (a, b, c, round) => {
      const flat = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      for (const v of [a, b, c]) {
        p.push(v.x, v.y, v.z);
        const m = round ? v : flat;
        n.push(m.x, m.y, m.z);
      }
    };
  for (let i = 0; i < N; i++)
    for (let j = 0; i + j < N; j++) {
      skin.push([on(i, j), on(i, j + 1), on(i + 1, j)]);
      if (i + j < N - 1) skin.push([on(i + 1, j), on(i, j + 1), on(i + 1, j + 1)]);
    }
  for (const [a, b, c] of skin) face(a, b, c, true);
  const deep = new THREE.Vector3(0.12, 0.38, -0.05);
  for (let s = 0; s < 3; s++)
    for (let k = 0; k < N; k++) {
      const at = i => [on(i, 0), on(N - i, i), on(0, N - i)][s];
      face(at(k), at(k + 1), deep, false);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.center();
  return g;
}

export class Glass {
  constructor(scene, bodies) {
    this.bodies = bodies;
    this.solids = new Chunks(scene, wedge(), chunkMaterial({ value: 0 }), { each: ROOM });
    this.pieces = [];
    this.dim = new THREE.Color();
    this.detail = 1;
  }
  configure({ detail }) {
    this.detail = detail;
  }
  clear() {
    this.pieces.length = 0;
  }
  /** Chance here is worked out from where it happened, so it needs nobody's dice and comes out the same every time. */
  shatter(x, z, dir, color) {
    const many = Math.round(PIECES * (0.5 + 0.5 * this.detail)),
      tint = new THREE.Color(color);
    for (let i = 0; i < many; i++) {
      const r = k => (((Math.sin(i * 12.9898 + k * 78.233 + x * 3.1 + z * 5.7) * 43758.5453) % 1) + 1) % 1,
        a = i * 2.399,
        up = 1 - (2 * (i + 0.5)) / many,
        flat = Math.sqrt(1 - up * up),
        out = new THREE.Vector3(Math.cos(a) * flat, up, Math.sin(a) * flat),
        o = new THREE.Object3D(),
        big = 0.3 + r(1) ** 2 * 0.42,
        scale = new THREE.Vector3(big * (0.8 + r(2) * 0.6), big * (0.6 + r(3) * 0.5), big * (0.7 + r(4) * 0.6));
      // Each starts where it was in the ball and leaves the way it faced, carried on by the blow.
      o.position.set(x + out.x * 0.55, BALL + out.y * 0.6, z + out.z * 0.55);
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), out);
      const v = new THREE.Vector3(
          Math.cos(dir) * 5 + out.x * (2.5 + r(5) * 5),
          2.5 + r(6) * 5 + out.y * 3,
          Math.sin(dir) * 5 + out.z * (2.5 + r(7) * 5),
        ),
        w = new THREE.Vector3(r(8) - 0.5, r(9) - 0.5, r(10) - 0.5).multiplyScalar(30),
        size = new THREE.Vector3(1.5 * scale.x, 0.75 * scale.y, 1.4 * scale.z),
        // A cat's-eye has a twist of other colours in it.
        twist = CORE[(r(11) * CORE.length) | 0],
        stain = i % 3 ? tint : twist,
        shade = 0.8 + r(12) * 0.7;
      this.pieces.push({
        body: this.bodies.add(o, size, v, w, { stuff: 'glass' }),
        scale,
        color: new THREE.Color(stain.r * shade, stain.g * shade, stain.b * shade),
      });
    }
  }
  pose() {
    const all = this.pieces,
      s = this.solids;
    if (!all.length && !s.mesh.visible) return;
    s.begin();
    let kept = 0;
    for (let i = 0; i < all.length; i++) {
      const one = all[i],
        b = one.body;
      if (b.gone) continue;
      all[kept++] = one;
      const o = b.mesh.position;
      this.dim.copy(one.color).multiplyScalar(1 - 0.5 * b.dull);
      s.put(o.x, o.y, o.z, one.scale.x, one.scale.y, one.scale.z, b.mesh.quaternion, this.dim, -1, 0.08);
    }
    all.length = kept;
    s.flush(0);
  }
}
