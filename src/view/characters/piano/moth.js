/** The Moth. In the air it is all wing and no plan; on a wire it folds up, puts its head down and eats. */
import { HEIGHT } from '../../../shared/arena.js';
import { clamp, smooth } from '../../../shared/math.js';
import { Character } from '../character.js';
import { RADIUS } from './moth-model.js';

const ALOFT = 1.7, // units over the wires, at full height
  SEAT = 0.34; // how far its middle sits above what it sits on

/* What it reads, all optional past the first line:
     x, z, face, r, id, enter
     fly    1 in the air, 0 sitting at the height of a wire (left out: in the air)
     chew   0..1  how nearly through the wire it is
     wind   0..1  about to dive
     stun   > 0   knocked out of the air: on its back on the floor */
export class Moth extends Character {
  constructor(rig, dice) {
    super('moth', rig, dice);
    this.rise = this.spring(60, 9);
    this.open = this.spring(170, 13); // wings, 0 folded back over it, 1 spread
    this.nod = this.spring(260, 11);
    this.bank = this.spring(70, 9);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.was = face;
    this.beat = this.dice() * 6;
    this.rise.x = this.open.x = 1;
  }
  struck(dir, dmg) {
    super.struck(dir, dmg);
    this.open.v += 6;
  }
  on(e) {
    if (e.type !== 'die') return;
    // A puff of fluff, and four scraps of felt come down.
    for (const name of ['body', 'head', 'leftFeeler', 'rightFeeler']) this.part[name].scale.setScalar(1e-3);
    const r = this.root.scale.x,
      y = this.root.position.y;
    for (const up of [0, 0.4])
      this.dust(this.effects, `gone${up}`, 0.1, 70 * r, this.x, this.z, y + up, 2.4, 0.6 * r, 0.04);
  }
  pose(f, W, dt, effects) {
    this.effects = effects;
    this.follow(f, dt);
    const fly = clamp(f.fly ?? 1),
      chew = clamp(f.chew || 0),
      wind = smooth(f.wind || 0),
      silly = f.stun > 0 ? 1 : 0,
      size = f.r / RADIUS,
      busy = chew > 0 && !silly ? 1 : 0;
    this.rise.to = silly ? 0 : fly;
    this.open.to = silly ? 0.8 : 0.12 + 0.88 * smooth(fly * 1.4) - 0.25 * wind;
    this.bank.v += clamp(this.was - f.face, -0.5, 0.5) * 9;
    this.was = f.face;
    this.nod.to = busy * (0.3 + 0.22 * Math.sin(W.t * 26));
    this.stepSprings(dt);
    // It beats faster to climb than to glide, and hardest of all just before it comes at you.
    this.beat += dt * (silly ? 9 : fly > 0.05 ? 21 + 9 * wind + this.trail.pace : 2.2);
    const up = this.rise.x,
      spread = clamp(this.open.x, 0, 1.15),
      swing = silly ? 0.2 : fly > 0.05 ? 0.72 : 0.05 + 0.1 * busy,
      flap = Math.sin(this.beat) * swing,
      late = Math.sin(this.beat - 0.7) * swing,
      { body, head, leftFore, rightFore, leftHind, rightHind, leftFeeler, rightFeeler } = this.part,
      // On the wire they stand up over its back like a tent. In the air they sweep level.
      tent = 0.62 * (1 - spread),
      back = 0.95 * (1 - spread);
    this.root.scale.setScalar(size);
    this.root.position.y =
      this.up + (silly ? 0.32 * size : HEIGHT + SEAT * size + up * ALOFT + 0.16 * up * Math.sin(this.beat + 2.6));
    this.model.rotation.set(
      0.12 * up + 0.3 * wind + this.bz * 0.4 + 0.16 * busy,
      0,
      this.bank.x * 0.5 - this.bx * 0.4 + silly * (Math.PI + 0.12 * Math.sin(W.t * 17)),
    );
    leftFore.set(0, -back, -flap - tent - 0.1);
    rightFore.set(0, back, flap + tent + 0.1);
    leftHind.set(0, -back * 0.35, -late * 0.85 - tent * 0.8);
    rightHind.set(0, back * 0.35, late * 0.85 + tent * 0.8);
    head.set(this.nod.x, 0.15 * Math.sin(this.age * 1.3) * (1 - busy), 0);
    body.scale.set(1, 1, 1 + 0.05 * Math.sin(this.age * 5));
    const feel = 0.14 * Math.sin(this.age * 3.1 + f.id);
    leftFeeler.set(feel - 0.3 * wind + this.nod.x * 0.5, 0.1 * feel, 0);
    rightFeeler.set(-feel - 0.3 * wind + this.nod.x * 0.5, 0.1 * feel, 0);
    if (busy)
      this.dust(
        effects,
        'crumbs',
        dt,
        20 + 30 * chew,
        f.x + Math.cos(f.face) * f.r * 0.7,
        f.z + Math.sin(f.face) * f.r * 0.7,
        HEIGHT,
        1,
        0.2,
        0.22,
      );
    this.shade(effects, f.x, f.z, f.r * (1.5 - 0.55 * clamp(up) - 0.6 * clamp(this.up / 16)));
  }
}
