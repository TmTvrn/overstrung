/** The Lantern. Up there it has nothing on its mind. It swings and stretches as it comes down, glows as it lands, and pants light while it is low. */
import * as T from 'three';
import { clamp, damp, smooth } from '../../../shared/math.js';
import { Character } from '../character.js';
import { RADIUS } from './lantern-model.js';

const HIGH = 2.6; // units it floats over the floor
const GLOW = new T.Vector3();

/* What it reads past x, z, face, r, id, enter:
     fly   0..1  how far up
     wind  0..1  coming down
     mode        'float', 'dip', 'low', 'reel' (nearly out) */
export class Lantern extends Character {
  constructor(rig, dice) {
    super('lantern', rig, dice);
    this.tall = this.spring(130, 7); // it is a concertina
    this.swingX = this.spring(26, 2.4);
    this.swingZ = this.spring(26, 2.4);
    this.lag = this.spring(60, 4); // the tassel
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.light = 1;
    this.paper = this.rig.material;
  }
  struck(dir, dmg) {
    super.struck(dir, dmg);
    this.tall.v -= 6;
    this.light = 0.1;
  }
  on(e) {
    if (e.type === 'lanternLow') this.tall.v -= 5;
    else if (e.type === 'emberDrop') {
      this.tall.v += 4;
      this.light = 2.2;
    }
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const { paper, crown, base, tassel, eyes, grin } = this.part,
      fly = smooth(f.fly ?? 1),
      silly = f.mode === 'reel' || f.stun > 0,
      low = f.mode === 'low',
      wind = smooth(f.wind || 0);
    const c = Math.cos(this.face),
      s = Math.sin(this.face),
      vx = this.trail.vx,
      vz = this.trail.vz;
    this.swingX.to = clamp(-(vx * c + vz * s) * 0.09, -0.4, 0.4);
    this.swingZ.to = clamp((-vx * s + vz * c) * 0.09, -0.4, 0.4);
    this.tall.to = 0.16 * wind * fly * 2 - 0.12 * (silly ? 1 : 0) + (low ? 0.07 * Math.sin(this.age * 6) : 0);
    this.lag.to = wind * fly;
    this.stepSprings(dt);
    const flicker = 1 + 0.1 * Math.sin(this.age * 13 + f.id) + 0.07 * Math.sin(this.age * 31);
    this.light = damp(this.light, silly ? 0.18 : low ? 1.7 : 0.9 + 0.8 * wind, 5, dt);
    this.paper.emissiveIntensity = this.light * flicker;
    const tall = clamp(this.tall.x - this.sunk * 0.16, -0.4, 0.45),
      wide = 1 - tall * 0.4,
      bob = 0.16 * Math.sin(this.age * 2.1 + f.id) * fly,
      sway = wind * fly * 0.35 * Math.sin(this.age * 9);
    this.root.scale.setScalar(this.size * (f.r / RADIUS));
    this.root.position.y = this.up + fly * HIGH + bob + 0.12;
    this.model.rotation.set(
      this.swingX.x - 0.2 + this.bz * 0.4 + (silly ? 0.28 * Math.sin(this.age * 5) : 0),
      0,
      this.swingZ.x + sway - this.bx * 0.4 + (silly ? 0.3 * Math.cos(this.age * 5) : 0),
    );
    paper.scale.set(wide, 1 + tall, wide);
    crown.set(0, 0, 0, 0, 0.8 * tall);
    base.set(0, 0, 0, 0, -0.8 * tall);
    tassel.set(-this.swingX.x * 1.6, 0, -this.swingZ.x * 1.6 - sway, 0, -0.8 * tall, 0);
    // Near the floor there is no room for it to hang.
    tassel.scale.set(1.6 - 0.6 * Math.max(fly, 0), 0.25 + 0.75 * fly + 0.3 * Math.max(0, this.lag.x), 1.6 - 0.6 * fly);
    const blink = Math.max(0, Math.cos(this.age * 1.6 + f.id)) ** 80;
    eyes.set(-0.5, 0, silly ? 0.4 * Math.sin(this.age * 8) : 0);
    eyes.scale.set(1 + 0.12 * wind, silly ? 0.3 : (1 - 0.88 * blink) * (1 + 0.2 * wind), 1);
    grin.scale.set(1 - 0.3 * wind + 0.25 * (low ? 1 : 0), 1 + 1.6 * wind * fly + (silly ? 1 : 0), 1);
    // Its light, on the floor under it and in the air round it.
    GLOW.set(this.x, 1.1 + fly * HIGH, this.z);
    effects.gleam(GLOW, 0.5, 0.2 * this.light * flicker);
    if (this.light > 1.2) this.dust(effects, 'smoke', dt, 9, f.x, f.z, 1.9 + fly * HIGH, 0.4, 0.3, 0.09);
    this.shade(effects, f.x, f.z, f.r * (1.15 - 0.35 * fly - 0.4 * clamp(this.up / 16)));
  }
}
