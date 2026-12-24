/** A glass cat's-eye: all weight. It turns by exactly as much as it travels, except when it means to frighten you. */
import * as THREE from 'three';
import { clamp, damp, smooth } from '../../shared/math.js';
import { Character } from './character.js';

const R = 0.75, // as modelled
  ARM = 0.55, // units further out it is held when it would otherwise be in front of your face
  STARE = 0.26; // of the 0.7 s it winds up, how long it looks at you first
const Q = new THREE.Quaternion(),
  AIM = new THREE.Quaternion(),
  AXIS = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0);

/** The front of it, where the slit is. */
export const onFront = (x, y, z) => (z > 0 ? [x / R, y / R] : null);

export class Marble extends Character {
  constructor(rig, dice) {
    super('marble', rig, dice);
    this.turned = new THREE.Quaternion();
    this.bounce = this.spring(150, 9);
    this.wobble = this.spring(90, 5);
    this.small = this.spring(200, 20);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.turned.setFromAxisAngle(UP, this.dice() * 6);
    this.revs = null;
    this.stare = 0;
    this.out = 0;
    this.leap = -1;
  }
  landed() {
    this.leap = 0;
    this.bounce.v -= 3;
  }
  struck(dir, dmg) {
    super.struck(dir, dmg);
    this.bounce.v += 5;
  }
  on(e) {
    if (e.type === 'catch' && e.heavy) this.wobble.v += 7;
  }

  pose(f, W, dt, effects) {
    this.follow(f, dt);
    this.revs ??= f.spin;
    const spun = f.spin - this.revs,
      held = !!f.held,
      winding = f.mode === 'wind';
    this.revs = f.spin;
    if (this.trail.moved > 1e-5)
      this.roll(this.trail.dx / this.trail.moved, this.trail.dz / this.trail.moved, this.trail.moved / (R * this.size));
    if (this.high) this.roll(0.6, 0.8, dt * 5);
    if (winding) this.wind(f, spun, dt);
    // Spinning about the point it stands on is still rolling true. The rules set it turning; left alone it turns to you.
    else if (Math.abs(f.twist || 0) > 0.3) this.turned.premultiply(Q.setFromAxisAngle(UP, -f.twist * dt));
    else if (!held && this.trail.pace > 0.5) this.heed(f, W.player, dt * 1.6);
    this.holdOff(f, W.player, held, dt);
    this.small.to = held ? -0.1 : 0;
    this.bounce.to = winding ? -0.12 * smooth(f.modeT / 0.2) : 0;
    this.stepSprings(dt);
    const ball = this.part.ball,
      sit = this.bounce.x,
      rock = this.wobble.x;
    ball.quaternion.copy(this.turned);
    if (rock)
      ball.quaternion.premultiply(Q.setFromAxisAngle(AXIS.set(Math.sin(f.face), 0, -Math.cos(f.face)), rock * 0.09));
    ball.position.set(this.bx * 0.12, R, this.bz * 0.12);
    // It is too heavy to bounce twice.
    if (this.leap >= 0) {
      this.leap += dt / 0.22;
      if (this.leap >= 1) {
        this.leap = -1;
        this.bounce.v -= 2.5;
        effects.smoke(f.x, f.z, 2, 1.4, 0.08, 0.35, 0.08);
      }
    }
    const hop = this.leap >= 0 ? 4 * this.leap * (1 - this.leap) * 0.34 : 0;
    this.root.rotation.set(0, 0, 0);
    this.root.position.y = this.up + hop + Math.max(0, sit) * 0.2;
    // Glass does not squash; what gives is where it sits, and only by a hair, so you feel the weight.
    this.model.scale.setScalar(1 + this.small.x);
    this.model.scale.y *= 1 + clamp(sit, -0.4, 0.4) * 0.09;
    this.stare = damp(this.stare, winding ? 1 : 0, winding ? 16 : 2.5, dt);
    this.dials.stare.value = this.stare < 0.02 ? 0 : this.stare;
    if (winding && f.modeT > STARE) this.dust(effects, 'burn', dt, 60, f.x, f.z, 0.08, 2.2, 0.3, 0.08);
    if (f.mode === 'roll' && this.trail.pace > 9) this.dust(effects, 'wake', dt, 24, f.x, f.z, 0.08, 0.8, 0.32, 0.06);
    this.shade(effects, this.root.position.x, this.root.position.z, this.high ? 0.3 + 0.7 * (1 - this.up / 16) : 1);
  }
  /** Caught, and between you and the camera, it is held at arm's length, so there is still a face to see over it. */
  holdOff(f, you, held, dt) {
    const x = f.x - you.x,
      z = f.z - you.z,
      d = Math.sqrt(x * x + z * z) || 1;
    this.out = damp(this.out, held ? ARM * smooth((z / d) * 1.5) : 0, held ? 9 : 14, dt);
    this.root.position.x += (x / d) * this.out;
    this.root.position.z += (z / d) * this.out;
  }
  roll(x, z, angle) {
    this.turned.premultiply(Q.setFromAxisAngle(AXIS.set(z, 0, -x), Math.min(angle, 1.5)));
  }
  /** Stops dead, swings its eye round to you, holds it there a moment; then spins on the spot until it bites. */
  wind(f, spun, dt) {
    if (f.modeT < STARE) {
      AIM.setFromAxisAngle(UP, Math.PI / 2 - f.face).multiply(LOOK);
      this.turned.slerp(AIM, 1 - Math.exp(-18 * dt));
    } else this.roll(Math.cos(f.face), Math.sin(f.face), spun * 0.7);
  }
  heed(f, you, most) {
    AXIS.set(0, 0, 1).applyQuaternion(this.turned);
    const off = Math.atan2(AXIS.x, AXIS.z) - Math.PI / 2 + Math.atan2(you.z - f.z, you.x - f.x);
    this.turned.premultiply(Q.setFromAxisAngle(UP, clamp(-Math.sin(off), -1, 1) * most));
  }
}
/** The slit is on its front; tip that up a little, so the camera sees who it is looking at. */
const LOOK = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0, 0));
