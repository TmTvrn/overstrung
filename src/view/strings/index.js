/** Copper-wound wire: flying, taut, drawn, let go, ringing, worn and cut. Says how each string stands; the card draws it (wire-geometry.js, wire-material.js). */
import * as THREE from 'three';
import { HEIGHT } from '../../shared/arena.js';
import { TAU, clamp, damp, lerp, smooth } from '../../shared/math.js';
import { Fittings } from './fittings.js';
import { Motion } from './motion.js';
import { land } from './landing.js';
import { LIFETIME, LooseEnds } from './loose-ends.js';
import { ROW, POINTS, StringRows, ribbonGeometry, tubeGeometry } from './wire-geometry.js';
import { blurMaterial, wireMaterial, wireShadowMaterial } from './wire-material.js';

const HUM = 11.3, // how fast the eye sees a string shake: slow enough for thirty pictures a second to agree with sixty
  OVER = 0.36, // how far past the outline a wire runs, over the felt to the iron
  ARMED = 0.075, // how wide a wire hums while it holds somebody in
  SEAT = 0.4; // half the width of the flat between your hands

export class Strings {
  constructor(scene, rand) {
    this.rand = rand;
    this.live = new Map();
    this.hands = null; // where your two nozzles are; the stage sets it before each picture
    this.flashes = 1;
    this.sun = { lamp: { value: new THREE.Vector3(-10, 20, -9) }, sky: { value: new THREE.Vector3(0.6, 0.5, -0.6) } };
    this.looseEnds = new LooseEnds(rand);
    const rows = (this.rows = new StringRows()),
      points = this.looseEnds.picture;
    this.mesh = new THREE.Mesh(rows.dress(tubeGeometry()), wireMaterial(this.sun, points));
    this.mesh.customDepthMaterial = wireShadowMaterial(points);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.ribbons = rows.dress(ribbonGeometry());
    this.blur = new THREE.Mesh(this.ribbons, blurMaterial({ value: new THREE.Vector3() }, points));
    this.blur.renderOrder = 6;
    this.mesh.frustumCulled = this.blur.frustumCulled = false;
    scene.add(this.mesh, this.blur);
    this.fittings = new Fittings(scene);
  }
  setLights({ lamp, sky }) {
    this.blur.material.uniforms.lamp.value.copy(lamp.position);
    this.sun.lamp.value.copy(lamp.position);
    this.sun.sky.value.copy(sky);
  }
  clear() {
    this.live.clear();
    this.fallen = null; // ids begin again
    this.looseEnds.clear();
  }
  configure({ flashes }) {
    this.flashes = flashes ?? this.flashes;
  }

  /** Where a string's wire was last laid, if that is off the line between its ends. */
  drawn(s) {
    const q = this.live.get(s.id) || (this.fallen?.id === s.id ? this.fallen : null);
    return q?.bent(s) ?? null;
  }
  motion(id) {
    let q = this.live.get(id);
    if (!q) this.live.set(id, (q = new Motion(id, this.rand)));
    return q;
  }
  on(e, W) {
    if (e.type === 'cut' || e.type === 'gone') {
      const q = this.live.get(e.string);
      if (q) this.sever(q, e.type === 'cut' ? e : null);
      return;
    }
    if (e.type === 'chord') {
      const c = W.cells[e.cell];
      if (c) for (const id of c.strings) this.live.get(id)?.strike(0.3 + this.rand() * 0.4, 0.1);
      return;
    }
    const s = e.string && find(W.strings, e.string);
    if (!s) return;
    const q = this.motion(s.id),
      nx = -(s.b[1] - s.a[1]) / s.L,
      nz = (s.b[0] - s.a[0]) / s.L,
      // Where along it, from the event: by the time we hear, something else may have moved the string's own idea of it.
      at = ((e.x - s.a[0]) * nz - (e.z - s.a[1]) * nx) / s.L;
    if (e.type === 'loose') {
      // Let go from where it was drawn, the flat between your hands and all: the rules' crook is a little further on.
      const c = q.last,
        flat = Math.sqrt((c[6] - c[3]) ** 2 + (c[8] - c[5]) ** 2),
        x = (flat > 0.01 ? (c[3] + c[6]) / 2 : e.x) - s.a[0],
        z = (flat > 0.01 ? (c[5] + c[8]) / 2 : e.z) - s.a[1],
        from = flat > 0.01 ? (x * nz - z * nx) / s.L : at;
      q.release(from, x * nx + z * nz, 11 + 25 * e.power, 0.1 + e.power * 0.25, flat);
      q.flash = Math.max(q.flash, e.power ** 2 * 0.7 * this.flashes);
    } else if (e.type === 'twang') {
      // The shot has already turned round, so it was going the other way.
      const side = away(W.shots, e, nx, nz),
        force = clamp(e.speed / 24, 0.4, 1);
      q.hit(at, -side * (e.parry ? 0.5 : 0.34) * force);
      q.strike(at, side * 0.24 * force);
      q.flash = Math.max(q.flash, (e.parry ? 1.5 : 0.5) * this.flashes);
    } else if (e.type === 'pluck') q.strike(at, (this.rand() < 0.5 ? -1 : 1) * (0.06 + e.amp * 0.3));
    else if (e.type === 'catch') {
      if (!e.heavy) q.flash = Math.max(q.flash, 0.25 * this.flashes);
      land(q, s, e, W, nx, nz);
    }
  }

