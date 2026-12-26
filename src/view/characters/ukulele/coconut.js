/** The Coconut: rocks like a baby, rolls like a cannonball. And its halves, which are tops until they fall over. */
import { clamp, smooth, TAU } from '../../../shared/math.js';
import { Character } from '../character.js';
import { HALF, RADIUS } from './coconut-model.js';

/* What it reads past x, z, face, r, id, enter, hp, maxHp:
     mode   'walk', 'aim', 'roll', 'reel', or on a wire: 'held', 'thrown'
     wind   0..1  rocking, before it bowls
     spin   radians rolled */
export class Coconut extends Character {
  constructor(rig, dice) {
    super('coconut', rig, dice);
    this.squash = this.spring(260, 10);
    this.tuft = this.spring(110, 6);
    this.gape = this.spring(200, 11);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.turned = 0;
  }
  on(e) {
    if (e.type !== 'cococrack') return;
    this.squash.v -= 9;
    this.tuft.v += 9;
    this.flash = 1;
  }
  landed() {
    super.landed();
    this.squash.v -= 7;
    this.tuft.v += 8;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const rolling = f.mode === 'roll' || f.mode === 'thrown' || f.mode === 'held',
      silly = !rolling && (f.stun > 0 || f.mode === 'reel') ? 1 : 0,
      wind = smooth(f.wind || 0),
      size = f.r / RADIUS,
      pace = clamp(this.trail.pace * 0.5);
    this.squash.to = 0;
    this.gape.to = wind * 0.7 + silly * 0.6 + (rolling ? 0.9 : 0);
    this.tuft.to = -0.3 * wind;
    this.stepSprings(dt);
    // Head over heels while it rolls; and when it stops, the nearest way up.
    if (rolling) this.turned = (f.spin || 0) % TAU;
    else {
      if (this.turned > Math.PI) this.turned -= TAU;
      this.turned *= Math.exp(-dt * 9);
    }
    const waddle = Math.sin(this.trail.walked * 2.7) * pace * (rolling ? 0 : 1),
      rock = Math.sin(W.t * 11.5) * wind * 0.42,
      fat = clamp(this.squash.x - this.sunk * 0.2, -0.3, 0.3),
      { body, tuft, eyes, mouth, crackA, crackB, heel, toe } = this.part;
    this.root.scale.setScalar(size);
    this.root.position.y = this.up + 0.05 * Math.abs(waddle);
    this.model.scale.set(1 - fat * 0.5, 1 + fat, 1 - fat * 0.5);
    this.model.rotation.set(
      this.bz * 0.25 + rock,
      0,
      0.16 * waddle - this.bx * 0.25 + silly * 0.13 * Math.sin(this.age * 9),
    );
    body.set(this.turned - 0.12 * wind, silly * 0.3 * Math.sin(this.age * 4), 0);
    tuft.set(this.tuft.x - 0.6 * pace * (rolling ? 1 : 0.2), 0, -0.4 * waddle);
    const blink = Math.max(0, Math.cos(this.age * 1.6 + f.id)) ** 80,
      cross = silly * 0.16;
    eyes.scale.set(1, (1 - 0.86 * blink) * (1 + 0.12 * wind), 1);
    eyes.set(0, 0, silly * 0.25 * Math.sin(this.age * 11), 0, cross * 0.2, 0);
    const gape = Math.max(0.1, this.gape.x);
    mouth.scale.set(0.8 + 0.5 * gape, 0.45 + 1.1 * gape, 1);
    const lost = f.maxHp - f.hp;
    crackA.scale.setScalar(lost > 0.5 ? 1 : 1e-3);
    crackB.scale.setScalar(lost > 1.5 ? 1 : 1e-3);
    const hide = rolling ? 1e-3 : 1;
    heel.scale.setScalar(hide);
    toe.scale.setScalar(hide);
    heel.set(0, -0.15, 0, 0, 0.3 * Math.max(0, waddle), 0.3 * waddle);
    toe.set(0, 0.15, 0, 0, 0.3 * Math.max(0, -waddle), -0.3 * waddle);
    if (f.mode === 'roll') this.dust(effects, `roll${f.id}`, dt, 24, f.x, f.z, 0.1, 1.2, 0.5, 0.07);
    if (wind > 0.2) this.dust(effects, `rock${f.id}`, dt, 14 * wind, f.x, f.z, 0.1, 1.6, 0.3, 0.06);
    this.shade(effects, f.x, f.z, f.r * (1.2 - 0.65 * clamp(this.up / 16)));
  }
}

/* What it reads: mode 'walk' (spinning), 'tip', 'lie', 'aim', 'reel'; tip 0..1; wind 0..1; spin radians; half: 1 or -1 */
export class Husk extends Character {
  constructor(rig, dice) {
    super('husk', rig, dice);
    this.slop = this.spring(70, 4);
    this.hop = this.spring(200, 12);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.hop.v = 11;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const spinning = f.mode === 'walk' ? 1 : f.mode === 'aim' ? smooth(f.wind) : f.mode === 'tip' ? 1 - f.tip : 0,
      tip = smooth(f.tip || 0),
      size = f.r / HALF;
    this.slop.v += (this.trail.vx * 0.01 + 0.4 * Math.sin(this.age * 7)) * dt * 14;
    this.stepSprings(dt);
    const lean = 0.2 * spinning + 0.62 * tip,
      // A top leans round and round as it goes; down, it only rocks.
      round = this.age * (3 + 5 * spinning),
      rock = 0.16 * tip * Math.sin(this.age * 5) * Math.exp(-Math.max(0, f.modeT) * 0.5),
      { bowl, eyes, splash } = this.part;
    this.root.scale.setScalar(size);
    this.root.position.y = this.up + Math.max(0, this.hop.x) - 0.1 * tip;
    this.root.rotation.set(0, 0, 0);
    this.model.rotation.set(
      lean * Math.cos(round) * (1 - tip) + tip * (0.5 + rock) + this.bz * 0.3,
      0,
      lean * Math.sin(round) * (1 - tip) + tip * rock - this.bx * 0.3,
    );
    bowl.set(0, -(f.spin || 0) * (1 - tip * 0.98), 0);
    const pop = 1 + 0.18 * spinning;
    eyes.scale.set(pop, pop * (f.half < 0 ? 0.8 : 1), pop);
    splash.set(this.slop.x * 0.2, 0, 0);
    splash.scale.setScalar(1 + 0.18 * Math.sin(this.age * 6));
    if (spinning > 0.5) this.dust(effects, `top${f.id}`, dt, 12, f.x, f.z, 0.06, 1, 0.24, 0.06);
    this.shade(effects, f.x, f.z, f.r * (1.05 - 0.6 * clamp(this.up / 16)));
  }
}
