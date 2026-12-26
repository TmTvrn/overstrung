/** The Dust Bunny, large, middling or small. It has no weight at all, so everything it does overshoots: it squashes, it stretches, and its
    ears arrive after the rest of it. */
import { clamp, smooth } from '../../../shared/math.js';
import { Character } from '../character.js';
import { RADIUS } from './bunny-model.js';

const HIGH = 1.5; // units a large one clears in a hop

/* What it reads, all optional past the first line:
     x, z, face, r, id, enter
     wind   0..1  gathering itself for a hop
     leap   0..1  how far through one; 0 on the floor
     stun   > 0   knocked silly
     fear   0..1  ears flat, eyes wide: a wire is close
     tame   it has stopped running, and would like to know who you are */
export class Bunny extends Character {
  constructor(rig, dice) {
    super('bunny', rig, dice);
    this.puff = this.spring(300, 9); // tall and thin above 0, squashed below
    this.left = this.spring(120, 7);
    this.right = this.spring(105, 6.5);
    this.turn = this.spring(90, 9);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.was = face;
    this.air = this.down = this.tame = 0;
    this.sniff = this.dice() * 6;
    // One that has just come off a bigger one springs out of it.
    this.puff.x = -0.5;
    this.puff.v = 8;
  }
  landed() {
    super.landed();
    this.puff.v -= 9;
  }
  struck(dir, dmg) {
    super.struck(dir, dmg);
    this.puff.v += 7;
  }
  on(e) {
    if (e.type !== 'die') return;
    // It was never more than dust. The face was only the way it lay: what is left is a tuft, and that rolls off.
    for (const name in this.part) if (name !== 'body') this.part[name].scale.setScalar(1e-3);
    this.part.body.scale.setScalar(0.42);
    const r = this.root.scale.x;
    for (const y of [0.2, 0.7, 1.2])
      this.dust(this.effects, `gone${y}`, 0.1, 60 * r, this.x, this.z, y * r, 2.6, 0.7 * r, 0.035);
  }
  pose(f, W, dt, effects) {
    this.effects = effects;
    this.follow(f, dt);
    const size = f.r / RADIUS,
      leap = f.stun > 0 ? 0 : clamp(f.leap || 0),
      wind = smooth(f.wind || 0),
      fear = smooth(f.fear || 0),
      silly = f.stun > 0 ? 1 : 0,
      arc = Math.sin(leap * Math.PI),
      rising = Math.cos(leap * Math.PI) * (leap > 0 ? 1 : 0); // 1 as it leaves, -1 as it lands
    if (this.air > 0 && leap === 0) {
      this.puff.v -= 7;
      this.left.v += 7;
      this.right.v += 8;
      this.down = 0.12;
    }
    this.air = leap;
    this.tame += ((f.tame ? 1 : 0) - this.tame) * Math.min(1, dt * 3);
    this.puff.to = -0.3 * wind + 0.22 * Math.abs(rising) - 0.08 * silly;
    // Ears: back in the air, up when it listens, down flat when it doesn't like what it hears.
    const back = 0.25 + 0.75 * fear + 0.55 * rising + 0.35 * wind + 0.9 * silly - 0.3 * this.tame * (1 - fear);
    this.left.to = back;
    this.right.to = back;
    this.turn.v += clamp(this.was - f.face, -0.5, 0.5) * 7;
    this.was = f.face;
    this.stepSprings(dt);

    const breath = 0.018 * Math.sin(this.age * 4.2 + f.id),
      tall = clamp(this.puff.x + breath - this.sunk * 0.22, -0.45, 0.45),
      wide = 1 / Math.sqrt(1 + tall),
      drop = 1 + tall,
      { body, left, right, heel, toe, eyes, nose } = this.part,
      listen = 0.16 * Math.sin(this.age * 1.7 + f.id) * (1 - fear) * (1 - silly),
      twitch = Math.sin((this.sniff + this.age) * 23) * Math.max(0, Math.sin((this.sniff + this.age) * 1.9)) ** 3,
      blink = Math.max(0, Math.cos(this.age * 2.3 + f.id * 1.7)) ** 90;
    this.root.scale.setScalar(size);
    this.root.position.y = this.up + arc * HIGH * size;
    this.model.scale.set(wide, drop, wide);
    this.model.rotation.set(
      -0.42 * rising + this.bz * 0.4,
      0,
      -this.bx * 0.4 +
        this.turn.x * 0.3 +
        silly * 0.12 * Math.sin(W.t * 9) +
        this.tame * (1 - wind) * 0.2 * Math.sin(this.age * 1.1 + f.id), // its head on one side, then the other
    );
    body.set(0, 0, 0.04 * Math.sin(this.age * 2.1));
    left.set(-this.left.x, 0.1, 0.2 + 0.3 * fear + listen + this.turn.x * 0.4);
    right.set(-this.right.x, -0.1, -0.2 - 0.3 * fear + listen * 0.6 + this.turn.x * 0.4);
    const kick = 0.75 * arc - 0.2 * wind;
    heel.set(kick, 0, 0, 0, 0.05 * arc, -0.42 * arc);
    toe.set(kick, 0, 0, 0, 0.05 * arc, -0.42 * arc);
    eyes.scale.set(1 + 0.12 * fear, silly ? 0.35 : (1 - 0.85 * blink) * (1 + 0.2 * fear), 1 + 0.12 * fear);
    nose.set(0.12 * twitch, 0, 0, 0, 0.02 * twitch);
    this.down -= dt;
    if (this.down > 0) this.dust(effects, 'hop', dt, 90 * size, f.x, f.z, 0.1, 1, 0.35 * size);
    this.shade(effects, f.x, f.z, f.r * (1.25 - 0.45 * arc - 0.6 * clamp(this.up / 16)));
  }
}
