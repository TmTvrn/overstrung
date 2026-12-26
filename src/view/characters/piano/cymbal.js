/** The Cymbals. Shut they are a shy brass clam that goes about in hops; open they are all mouth and nerves. */
import { clamp, smooth } from '../../../shared/math.js';
import { Character } from '../character.js';
import { RADIUS } from './cymbal-model.js';

const WIDE = 1.12, // radians the upper plate lifts when it is as open as it goes
  REACH = 13; // units the ring runs, as the rules have it

/* What it reads past x, z, face, r, id, enter:
     gape                  0..1  how far open
     mode                  'walk', 'aim' (opening to crash), 'crash', 'reel' (seeing stars)
     ring, ringX, ringZ    how far its last crash has got, and from where */
export class Cymbal extends Character {
  constructor(rig, dice) {
    super('cymbal', rig, dice);
    this.jaw = this.spring(420, 15);
    this.hop = this.spring(220, 13);
    this.ringing = this.spring(900, 5);
    this.peek = this.spring(160, 14);
  }
  on(e) {
    if (e.type !== 'crash') return;
    this.jaw.x = 0;
    this.jaw.v = 0;
    this.ringing.v = 9;
    this.land.v -= 7;
  }
  struck(dir, dmg) {
    super.struck(dir, dmg);
    this.ringing.v += 5;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const silly = f.mode === 'reel' || f.stun > 0,
      nerves = f.mode === 'aim' ? smooth(f.gape) : 0,
      size = f.r / RADIUS,
      pace = clamp(this.trail.pace * 0.35);
    this.jaw.to = f.gape || 0;
    this.hop.to = f.mode === 'walk' ? 0.42 * pace : 0;
    this.peek.to = silly ? 1 : 0.16 + 0.84 * nerves;
    this.stepSprings(dt);
    const shake = this.ringing.x,
      wobble = silly ? Math.sin(this.age * 13) : 0,
      jaw =
        Math.max(0, this.jaw.x) * WIDE +
        0.05 +
        0.05 * Math.abs(shake) +
        (silly ? 0.07 * wobble : 0.05 * nerves * Math.sin(this.age * 47)),
      up = Math.max(0, this.hop.x),
      step = Math.sin(this.trail.walked * 3.2) * pace,
      { upper, lower, eyes, left, right } = this.part;
    this.root.scale.setScalar(size);
    this.root.position.y = this.up + up;
    this.model.position.set(0, this.sunk * 0.16, 0);
    this.model.rotation.set(
      this.bz * 0.35 - 0.2 * nerves + 0.1 * shake,
      silly ? 0.16 * Math.sin(this.age * 7) : 0,
      -this.bx * 0.35 + 0.07 * shake + 0.06 * step,
    );
    upper.set(-jaw, 0, 0.05 * shake, 0, 0, 0);
    lower.set(0.02 + 0.05 * clamp(this.jaw.x) + 0.05 * shake, 0, 0);
    // They sink out of the way when it shuts, and roll when it is dazed.
    const out = clamp(this.peek.x);
    const blink = Math.max(0, Math.cos(this.age * 1.9 + f.id)) ** 80;
    eyes.scale.set(1, (0.25 + 0.75 * out) * (1 - 0.8 * blink * (1 - nerves)), 1);
    eyes.set(
      silly ? 0.35 * Math.sin(this.age * 9) : -0.5 * nerves,
      0,
      silly ? 0.35 * Math.cos(this.age * 9) : 0,
      0,
      -0.3 * (1 - out) + 0.12 * nerves,
      0.1 * nerves,
    );
    left.set(0.5 * step, 0, 0, 0, 0.2 * Math.max(0, step), 0.2 * step);
    right.set(-0.5 * step, 0, 0, 0, 0.2 * Math.max(0, -step), -0.2 * step);
    if (f.ring) effects.shocks.put(f.ringX, f.ringZ, f.ring, smooth((1 - f.ring / REACH) * 2.2), W.strings);
    this.shade(effects, f.x, f.z, f.r * (1.25 - 0.65 * clamp(this.up / 16)));
  }
}
