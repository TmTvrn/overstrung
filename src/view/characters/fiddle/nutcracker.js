/** The Nutcracker. Stiff as a post, and in step: his knees don't bend, and his face is one idea. Only his jaw has any play in it. */
import { clamp, damp, smooth } from '../../../shared/math.js';
import { Character } from '../character.js';
import { MAJOR } from './nutcracker-model.js';
import { repainted } from '../../build/paint.js';

const LOOKS_UP = -0.3; // everybody he has ever had to look at was taller
const WIDE = 0.62; // radians his jaw hangs, at the most

/* What it reads past x, z, face, r, id, enter:
     foot  the step he is on    jaw  0..1    champion
     mode  'walk', 'aim', 'bite', 'chew', 'reel' */
export class Nutcracker extends Character {
  constructor(rig, dice) {
    super('nutcracker', rig, dice);
    this.own = rig.material.map;
    this.jaw = this.spring(420, 13);
    this.leg = this.spring(240, 16);
    this.nod = this.spring(190, 9);
    this.squash = this.spring(280, 11);
    this.salute = this.spring(120, 12);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.foot = -1;
    this.saluting = 0;
    this.daze = 0;
  }
  landed() {
    super.landed();
    this.squash.v -= 7;
    this.jaw.v += 9;
  }
  on(e) {
    if (e.type === 'spit') {
      this.jaw.v -= 16;
      this.nod.v += 9;
    } else if (e.type === 'nutcrack') {
      this.jaw.x = 0;
      this.nod.v += 10;
      this.squash.v -= 5;
      if (e.salute) this.saluting = 1.5;
    } else if (e.type === 'nutrattle') this.squash.v += 6;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    this.rig.material.map = f.champion ? repainted(this.own, MAJOR) : this.own;
    const { mode } = f,
      silly = mode === 'reel' || f.stun > 0 ? 1 : 0,
      marching = mode === 'walk' && !silly ? 1 : 0;
    if (f.foot !== this.foot) {
      this.foot = f.foot;
      if (marching) this.squash.v -= 2.2;
    }
    this.daze = damp(this.daze, silly, 9, dt);
    this.saluting = Math.max(0, this.saluting - dt);
    const side = f.foot % 2 ? 1 : -1,
      bite = mode === 'bite' ? 1 : 0;
    this.leg.to = marching ? side : 0;
    this.jaw.to = f.jaw || 0;
    this.nod.to = bite ? 0.32 - 0.12 * (f.jaw || 0) : mode === 'aim' ? -0.34 * smooth(f.jaw || 0) : 0;
    this.squash.to = bite ? -0.1 : 0;
    this.salute.to = this.saluting > 0 ? 1 : 0;
    this.stepSprings(dt);
    const { body, head, jaw, handle, legL, legR, armL, armR, eyes, brows } = this.part,
      swing = this.leg.x,
      open = clamp(this.jaw.x, 0, 1.15),
      fat = clamp(this.squash.x - this.sunk * 0.13, -0.3, 0.3),
      chatter = silly * Math.sin(this.age * 46),
      strain = bite * (1 - open) * Math.sin(this.age * 60) * 0.02;
    this.root.scale.setScalar((this.size * f.r) / 0.95);
    this.root.position.y = this.up + 0.09 * marching * Math.abs(Math.cos(swing * 1.57));
    this.model.scale.set(1 - fat * 0.35, 1 + fat * 0.5, 1 - fat * 0.35);
    // Dizzy, he goes round like a skittle that hasn't made up its mind.
    const reel = this.daze * 0.24;
    this.model.rotation.set(
      this.bz * 0.35 + reel * Math.sin(this.age * 6.5) + 0.05 * bite,
      this.daze * 0.5 * Math.sin(this.age * 5) + strain,
      -this.bx * 0.35 + reel * Math.cos(this.age * 6.5) + 0.035 * swing * marching,
    );
    legL.set(-0.62 * swing, 0, 0, 0, 0.1 * Math.max(0, swing));
    legR.set(0.62 * swing, 0, 0, 0, 0.1 * Math.max(0, -swing));
    body.set(0, 0.08 * swing, 0);
    armL.set(0.72 * swing - 0.5 * silly, 0, 0.08 + 0.35 * silly + 0.2 * bite);
    // Two fingers to the peak of his hat.
    const up = clamp(this.salute.x, 0, 1.1);
    armR.set((-0.72 * swing - 0.5 * silly) * (1 - up) - 2.3 * up, 0, -0.08 - 0.35 * silly - 0.2 * bite - 0.55 * up);
    head.set(LOOKS_UP + this.nod.x * 0.6 + 0.02 * chatter, -0.05 * swing, 0.06 * silly * Math.sin(this.age * 9));
    jaw.set(WIDE * Math.max(0, open), 0, 0);
    handle.set(-0.75 * Math.max(0, open), 0, 0);
    const blink = Math.max(0, Math.cos(this.age * 1.3 + f.id)) ** 90;
    eyes.scale.set(1, silly ? 0.75 + 0.25 * Math.sin(this.age * 21) : 1 - 0.85 * blink, 1);
    eyes.set(0, 0, silly * 0.25 * Math.sin(this.age * 13));
    brows.set(0, 0, 0, 0, bite || mode === 'aim' ? -0.09 : silly ? 0.13 : 0.02, 0.04);
    this.shade(effects, f.x, f.z, f.r * (1.1 - 0.6 * clamp(this.up / 16)));
  }
}
