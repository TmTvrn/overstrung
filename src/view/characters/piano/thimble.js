/** A thimble on six bent pins. It goes sideways like a crab, rears to spit, and when knocked over has to get up again. */
import * as THREE from 'three';
import { TAU, clamp, smooth, turn } from '../../../shared/math.js';
import { Character, warningScale } from '../character.js';

const GLINT = new THREE.Vector3(),
  LEGS = 6,
  TELL = 0.7, // seconds it rears before it spits
  FOOT = 0.545, // from hip to the point it stands on
  STRIDE = 0.34, // units a foot may be left behind, or a tripod must change over
  LEAD = 0.26,
  REEL = 1.7, // seconds down, as the rules have it
  GET_UP = 0.36, // the last of them spent getting up
  MIDDLE = 0.62, // the height it tips about
  CROWN = 0.72, // from there to the top, with
  CAP = 0.4, // the cap's radius, and to the rim, with
  RIM = 0.5,
  SKIRT = 0.6;
/** The Silver Captain and the two inside him, smallest first: the colour of each, and how much bigger the cup is than its legs were made for. */
const COATS = [
  [2.3, 0.62, 0.5],
  [2.0, 1.22, 0.42],
  [0.74, 1.48, 2.1],
];
const AS_RULED = [0.7, 0.92, 1.16], // of the size of a private
  DUCKED = 0.5; // how far down over its pins it can pull the cup

/** How high the middle must ride for the cup, tipped this far, just to touch the floor. */
const perch = tip =>
  Math.max(
    Math.abs(Math.sin(tip)) * SKIRT + Math.cos(tip) * RIM,
    Math.abs(Math.sin(tip)) * CAP - Math.cos(tip) * CROWN,
  );

