/** The Icicle. It stands on its point, which can't be done, and it knows. */
import { Color } from 'three';
import { clamp, smooth } from '../../../shared/math.js';
import { Character } from '../character.js';
import { GLEAM } from '../../effects/sprites.js';

const HIGH = 11; // units up, out of the lamp
const COLD = new Color(0.35, 0.75, 1.2);

/* What it reads past x, z, face, r, id, enter:
     high 0..1  how far up   melt 0..1   wind 0..1  about to go, or about to come down
     mode 'stand', 'aim', 'rise', 'hang', 'drop' */
export class Icicle extends Character {
  constructor(rig, dice) {
    super('icicle', rig, dice);
    this.wobble = this.spring(70, 3.2);
    this.squash = this.spring(330, 12);
    this.hat = this.spring(190, 9);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.drip = 0;
  }
  landed() {
    super.landed();
    this.stick();
  }
  stick() {
    this.wobble.v += 5;
    this.squash.v -= 6;
    this.hat.v += 7;
  }
  on(e) {
    if (e.type === 'icicledrop') this.stick();
    else if (e.type === 'icicleup') this.squash.v += 9;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const { mode } = f,
      wind = smooth(f.wind || 0),
      aim = mode === 'aim' ? wind : 0,
      up = f.high || 0,
      silly = f.stun > 0 ? 1 : 0;
    this.wobble.to = 0;
    this.squash.to = -0.26 * aim;
    this.hat.to = 0;
    this.stepSprings(dt);
    const { body, hat, eyes, brows, mouth } = this.part,
      still = 1 - up,
      sway = this.wobble.x * 0.12 + 0.035 * Math.sin(this.age * 2.3) * still + silly * 0.14 * Math.sin(this.age * 8),
      shiver = (0.012 + 0.05 * aim) * Math.sin(this.age * 63) * still,
      fat = clamp(this.squash.x - this.sunk * 0.1, -0.35, 0.35),
      thin = 1 - 0.16 * (f.melt || 0);
    this.root.position.y = this.up + HIGH * up * up;
    // Everything turns about its point.
    this.model.rotation.set(
      -0.16 + sway + this.bz * 0.3,
      0,
      0.7 * sway * Math.sin(this.age * 1.1) - this.bx * 0.3 + shiver,
    );
    this.model.scale.set(thin * (1 - fat * 0.4), thin * (1 + fat * 0.6), thin * (1 - fat * 0.4));
    body.set(0, mode === 'rise' || mode === 'drop' ? this.age * 18 : 0, 0);
    hat.set(-0.12 * aim, 0, 0.05 * this.hat.x, 0, 0.16 * Math.max(0, this.hat.x), 0);
    const blink = Math.max(0, Math.cos(this.age * 1.9 + f.id)) ** 80,
      wide = 1 + 0.18 * aim;
    eyes.scale.set(wide, wide * (1 - 0.85 * blink) * (silly ? 0.6 : 1), 1);
    eyes.set(0, 0, silly * 0.25 * Math.sin(this.age * 9));
    brows.set(0, 0, 0, 0, aim ? -0.1 : 0.02, 0.03);
    // Its teeth would chatter, if it had any.
    mouth.scale.set(
      1 + 0.5 * aim + 0.25 * Math.sin(this.age * 40) * still,
      1 + aim + 0.4 * Math.abs(Math.sin(this.age * 31)),
      1,
    );
    this.rig.material.emissiveIntensity = 0.3 + 0.25 * aim;
    if (mode === 'stand' && dt > 0 && (this.drip -= dt) < 0) {
      this.drip = 0.42 + 0.3 * this.dice();
      effects.air.throw(GLEAM, effects.clock.value, 0.5, f.x, 0.14, f.z, 0, 0, 0, COLD, 0.5, 0.3, 1, 0);
      this.hat.v += 0.4;
    }
    if (up > 0.02) {
      // Where it is going to come down: small and dark, smaller and darker.
      const near = mode === 'drop' ? 1 : wind,
        r = 1.5 - 0.5 * near + 0.08 * Math.sin(this.age * (12 + 20 * near));
      effects.shade(f.x, f.z, r);
      effects.shade(f.x, f.z, r * 0.8);
      if (near > 0.3) effects.shade(f.x, f.z, r * 0.6);
      this.shadow = 0;
    } else this.shade(effects, f.x, f.z, 0.55 * (1 - 0.6 * clamp(this.up / 16)));
  }
}
