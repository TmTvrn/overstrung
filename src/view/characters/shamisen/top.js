/** The Top. The faster it goes the straighter it stands; slow, it reels about like somebody on the way home; asleep, it is over on its side. */
import { TAU, clamp, damp, smooth } from '../../../shared/math.js';
import { Character } from '../character.js';
import { RADIUS } from './top-model.js';

const FLAT = 1.28; // radians it lies over, asleep on its shoulder
const HUM = 34; // radians a second it turns, flat out

/* What it reads past x, z, face, r, id, enter:
     rev    0..1  how fast it spins
     mode         'roll', 'wind' (about to come at you), 'sleep', 'held', 'thrown'
     yours  > 0   it is bowling for you
     stun   > 0   dizzy */
export class Top extends Character {
  constructor(rig, dice) {
    super('top', rig, dice);
    this.tip = this.spring(60, 7); // how far over it leans
    this.hop = this.spring(220, 10);
    this.leanX = this.spring(110, 8);
    this.leanZ = this.spring(110, 8);
    this.pop = this.spring(260, 10); // eyes
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.turned = this.dice() * TAU;
    this.wheel = 0;
    this.speed = 0;
  }
  on(e) {
    if (e.type === 'topWhip') {
      this.hop.v += 5;
      this.pop.v += 5;
    } else if (e.type === 'topSkip') this.pop.v -= 5;
    else if (e.type === 'topDizzy') this.hop.v += 8;
    else if (e.type === 'topYours') this.pop.v += 9;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const { body, cap, eyes, tail } = this.part,
      asleep = f.mode === 'sleep',
      silly = f.stun > 0,
      wind = f.mode === 'wind' ? smooth(f.modeT / 0.55) : 0,
      held = f.mode === 'held',
      rev = asleep ? 0 : held ? 0.15 : f.rev || 0,
      size = f.r / RADIUS;
    this.speed = damp(this.speed, rev, asleep ? 2 : 6, dt);
    this.turned = (this.turned + dt * HUM * (0.12 + this.speed) * (this.speed > 0.01 ? 1 : 0)) % TAU;
    // The slower, the wider it staggers round its own point.
    const stagger = asleep ? 0 : silly ? 0.42 : 0.34 * (1 - this.speed) ** 1.6 * (1 - wind);
    this.wheel += dt * (silly ? 8 : 3.4 + 4 * this.speed);
    this.tip.to = asleep ? FLAT : 0;
    this.hop.to = held ? 0.25 : 0.28 * wind;
    this.leanX.to = clamp(this.trail.vx * 0.022, -0.3, 0.3) * (1 - wind);
    this.leanZ.to = clamp(this.trail.vz * 0.022, -0.3, 0.3) * (1 - wind);
    this.pop.to = wind * 0.35;
    this.stepSprings(dt);
    const snore = asleep ? Math.sin(this.age * 2.4) : 0,
      over = this.tip.x,
      // leaning as the floor has it, turned into its own right and forward
      c = Math.cos(this.face),
      s = Math.sin(this.face),
      forward = this.leanX.x * c + this.leanZ.x * s,
      right = -this.leanX.x * s + this.leanZ.x * c,
      shiver = wind * 0.05 * Math.sin(this.age * 70);
    this.root.scale.setScalar(size);
    this.root.position.y = this.up + Math.max(0, this.hop.x) + over * 0.42;
    this.model.rotation.set(
      forward + stagger * Math.cos(this.wheel) + this.bz * 0.4,
      0,
      over + shiver + right * -1 + stagger * Math.sin(this.wheel) - this.bx * 0.4,
    );
    const squash = 1 - this.sunk * 0.14 + 0.03 * snore;
    this.model.scale.set(2 - squash, squash, 2 - squash);
    body.set(0, this.turned, 0);
    tail.set(0.12 * Math.sin(this.age * 19) * this.speed, this.turned * 0.5, 0);
    const drag = 0.4 + 0.75 * this.speed;
    tail.scale.set(drag + 0.25, 1, drag + 0.25);
    cap.set(0.03 * snore, 0.1 * Math.sin(this.age * 1.9 + f.id) * (1 - wind), 0, 0, 0.02 * snore);
    const blink = Math.max(0, Math.cos(this.age * 2.1 + f.id)) ** 80,
      pop = 1 + clamp(this.pop.x, -0.3, 0.6);
    eyes.scale.set(pop, asleep ? 0.1 : silly ? 0.55 + 0.3 * Math.sin(this.age * 17) : pop * (1 - 0.88 * blink), 1);
    eyes.set(0, 0, silly ? 0.5 * Math.sin(this.age * 9) : 0, 0, 0, 0);
    if (rev > 0.55 || wind) {
      this.dust(effects, 'spin', dt, 12 + 40 * wind + 18 * rev, f.x, f.z, 0.06, 1.6, 0.25, 0.05);
      if (f.yours > 0 && this.dice() < 0.3) effects.sparks(f.x, f.z, 1, 3, 0, 0, 0.2);
    }
    // Snoring.
    if (asleep && snore > 0.97) this.dust(effects, 'snore', dt, 30, f.x, f.z, 1.1, 0.4, 0.3, 0.09);
    this.shade(effects, f.x, f.z, f.r * (1.2 - 0.6 * clamp(this.up / 16)));
  }
}