  pose(W, dt) {
    this.rows.begin();
    this.fittings.begin();
    let humming = false;
    for (const q of this.live.values()) q.seen = q.sides = false;
    for (const c of W.cells) if (c.tuned && c.enemies.length) for (const id of c.strings) this.motion(id).sides = true;
    for (const s of W.strings) {
      if (s.mode === 'gone') continue;
      const q = this.motion(s.id);
      q.seen = q.alive = true;
      q.armed = damp(q.armed, q.sides ? 1 : 0, 9, dt);
      q.step(dt, s.L, s.mode === 'set' ? this.leaning(s, q, W) : 0);
      q.tire(s.wear || 0, s.at ?? 0.5);
      if (this.lay(s, q, W)) humming = true;
    }
    for (const q of this.live.values())
      if (!q.seen) {
        if (q.alive) this.sever(q, null);
        this.live.delete(q.id);
      }
    this.looseEnds.step(dt);
    this.cutEnds();
    this.mesh.visible = this.rows.flush(0);
    this.blur.visible = humming;
    this.ribbons.instanceCount = this.rows.shape.instanceCount;
    this.fittings.flush();
  }

  /** How far to one side the nearest body has pushed it, and where. */
  leaning(s, q, W) {
    let most = 0;
    const ex = (s.b[0] - s.a[0]) / s.L,
      ez = (s.b[1] - s.a[1]) / s.L;
    for (const f of W.enemies) {
      if (f.ghost || f.enter > 0) continue;
      const t = ((f.x - s.a[0]) * ex + (f.z - s.a[1]) * ez) / s.L,
        d = (f.x - s.a[0]) * -ez + (f.z - s.a[1]) * ex,
        reach = f.r * 0.78;
      if (t < 0.03 || t > 0.97 || Math.abs(d) > reach) continue;
      const push = -(Math.sign(d) || 1) * (reach - Math.abs(d) + 0.16);
      if (Math.abs(push) > Math.abs(most)) {
        most = push;
        if (!q.snapping) q.at = t;
      }
    }
    return most;
  }

