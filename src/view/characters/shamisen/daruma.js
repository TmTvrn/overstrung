/** Daruma. All his weight is in his seat, so everything he does ends the right way up. He rolls head over heels, and lies rocking like a bowl. */
import { TAU, clamp, damp, smooth } from '../../../shared/math.js';
import { Character } from '../character.js';
import { RADIUS } from './daruma-model.js';

const HIGH = 3.8; // units he clears, bouncing out of a trap
const LOOKS_UP = -0.34; // he sits a little back, to see who is there
const BACK = 0.45; // radians he leans away before he rolls

/* What he reads past x, z, face, r, id, enter:
     rock    0..1  leaning back
     tumble        radians rolled since he set off
     leap    0..1  out of a trap
     tripped       he will be down for a while
     hp            an eye for each one gone */
export class Daruma extends Character {
  constructor(rig, dice) {
    super('daruma', rig, dice);
    this.sway = this.spring(42, 2.2); // he rocks for a long time
    this.side = this.spring(36, 2);
    this.fat = this.spring(210, 9);
    this.eyes = [this.spring(170, 9), this.spring(170, 9)];
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.pitch = 0;
    this.air = 0;
    this.rolling = false;
  }
  landed() {
    super.landed();
    this.sway.v += 3;
    this.fat.v -= 6;
  }
  struck(dir, dmg) {
    super.struck(dir, dmg * 0.5);
    this.rocked(dir, 2);
  }
  rocked(dir, k) {
    const a = dir - this.face;
    this.sway.v += Math.cos(a) * k * 1.6;
    this.side.v += Math.sin(a) * k * 1.6;
    this.fat.v -= 3;
  }
  on(e) {
    if (e.type === 'darumaRock') {
      this.rocked(e.dir, 2);
      this.flash = 0.5;
    } else if (e.type === 'darumaDown') {
      this.fat.v -= 8;
      this.side.v += this.dice() < 0.5 ? -2.4 : 2.4;
    } else if (e.type === 'hello') {
      // Pushed, he comes back. That is the whole of his act, so he does it himself.
      this.sway.v -= 6;
      this.side.v += 2;
      this.fat.v += 3;
    } else if (e.type === 'vault') for (const eye of this.eyes) eye.v += 4;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const size = this.size * (f.r / RADIUS),
      { body, left, right, whites, mouth } = this.part,
      down = f.mode === 'down' || f.mode === 'reel' || f.stun > 0,
      rolling = f.mode === 'roll',
      leap = clamp(f.leap || 0),
      arc = Math.sin(leap * Math.PI),
      pace = clamp(this.trail.pace * 0.5);
    if (this.air > 0 && leap === 0) {
      this.fat.v -= 11;
      this.sway.v += 3;
      this.dust(effects, 'down', 0.1, 200, f.x, f.z, 0.1, 4.6, 0.8, 0.06);
    }
    this.air = leap;
    // Rolling, he goes round with the floor. Stopped, whatever turn he was in the middle of unwinds the short way.
    if (rolling) {
      this.pitch = f.tumble;
      this.rolling = true;
    } else {
      if (this.rolling) {
        this.rolling = false;
        this.pitch = ((this.pitch + Math.PI) % TAU) - Math.PI;
      }
      this.pitch = damp(this.pitch, 0, down ? 1.3 : 6, dt);
    }
    const lie = down && f.tripped ? -0.75 : down ? -0.45 : 0;
    this.sway.to = lie - BACK * smooth(f.rock || 0);
    this.side.to = 0;
    this.eyes[0].to = f.hp < f.maxHp ? 1 : 0;
    this.eyes[1].to = f.hp < f.maxHp - 1 || f.dead ? 1 : 0;
    this.stepSprings(dt);
    const fat = clamp(this.fat.x - this.sunk * 0.1 + 0.01 * Math.sin(this.age * 2.2), -0.25, 0.25),
      hop = f.mode === 'walk' ? Math.abs(Math.sin(this.age * 7 * 0.5)) * pace : 0,
      pitch = this.pitch + LOOKS_UP + this.sway.x + 0.12 * hop,
      shiver = (f.rock || 0) * 0.02 * Math.sin(this.age * 55);
    this.root.scale.setScalar(size);
    this.root.position.y = this.up + arc * HIGH + hop * 0.22;
    this.model.scale.set(1 - fat * 0.5, 1 + fat, 1 - fat * 0.5);
    // He turns about his middle, and his middle stays a radius off the floor: that is all there is to being round.
    body.set(pitch + this.bz * 0.2, 0, this.side.x + shiver - this.bx * 0.2 + 0.14 * Math.sin(this.age * 3.5) * pace);
    const open = (k, eye) => {
      const x = clamp(this.eyes[k].x, 0, 1.4);
      eye.scale.set(Math.max(0.001, x), Math.max(0.001, x), Math.max(0.001, Math.min(1, x)));
    };
    open(0, left);
    open(1, right);
    const roll = down ? 0.07 : 0;
    for (const eye of [left, right]) eye.set(0, 0, 0, roll * Math.cos(this.age * 9), roll * Math.sin(this.age * 9));
    const cross = f.maxHp - f.hp;
    whites.scale.set(1, 1 - 0.12 * cross + (down ? 0.1 : 0), 1);
    mouth.scale.set(down ? 0.7 : 1, down ? 3 : 1 + 1.2 * (f.rock || 0), 1);
    if (rolling) this.dust(effects, 'roll', dt, 46, f.x, f.z, 0.08, 1.6, 0.5, 0.08);
    this.shade(effects, f.x, f.z, f.r * (1.2 - 0.35 * arc - 0.6 * clamp(this.up / 16)));
  }
}