export class Thimble extends Character {
  constructor(rig, dice) {
    super('thimble', rig, dice);
    this.silver = rig.material.color.clone();
    this.tilt = this.spring(170, 17);
    this.kick = this.spring(240, 12);
    this.rattle = this.spring(420, 13); // the cup sits loose on its cork
    this.sway = this.spring(150, 10);
    this.tip = this.spring(120, 9);
    this.duck = this.spring(420, 19);
    this.private = this.size;
    this.legs = Array.from({ length: LEGS }, (_, i) => {
      const { home, square } = this.part[`leg${i}`],
        out = 2 * Math.atan2(square.y, square.w); // which way it was modelled to point
      return { joint: this.part[`leg${i}`], out, hipX: home.x, hipZ: home.z, x: 0, z: 0, fromX: 0, fromZ: 0 };
    });
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.rig.material.color.copy(this.silver);
    this.tripod = 0; // which three are in the air
    this.air = -1;
    this.wasSpitting = this.wasDown = false;
    this.fallX = 0;
    this.fallZ = 1;
    this.set = false;
    this.root.scale.setScalar((this.size = this.private));
  }
  on(e) {
    if (e.type === 'bump') this.rattle.v += 12;
    if (e.type === 'spit') {
      this.kick.x -= 0.5;
      this.kick.v -= 9;
      this.rattle.v += 2;
      if (e.topple) {
        this.fallX = -Math.cos(this.face);
        this.fallZ = -Math.sin(this.face);
      }
    }
  }
  struck(dir, dmg) {
    super.struck(dir, dmg);
    this.fallX = Math.cos(dir);
    this.fallZ = Math.sin(dir);
  }

  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const { part, model } = this,
      down = f.mode === 'reel' || f.stun > 0,
      go = clamp(this.trail.pace / 2.2),
      falling = clamp(this.up / 5);
    const armed = f.mode === 'aim' || f.mode === 'spit';
    this.tilt.to = armed ? f.tilt : 0;
    this.sway.to = clamp((this.trail.vx * Math.sin(f.face) - this.trail.vz * Math.cos(f.face)) / 7, -1, 1);
    this.topple(f, down);
    this.duck.to = f.mode === 'duck' ? 1 : 0;
    this.stepSprings(dt);
    const leap = f.mode === 'vault' ? f.leap : 0,
      duck = clamp(this.duck.x, 0, 1.15);
    if (f.champion && !this.set) this.root.scale.setScalar((this.size = this.private * AS_RULED[f.nest]));
    const tilt = this.tilt.x,
      kick = this.kick.x,
      rattle = this.rattle.x,
      sway = this.sway.x,
      tip = Math.max(-0.2, this.tip.x);
    // The last tenth of a second before it spits it holds its breath: no sway, right up on its toes.
    const sweep = f.champion && armed ? f.sweep : 0;
    let ready = 0;
    if (f.champion && armed) ready = smooth((f.tilt - 0.48) / 0.45);
    else if (f.mode === 'aim') ready = smooth((f.modeT - TELL * warningScale(W) + 0.18) / 0.12);
    const breath = Math.sin(W.t * 3 + f.id) * (1 - ready),
      bob = this.step(f, down ? 1 : 0, go, dt) * 0.05,
      back = tilt * 1.12 + kick * 0.1 + ready * 0.05,
      crouch = this.sunk * 0.3;
    if (f.champion) {
      this.rig.material.color.fromArray(COATS[f.nest]);
      part.cup.scale.set(1.16, 1.32, 1.16);
      part.leg0.scale.set(1.4, 1, 1.42);
      part.leg5.scale.copy(part.leg0.scale);
      this.dials.flash.value += 0.18 * ready;
    }
    this.lie(tip);
    model.position.y += bob * (1 - Math.min(1, tip)) + crouch + tilt * 0.24 - duck * DUCKED;
    if (f.runs && !down) model.position.y += Math.abs(Math.sin(W.t * 17)) * 0.16 * go; // it bounds
    part.root.set(
      -back * 0.35 + this.bz * 0.25 + this.pressed * (0.16 + Math.sin(W.t * 11) * 0.05),
      0,
      -this.bx * 0.25 - sway * 0.05,
    );
    part.cup.set(
      -back * 0.65 + rattle * 0.06 + this.bz * 0.2 + (duck > 0.5 ? Math.sin(W.t * 47) * 0.035 : 0),
      down ? Math.sin(W.t * 17) * 0.12 : rattle * 0.05 - sweep,
      -this.bx * 0.2 - sway * 0.14 + Math.sin(this.trail.walked * 9) * 0.03 * go,
      0,
      breath * 0.012 + tilt * 0.08 + Math.abs(rattle) * 0.03 + falling * 0.12 + (this.high ? 0 : -this.sunk * 0.1),
      -tilt * 0.1 - kick * 0.03,
    );
    this.stand(f, W, down, tip, tilt, falling);
    this.root.position.y = this.up + Math.sin(leap * Math.PI) * 4.4;
    if (leap) model.rotation.x += leap * TAU;
    if (ready > 0.02) {
      // what it is about to spit, seen in its mouth
      const reach = f.champion ? 1.14 : 0.75;
      GLINT.set(f.x + Math.cos(f.face + sweep) * reach, 1.15, f.z + Math.sin(f.face + sweep) * reach);
      effects.gleam(GLINT, f.champion ? 0.29 : 0.17, ready * 0.4);
    }
    this.shade(effects, f.x, f.z, this.high ? 0.35 + 0.5 * (1 - this.up / 16) : 1.15);
    if (down && this.trail.pace > 2.5) this.dust(effects, 'skid', dt, 40, f.x, f.z, 0.1);
  }
  landed() {
    super.landed();
    this.rattle.v += 9;
    this.set = false;
  }

  /** Knocked down it lies on its side, legs going, and heaves; the third heave has it. */
  topple(f, down) {
    let want = 0;
    if (down) {
      const t = f.mode === 'reel' ? f.modeT : 0.5,
        up = REEL - GET_UP,
        heave = Math.max(0, Math.sin((t - 0.35) * 7.5)) * clamp((t - 0.35) * 0.6);
      want = t < up ? 1.92 - heave : 0;
      if (t >= up && this.wasDown) {
        this.tip.v -= 5;
        this.wasDown = false;
      } else if (t < up) this.wasDown = true;
    } else this.wasDown = false;
    this.tip.tune(want ? 120 : 210, want ? 10 : 19);
    this.tip.to = want;
  }
  /** Tipped over the way it was knocked, resting on whatever part of the cup is lowest. */
  lie(tip) {
    const { model } = this,
      c = Math.cos(this.face),
      s = Math.sin(this.face),
      x = this.fallX * s - this.fallZ * c,
      z = this.fallX * c + this.fallZ * s,
      h = Math.sin(tip / 2);
    model.quaternion.set(z * h, 0, -x * h, Math.cos(tip / 2)); // about the level line square to the fall
    const over = Math.min(1, Math.abs(tip) * 3),
      rise = (perch(tip) - perch(0)) * over;
    model.position.set(
      -x * Math.sin(tip) * MIDDLE,
      MIDDLE - Math.cos(tip) * MIDDLE + rise,
      -z * Math.sin(tip) * MIDDLE,
    );
  }

  /** Two tripods by turns: a foot that is down stays where it is. Returns how high the changeover lifts the body. */
  step(f, down, go, dt) {
    const { legs, size } = this,
      c = Math.cos(f.face),
      s = Math.sin(f.face),
      { vx, vz } = this.trail,
      v = Math.sqrt(vx * vx + vz * vz),
      lead = v > 0.2 ? (LEAD * Math.min(1, v / 2.5)) / v : 0;
    let worst = 0;
    if (this.air >= 0) this.air = Math.min(1, this.air + dt * Math.max(8, v * 3.2));
    for (let i = 0; i < LEGS; i++) {
      const l = legs[i],
        r = FOOT + 0.02,
        lx = (l.hipX + Math.sin(l.out) * r) * size,
        lz = (l.hipZ + Math.cos(l.out) * r) * size,
        // where this foot belongs, on the floor
        wx = f.x + lx * s + lz * c + vx * lead,
        wz = f.z - lx * c + lz * s + vz * lead;
      if (!this.set || down || this.high) {
        l.x = wx;
        l.z = wz;
      } else if (this.air >= 0 && i % 2 === this.tripod) {
        const u = smooth(this.air);
        l.x = l.fromX + (wx - l.fromX) * u;
        l.z = l.fromZ + (wz - l.fromZ) * u;
      } else worst = Math.max(worst, (l.x - wx) ** 2 + (l.z - wz) ** 2);
    }
    this.set = true;
    if (this.air >= 1) {
      this.air = -1;
      this.rattle.v += 1.4 * go;
    }
    if (this.air < 0 && worst > STRIDE * STRIDE * (go > 0.2 ? 1 : 0.35)) {
      this.air = 0;
      this.tripod ^= 1;
      for (const l of legs) {
        l.fromX = l.x;
        l.fromZ = l.z;
      }
    }
    return this.air >= 0 ? Math.sin(this.air * Math.PI) : 0;
  }
  /** Turns each pin at the hip to stand on its spot, sliding it through the cork to reach. */
  stand(f, W, down, tip, tilt, falling) {
    const c = Math.cos(f.face),
      s = Math.sin(f.face),
      loose = smooth(Math.abs(tip) * 1.5);
    for (let i = 0; i < LEGS; i++) {
      const l = this.legs[i],
        dx = l.x - f.x,
        dz = l.z - f.z,
        x = (dx * s - dz * c) / this.size - l.hipX,
        z = (dx * c + dz * s) / this.size - l.hipZ,
        yaw = turn(l.out, Math.atan2(x, z)) * (1 - loose),
        slide = clamp(Math.sqrt(x * x + z * z) - FOOT, -0.2, 0.22) * (1 - loose),
        lift = this.air >= 0 && i % 2 === this.tripod ? Math.sin(this.air * Math.PI) : 0,
        front = i === 0 || i === LEGS - 1 ? 1 : 0,
        // The pin at the leading edge rises first. The other follows the cup.
        claw = f.champion && !down && tilt > 0 ? 0.45 * (i === 0 ? -1 : 1) * (f.sweep || 0) : 0,
        // on its side they run in the air; rearing, the front pair comes up like claws
        // and up against a string they scrabble
        kick =
          loose * (Math.sin(W.t * 21 + i * 1.9) * 0.45 - 0.25) -
          this.pressed * Math.max(0, Math.sin(W.t * 24 + i * 1.9)) * 0.3;
      l.joint.set(
        -lift * 0.42 - front * tilt * (1.15 + claw) - falling * 0.65 + kick + this.sunk * 0.8,
        yaw + loose * Math.sin(W.t * 13 + i * 2.6) * 0.3,
        0,
        Math.sin(l.out + yaw) * slide,
        lift * 0.05,
        Math.cos(l.out + yaw) * slide,
      );
    }
  }
}