  /** Write one string's row. Returns whether it is ringing enough to blur. */
  lay(s, q, W) {
    const o = this.rows.now();
    if (o < 0) return false;
    const d = this.rows.data,
      ux = (s.b[0] - s.a[0]) / s.L,
      uz = (s.b[1] - s.a[1]) / s.L,
      climbA = smooth((s.la - 0.85) / 0.15),
      climbB = smooth((s.lb - 0.85) / 0.15);
    d.fill(0, o, o + this.rows.stride);
    d[o + ROW.climbA] = climbA;
    d[o + ROW.climbB] = climbB;
    this.run(s, q, d, o, ux, uz);
    for (let i = 0; i < 12; i++) q.last[i] = d[o + ((i / 3) | 0) * 4 + (i % 3)];
    this.shake(s, q, W, d, o);
    this.mark(s, q, W, d, o);
    this.fittings.hook(d, o + ROW.a, -uz, ux, climbA, s.la < 1 ? s.age * 22 : 0);
    this.fittings.hook(d, o + ROW.b, uz, -ux, climbB, s.lb < 1 ? s.age * 22 : 0);
    for (let k = 0; k < 3; k++) if (q.sore[k] >= 0) this.fittings.fray(d, o, q, k);
    return d[o + ROW.hum] > 0.02;
  }
  /** The way it runs: from hook to hook, still flying, drawn, or bent by whatever leans on it. */
  run(s, q, d, o, ux, uz) {
    point(
      d,
      o + ROW.a,
      lerp(s.o[0], s.a[0], s.la) - ux * OVER * d[o + ROW.climbA],
      HEIGHT,
      lerp(s.o[1], s.a[1], s.la) - uz * OVER * d[o + ROW.climbA],
    );
    point(
      d,
      o + ROW.b,
      lerp(s.o[0], s.b[0], s.lb) + ux * OVER * d[o + ROW.climbB],
      HEIGHT,
      lerp(s.o[1], s.b[1], s.lb) + uz * OVER * d[o + ROW.climbB],
    );
    if (s.mode === 'fly') {
      point(d, o + ROW.m, s.o[0], HEIGHT, s.o[1]);
      point(d, o + ROW.n, s.o[0], HEIGHT, s.o[1]);
      d[o + ROW.round] = 0.05;
      d[o + ROW.fly] = 1 - s.la + 1e-4;
      d[o + ROW.fly + 1] = 1 - s.lb + 1e-4;
      d[o + ROW.fly + 2] = s.age;
    } else if (s.mode === 'hold') this.held(s, d, o, ux, uz);
    else {
      const x = lerp(s.a[0], s.b[0], q.at) - uz * q.bow,
        z = lerp(s.a[1], s.b[1], q.at) + ux * q.bow;
      // while it runs home the flat closes up
      const open = q.snapping && q.deep ? clamp(q.bow / q.deep) : 0,
        half = (q.flat / 2) * open;
      point(d, o + ROW.m, x - ux * half, HEIGHT, z - uz * half);
      point(d, o + ROW.n, x + ux * half, HEIGHT, z + uz * half);
      d[o + ROW.round] = 0.5 - 0.3 * open;
    }
  }
  /** How it shakes: ringing, drawn to the limit, worn, or torn at the edges. */
  shake(s, q, W, d, o) {
    // Ringing. Short strings swing less.
    const wide =
        s.mode === 'fly' ? 0 : Math.max(Math.min(0.34, s.amp * 0.3) * clamp(s.L / 9, 0.35, 1), q.armed * ARMED),
      worn = s.mode === 'set' ? q.tremble() : 0;
    for (let k = 0; k < q.off.length; k++) d[o + ROW.modes + k] = q.off[k];
    d[o + ROW.modes + 7] += s.pull ** 2 * 0.03 * Math.sin(W.t * 82);
    d[o + ROW.modes + 4] += worn * 0.022 * Math.sin(W.t * 71 + q.phase);
    d[o + ROW.modes + 8] += worn * 0.016 * Math.sin(W.t * 93);
    // Torn at the edges: a toad has been at it, or it is about to howl.
    const torn = tornness(s);
    d[o + ROW.modes + 5] += torn * 0.07 * Math.sin(W.t * 97 + q.phase);
    d[o + ROW.modes + 8] += torn * 0.05 * Math.sin(W.t * 131);
    d[o + ROW.hum] = wide;
    d[o + ROW.hum + 1] = q.bellies;
    d[o + ROW.hum + 2] = Math.sin(W.t * TAU * HUM + q.phase);
    d[o + ROW.hum + 3] = smooth(q.together);
    q.round = d[o + ROW.round];
    for (let k = 0; k < 4; k++) q.sway[k] = d[o + ROW.hum + k];
  }
  /** What shows of all that on the wire itself: dents, light, sore places, dullness. */
  mark(s, q, W, d, o) {
    d[o + ROW.dent] = q.dentAt;
    d[o + ROW.dent + 1] = q.dimple();
    d[o + ROW.dent + 2] = 0.5 + q.dentT * 6;
    // Drawn, with something on it, it comes to the boil: more for more, and trembling at the last.
    const load = s.pull * Math.min(5, s.loads || 0) * (0.09 + 0.03 * s.pull * Math.sin(W.t * 38));
    d[o + ROW.dent + 3] =
      q.flash + load * this.flashes + 0.35 * tornness(s) + q.armed * (0.3 + 0.1 * Math.sin(W.t * 5.5));
    for (let k = 0; k < 3; k++) d[o + ROW.sore + k] = q.sore[k];
    d[o + ROW.sore + 3] = clamp(q.wear);
    d[o + ROW.fly + 3] = -1;
    d[o + ROW.body] = s.mode === 'fly' ? s.la * s.A + s.lb * s.B : s.L;
    d[o + ROW.body + 1] = s.old ? 0.62 : 0.4 * clamp(q.wear);
    d[o + ROW.body + 2] = 0.55;
  }
  /** Each leg runs to a hand; between the hands the wire is flat, and what you caught sits on it. */
  held(s, d, o, ux, uz) {
    const h = this.hands,
      k = h ? smooth(s.pull * 6) : 0,
      swap = h && (h[0].x - h[1].x) * ux + (h[0].z - h[1].z) * uz > 0 ? 1 : 0;
    for (let i = 0; i < 2; i++) {
      const end = i ? s.b : s.a,
        x = end[0] - s.bend[0],
        z = end[1] - s.bend[1],
        l = SEAT / (Math.sqrt(x * x + z * z) || 1),
        hand = h && h[i ^ swap],
        at = o + (i ? ROW.n : ROW.m);
      point(
        d,
        at,
        lerp(s.bend[0] + x * l, hand ? hand.x : 0, k),
        lerp(HEIGHT, hand ? hand.y : 0, k),
        lerp(s.bend[1] + z * l, hand ? hand.z : 0, k),
      );
    }
    d[o + ROW.round] = 0.2;
    d[o + ROW.tight] = s.pull;
  }

