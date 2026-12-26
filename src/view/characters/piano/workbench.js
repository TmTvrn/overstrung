import { Vector3 } from 'three';
import { TAU, clamp, smooth } from '../../../shared/math.js';
import { Character } from '../character.js';

const GLINT = new Vector3();

class Workshop extends Character {
  constructor(who, rig, dice) {
    super(who, rig, dice);
    this.kick = this.spring(250, 11);
    this.lean = this.spring(130, 15);
    this.wobble = this.spring(225, 9);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.roll = 0;
  }
  on(e) {
    if (e.type === 'spit') {
      this.kick.x = 0.6;
      this.kick.v = 6;
      this.wobble.v += 8;
    } else if (e.type === 'service') this.wobble.v += 26;
    else if (e.type === 'movement') this.kick.v -= 9;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const down = f.stun > 0 || f.mode === 'reel';
    this.lean.to = down ? -0.45 : smooth(f.wind);
    this.wobble.to = down ? 0.35 * Math.sin(20 * W.t) : 0;
    this.stepSprings(dt);
    const ready = down ? 0 : smooth((f.wind - 0.53) / 0.42);
    const stride = this.trail.walked * (f.kind === 'bell' ? 3.5 : 5);
    const step = Math.sin(stride) * clamp(this.trail.pace * 0.6) * (down ? 0 : 1);
    const blink = Math.max(0, Math.cos(this.age * 2.6 + f.id)) ** 90;
    this.part.eyes.scale.y = down ? 0.28 : 1 - 0.69 * blink + 0.15 * ready;
    this.part.eyes.set(-0.24 * ready, 0, -this.bx * 0.2, 0, 0.06 * ready);
    this.model.rotation.set(this.bz * 0.35 - this.kick.x * 0.16, 0, -this.bx * 0.35);
    this.model.position.set(0, this.sunk * 0.2, -this.kick.x * 0.12);
    const leap = f.mode === 'vault' ? f.leap : 0;
    this.root.position.y = this.up + Math.sin(leap * Math.PI) * 4.2;
    if (leap) this.model.rotation.x += TAU * leap;
    this.dials.flash.value += 0.17 * ready;
    if (this.part.heel) {
      this.part.heel.set(0.28 * step, 0, 0, 0, 0.24 * Math.max(0, step), 0.24 * step);
      this.part.toe.set(-0.28 * step, 0, 0, 0, 0.24 * Math.max(0, -step), -0.24 * step);
    }
    this.act(f, step, this.lean.x, this.kick.x, this.wobble.x);
    if (f.kind === 'fork' && f.champion && f.mode === 'spit' && !down && !f.second) {
      const charge = smooth((f.pinch - 0.45) / 0.5);
      this.dials.flash.value += 0.32 * charge;
      this.light(effects, 0, 1.05, 1.14, charge);
    }
    if (ready > 0.01) {
      if (f.kind === 'fork') {
        this.light(effects, -1.13, 0.95, 1.12, ready);
        this.light(effects, 1.13, 0.95, 1.12, ready);
      } else this.light(effects, 0, f.kind === 'bell' ? 0.65 : 0.75, f.r, ready);
    }
    this.shade(effects, f.x, f.z, f.r * (1.19 - 0.65 * clamp(this.up / 16)));
  }
  light(effects, x, y, z, ready) {
    const c = Math.cos(this.face);
    const s = Math.sin(this.face);
    GLINT.set(this.x + s * x + c * z, y, this.z - c * x + s * z);
    effects.gleam(GLINT, 0.26, ready * 0.54);
  }
}

export class Bobbin extends Workshop {
  constructor(rig, dice) {
    super('bobbin', rig, dice);
  }
  act(f, step, wind, kick, wobble) {
    // The hub stays upright as the cheeks turn beneath it.
    this.roll -= (this.trail.dx * Math.sin(f.face) - this.trail.dz * Math.cos(f.face)) / 0.76;
    const twist = this.roll + f.turn * (wind * 1.5 - kick * 0.64);
    this.part.front.set(0, 0, twist);
    this.part.rear.set(0, 0, twist);
    this.part.pin.set(-kick * 0.5, 0, f.turn * (0.42 + wind * 0.67) + wobble);
    this.model.rotation.x -= 0.28 * wind;
    this.model.position.y += 0.16 * wind + 0.035 * Math.abs(step);
  }
}

export class Fork extends Workshop {
  constructor(rig, dice) {
    super('fork', rig, dice);
    this.steel = rig.material.color.clone();
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.rig.material.color.copy(this.steel);
  }
  act(f, step, wind, kick) {
    const ring = f.mode === 'spit' ? Math.sin(64 * f.modeT) * Math.exp(-7 * f.modeT) : 0;
    if (f.champion) {
      // In the second movement he is red in the face.
      if (f.movement) this.rig.material.color.setRGB(2.3, 0.62, 0.3);
      else this.rig.material.color.setRGB(1.95, 1.04, 0.41);
      this.part.left.scale.set(1.36, 1.36, 1);
      this.part.right.scale.copy(this.part.left.scale);
    }
    const close = f.champion && f.mode === 'spit' ? smooth(f.pinch) : 0;
    const open = 0.29 * wind + 0.17 * ring - 0.32 * close;
    const raise = -wind * 0.25 - close * 0.27;
    this.part.left.set(raise, -open);
    this.part.right.set(raise, open);
    this.part.bow.set(0.15 * kick, 0, step * 0.1, 0, 0, -0.14 * kick);
    this.model.position.y += Math.abs(step) * 0.085;
  }
}

export class Bell extends Workshop {
  constructor(rig, dice) {
    super('bell', rig, dice);
  }
  act(f, step, wind, kick, wobble) {
    const swing = f.clapper ? 0 : 0.31 * wind * f.turn;
    const tip = f.clapper ? -0.32 * wind : -0.09 * wind;
    this.part.skirt.set(tip, 0, swing + 0.18 * wobble + step * 0.08, 0, 0.31 * Math.abs(wind) + 0.1 * Math.abs(step));
    this.part.tongue.set(0.32 * kick - 0.22 * wind, 0, -1.5 * swing - wobble, 0, 0, 0.28 * wind);
    // Once sprung, the handle hangs crooked until the second ring.
    this.part.handle.set(0, 0, (f.hp < f.maxHp ? 1.06 : 0) + 0.48 * wobble - step * 0.16);
  }
}
