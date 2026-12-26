/** Who lives in the Cuckoo: painted, wooden, and quite sure of itself while it is up. */
import { Color, Vector3 } from 'three';
import { clamp, smooth } from '../../../shared/math.js';
import { Character } from '../character.js';

const SILL = 0.45, // f.high, sitting on a wire
  WIRE = 0.78, // and how far up that is
  SKY = 3.3,
  STAR = new Color(1.3, 1, 0.4),
  AT = new Vector3();

/* What it reads past x, z, face, r, id, enter:
     high 0..1   wind 0..1  about to call, or to stoop
     mode 'fly', 'perch', 'aim', 'swoop', 'dizzy', 'home', 'free' */
export class Bird extends Character {
  constructor(rig, dice) {
    super('bird', rig, dice);
    this.wing = this.spring(120, 11);
    this.beak = this.spring(420, 14);
    this.squash = this.spring(280, 9);
    this.nod = this.spring(200, 9);
    this.over = this.spring(110, 7);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.sing = 9;
  }
  on(e) {
    if (e.type === 'cuckoocall') {
      this.beak.x = 1.2;
      this.nod.v += 9;
      this.squash.v += 7;
      this.sing = 0;
    } else if (e.type === 'cuckoosong') this.sing = -0.7;
    else if (e.type === 'cuckooperch') this.squash.v -= 7;
    else if (e.type === 'cuckoofall') this.squash.v -= 9;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const { mode } = f,
      wind = smooth(f.wind || 0),
      down = mode === 'dizzy' ? 1 : 0,
      sits = mode === 'perch' || (mode === 'free' && f.high < 0.6) ? 1 : 0,
      dive = mode === 'swoop' ? 1 : 0,
      was = this.sing;
    this.sing += dt;
    // Two notes: one, and then the other one.
    if (was < 0.34 && this.sing >= 0.34) {
      this.beak.x = 1;
      this.nod.v += 7;
    }
    if (was < 0 && this.sing >= 0) {
      this.beak.x = 1.2;
      this.nod.v += 9;
    }
    const bow = mode === 'free' && this.sing > 1.3 && this.sing < 3 ? Math.sin(((this.sing - 1.3) / 1.7) * Math.PI) : 0;
    this.wing.to = sits || down ? 0 : 1;
    this.beak.to = down ? 0.45 : dive ? 0.7 : wind * 0.2;
    this.nod.to = sits ? -0.35 * wind : dive ? 0.3 : 0;
    this.squash.to = 0.18 * wind * sits;
    this.over.to = down;
    this.stepSprings(dt);
    const { body, head, eyes, beak, under, wingL, wingR, tail, feet } = this.part,
      up = clamp(f.high),
      y = up < SILL ? (up / SILL) * WIRE : WIRE + ((up - SILL) / (1 - SILL)) * SKY,
      over = clamp(this.over.x, 0, 1.15),
      fat = clamp(this.squash.x, -0.35, 0.35),
      out = clamp(this.wing.x, 0, 1.1),
      beat = dive ? 0.15 : Math.sin(this.age * 25),
      flutter = down * Math.sin(this.age * 19) * 0.4;
    this.root.position.y = y + (1 - sits) * (1 - down) * 0.12 * beat + 0.4 * over * (1 - up);
    this.model.scale.set(1 - fat * 0.4, 1 + fat * 0.5, 1 - fat * 0.4);
    this.model.rotation.set(
      dive * 0.5 + bow * 0.7 - over * 1.45 + this.bz * 0.3,
      0,
      sits * 0.05 * Math.sin(this.age * 2.1) + down * 0.2 * Math.sin(this.age * 7) - this.bx * 0.3,
    );
    body.set(-0.12 * wind * sits, 0, 0);
    head.set(
      this.nod.x * 0.7,
      sits * 0.35 * Math.sin(this.age * 1.3) * (1 - wind),
      sits * 0.2 * Math.sin(this.age * 0.9) + down * 0.3 * Math.sin(this.age * 9),
    );
    const open = clamp(this.beak.x, 0, 1.3);
    beak.set(-0.42 * open, 0, 0);
    under.set(0.5 * open, 0, 0);
    // Folded, they lie along its sides.
    const fold = (1 - out) * 1.35;
    wingL.set(0, fold * 0.9, -fold + 0.15 + 0.85 * out * beat + flutter);
    wingR.set(0, -fold * 0.9, fold - 0.15 - 0.85 * out * beat - flutter);
    tail.set(0.35 * sits - 0.15 * beat * out + 0.4 * (this.squash.x > 0 ? this.squash.x : 0), 0, 0);
    feet.set(out * 0.9, 0, 0);
    const blink = Math.max(0, Math.cos(this.age * 1.6 + f.id)) ** 90,
      wide = 1 + 0.18 * wind;
    eyes.scale.set(wide, wide * (1 - 0.88 * Math.max(blink, bow)) * (down ? 0.7 : 1), 1);
    eyes.set(0, 0, down * 0.4 * Math.sin(this.age * 9));
    this.rig.material.emissiveIntensity = 0.7;
    if (down)
      for (let i = 0; i < 4; i++) {
        const a = this.age * 4.5 + (i / 4) * Math.PI * 2;
        AT.set(f.x + Math.cos(a) * 0.75, 1.5 + 0.1 * Math.sin(a * 2), f.z + Math.sin(a) * 0.75);
        effects.howl(AT, 0.16, 0.8, STAR);
      }
    this.shade(effects, f.x, f.z, f.r * (1.1 - 0.5 * up));
  }
}
