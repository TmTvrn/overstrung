/** Shears that walk the way a pair of dividers walks a map: one point holds, the whole of them swings round it, and the
    other comes down ahead. To cut, they rear, open, tip over and go in points first; then they have to get them out. */
import * as THREE from 'three';
import { clamp, damp, lerp, smooth, turn } from '../../../shared/math.js';
import { Character, warningScale } from '../character.js';

const PIVOT = 1.75, // from the points up to the screw
  PACE = 0.9, // units from the body to either point, mid-stride
  LOW = 0.56, // as near the floor as the screw gets lying down
  OPEN = 0.95, // the rules' timings, in seconds
  LOCK = 0.3,
  WRENCH = [0.42, 0.68, 0.9]; // when it heaves
const E = new THREE.Euler(0, 0, 0, 'YXZ'),
  Q = new THREE.Quaternion(),
  V = new THREE.Vector3();

/** One heave out of the boards: up fast, back slow. */
const heave = (t, at) => (t > at && t < at + 0.22 ? Math.sin(((t - at) / 0.22) * Math.PI) : 0);

export class Scissors extends Character {
  constructor(rig, dice) {
    super('scissors', rig, dice);
    this.steel = rig.material.color.clone();
    this.gape = this.spring(200, 17);
    this.pitch = this.spring(120, 13);
    this.roll = this.spring(110, 9);
    this.yaw = this.spring(200, 24); // which way the pair of them lies; 0 is square to where it faces
    this.twang = this.spring(1500, 9); // steel rings when it stops dead
    this.jump = this.spring(170, 13);
    this.points = [
      { x: 0, z: 0 },
      { x: 0, z: 0 },
    ];
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.rig.material.color.copy(this.steel);
    this.stalking = 0;
    this.swinging = 0; // which point is in the air
    this.air = -1;
    this.side = 1;
    this.from = this.wide = this.midX = this.midZ = 0;
    this.mode = '';
    this.stand();
  }
  /** Puts the points down where the blades are already turned to. */
  stand() {
    const { x, z } = this,
      line = this.face - Math.PI / 2 - this.yaw.x,
      c = Math.cos(line) * PACE * 0.4,
      s = Math.sin(line) * PACE * 0.4;
    this.points[0].x = x + c;
    this.points[0].z = z + s;
    this.points[1].x = x - c;
    this.points[1].z = z - s;
    this.air = -1;
  }
  on(e) {
    if (e.type !== 'snip') return;
    this.twang.v += 34;
  }
  landed() {
    super.landed();
    this.twang.v += 22;
    this.stand();
  }

  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const m = f.mode,
      t = f.modeT;
    if (m !== this.mode) this.change(m, effects);
    this.stalking = damp(this.stalking, m === 'stalk' && !this.high ? 1 : 0, m === 'stalk' ? 7 : 26, dt);
    if (m === 'stalk') this.stride(f, effects, dt);
    const k = this.stalking,
      [a, b] = this.points,
      ex = a.x - b.x,
      ez = a.z - b.z,
      walking = Math.asin(clamp(Math.sqrt(ex * ex + ez * ez) / 2 / this.size / PIVOT, 0.05, 0.6)),
      yaw = this.face - Math.PI / 2 - Math.atan2(ez, ex),
      sway = m === 'reel' ? Math.sin(t * 8) * 0.24 * Math.exp(-t) : 0;
    // The jaws are as open as the rules say; only the stride adds to it.
    this.gape.tune(m === 'snip' ? 1600 : 420, m === 'snip' ? 70 : 34);
    this.gape.to = lerp(0.05 + f.gape * 0.66 + (this.high ? 0.22 : 0), walking, k);
    this.pitch.tune(m === 'snip' ? 520 : 130, m === 'snip' ? 36 : 15);
    this.pitch.to = this.attitude(m, t, k, OPEN * warningScale(W) - LOCK);
    this.roll.to = sway - (this.air >= 0 ? Math.sin(this.air * Math.PI) * 0.12 * this.side : 0) * k;
    if (m === 'stalk') this.yaw.rest(this.yaw.x + turn(this.yaw.x, yaw));
    else this.yaw.to = Math.round(this.yaw.x / Math.PI) * Math.PI; // either way round will do
    this.stepSprings(dt);
    this.set(f, m, t);
    // A broad pair of brass shears with a winding screw. Its head spins
    // one turn as the jaws spread, then flies back on the snap.
    if (f.champion) {
      this.rig.material.color.setRGB(1.9, 1.04, 0.28);
      this.part.screw.scale.set(2.45, 2.45, 1.22);
      this.part.screw.set(0, 0, f.gape * 2 * Math.PI);
      this.part.bladeL.scale.x = this.part.bladeR.scale.x = 1.26;
    }
    this.shade(effects, f.x, f.z, this.high ? 0.2 + 0.5 * (1 - this.up / 16) : 0.8);
  }
  change(m, effects) {
    if (m === 'stalk' && this.mode === 'stuck') {
      this.jump.v += 7; // out it comes
      this.pitch.v += 5;
      this.twang.v += 20;
      effects.smoke(this.x + Math.cos(this.face) * 1.8, this.z + Math.sin(this.face) * 1.8, 4, 1.6, 0.1, 0.35, 0.09);
    }
    if (m === 'stalk') this.stand();
    this.mode = m;
  }
  /** How far it is tipped: up and back is positive, over its points negative. `over`: when it stops turning and commits. */
  attitude(m, t, k, over) {
    switch (m) {
      case 'open':
        return 0.3 * smooth(t / 0.4) - smooth((t - over + 0.12) / 0.22) * 1.05;
      case 'snip':
        return -1.32;
      case 'stuck':
        return -0.98 + (heave(t, WRENCH[0]) * 0.12 + heave(t, WRENCH[1]) * 0.2 + heave(t, WRENCH[2]) * 0.32);
      case 'reel':
        return 0.12 + Math.sin(t * 9) * 0.26 * Math.exp(-t * 0.8);
      default:
        return -0.1 * k - this.pressed * (0.3 + 0.08 * Math.sin(this.age * 9));
    }
  }

  /** One point holds while the other is carried round it. */
  stride(f, effects, dt) {
    const p = this.points,
      c = Math.cos(f.face),
      s = Math.sin(f.face),
      a0 = (p[0].x - f.x) * c + (p[0].z - f.z) * s,
      a1 = (p[1].x - f.x) * c + (p[1].z - f.z) * s;
    if (this.air < 0) {
      // Lift the hinder one once the body is over the leader; turning on the spot drags them round too.
      const back = a0 < a1 ? 0 : 1,
        across = Math.abs((p[back].x - f.x) * s - (p[back].z - f.z) * c);
      if (Math.max(a0, a1) < PACE / 2 || across > PACE * 1.2) this.lift(back);
    }
    if (this.air >= 0) {
      const a = p[this.swinging],
        o = p[1 - this.swinging],
        u = smooth((this.air = Math.min(1, this.air + Math.max(this.trail.moved / PACE, dt * 2.6)))),
        far = turn(this.from, f.face),
        // round by way of its own side, always the same for the same point, to end up out in front
        sweep = far * this.side < 0 && Math.abs(far) > 0.6 ? far + this.side * Math.PI * 2 : far,
        at = this.from + sweep * u,
        reach = lerp(this.wide, PACE * 2, u);
      a.x = o.x + Math.cos(at) * reach;
      a.z = o.z + Math.sin(at) * reach;
      if (this.air >= 1) {
        this.air = -1;
        this.land.v -= 1.3;
        this.twang.v += 5;
        effects.smoke(a.x, a.z, 1, 0.5, 0.05, 0.2, 0.05);
      }
    }
    this.midX = (p[0].x + p[1].x) / 2 - f.x;
    this.midZ = (p[0].z + p[1].z) / 2 - f.z;
  }
  lift(back) {
    const a = this.points[back],
      o = this.points[1 - back],
      x = a.x - o.x,
      z = a.z - o.z;
    this.swinging = back;
    this.side = back ? 1 : -1;
    this.air = 0;
    this.from = Math.atan2(z, x);
    this.wide = Math.sqrt(x * x + z * z);
  }

  /** Puts the points on the boards, and the screw at whatever height that leaves it. */
  set(f, m, t) {
    const { model, part } = this,
      pitch = this.pitch.x,
      roll = this.roll.x,
      twang = this.twang.x,
      gape = this.gape.x + twang * 0.012,
      shiver =
        m === 'stuck'
          ? twang * 0.03 + Math.sin(t * 90) * 0.012 * smooth((t - 0.3) * 4)
          : m === 'open'
            ? Math.sin(t * 70) * 0.014 * smooth(t * 2)
            : twang * 0.008,
      turning = clamp(1 - Math.abs(pitch));
    model.quaternion
      .setFromEuler(E.set(pitch + shiver + this.bz * 0.25, 0, roll - this.bx * 0.25))
      .multiply(Q.setFromEuler(E.set(0, this.yaw.x, 0)));
    const lift = this.air >= 0 ? Math.sin(this.air * Math.PI) * 0.12 * this.stalking : 0,
      high =
        Math.max(LOW, PIVOT * Math.cos(gape) * Math.cos(pitch) + Math.abs(Math.sin(roll) * Math.sin(gape)) * PIVOT) -
        (m === 'stuck' ? 0.1 : 0) +
        lift +
        Math.max(0, this.jump.x) * 0.4 +
        this.sunk * 0.1 * turning;
    // Over its own points when it walks; when it strikes, its screw is where the rules have it.
    const c = Math.cos(f.face),
      s = Math.sin(f.face),
      k = this.stalking / this.size,
      x = (this.midX * s - this.midZ * c) * k,
      z = (this.midX * c + this.midZ * s) * k;
    V.set(0, PIVOT, 0).applyQuaternion(model.quaternion);
    model.position.set(x - V.x, high - V.y, z - V.z);
    this.root.position.y = this.up;
    part.bladeL.set(0, 0, gape);
    part.bladeR.set(0, 0, -gape);
  }
}