  /** Cut, or let go: a cut leaves two ends, letting go frees one from its hook. */
  sever(q, at) {
    this.live.delete(q.id);
    if (!q.alive) return;
    q.alive = false;
    this.fallen = q;
    const c = q.last;
    if (!at) {
      const k = this.rand() < 0.5 ? 0 : 1;
      this.looseEnds.add(c, k, 1 - k);
      return;
    }
    const x = c[9] - c[0],
      z = c[11] - c[2],
      u = clamp(((at.x - c[0]) * x + (at.z - c[2]) * z) / (x * x + z * z || 1), 0.03, 0.97);
    this.looseEnds.add(c, 0, u);
    this.looseEnds.add(c, 1, u);
  }
  cutEnds() {
    const d = this.rows.data,
      p = this.looseEnds.points;
    for (let row = 0; row < this.looseEnds.all.length; row++) {
      const w = this.looseEnds.all[row],
        o = w.age < LIFETIME ? this.rows.now() : -1;
      if (o < 0) continue;
      d.fill(0, o, o + this.rows.stride);
      const q = row * POINTS * 4;
      d.fill(-1, o + ROW.sore, o + ROW.sore + 3);
      d[o + ROW.fly + 3] = row;
      d[o + ROW.body] = w.len;
      // Slack wire is dull wire, so nobody takes it for a wall.
      d[o + ROW.body + 1] = 0.68 * smooth(w.age / 0.5);
      d[o + ROW.dent + 3] = Math.exp(-w.age * 14) * this.flashes;
      const x = p[q] - p[q + 4],
        z = p[q + 2] - p[q + 6],
        l = Math.sqrt(x * x + z * z) || 1;
      this.fittings.hook(p, q, x / l, z / l, 0, 0);
    }
  }
}

function point(d, o, x, y, z) {
  d[o] = x;
  d[o + 1] = y;
  d[o + 2] = z;
}
const tornness = s => Math.min(1, s.buzz || 0) + (s.howl || 0) ** 2;
function find(list, id) {
  for (const s of list) if (s.id === id) return s;
  return null;
}
/** Which side of the string the shot that struck it here is leaving on. */
function away(shots, e, nx, nz) {
  let best = 1,
    near = 1;
  for (const q of shots) {
    const d = Math.abs(q.x - e.x) + Math.abs(q.z - e.z);
    if (d >= near) continue;
    near = d;
    best = q.vx * nx + q.vz * nz > 0 ? 1 : -1;
  }
  return best;
}
