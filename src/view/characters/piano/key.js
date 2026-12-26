/** The Metronome's winding key, loose: it stands on its stem and spins like a top, and when it is spent it falls like a coin. */
import { clamp } from '../../../shared/math.js';
import { Character } from '../character.js';

const TALL = 2.5, // it is drawn longer in the stem than the one in the case, so it reads from above
  WIDE = 1.5,
  FRESH = 38, // radians a second, as the rules start it
  FOOT = 0.06;

export class Key extends Character {
  constructor(rig, dice) {
    super('key', rig, dice);
    this.over = this.spring(70, 9); // 0 on its stem, 1 on its side
    this.lean = this.spring(60, 7);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.turn = this.wobble = this.rolled = 0;
  }
  landed() {}
  on(e) {
    if (e.type === 'die') this.over.x = 0.9;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const lying = f.mode === 'reel' && f.modeT < 0.95,
      tired = 1 - clamp(f.spin / FRESH),
      { trail, part } = this;
    this.over.to = lying ? 1 : 0;
    this.over.tune(lying ? 190 : 80, lying ? 11 : 9);
    this.lean.to = f.mode === 'run' ? clamp(trail.pace / 7.5) * 0.24 : 0;
    this.stepSprings(dt);
    this.turn = (this.turn + f.spin * dt) % (Math.PI * 200);
    this.wobble += dt * (5 + 7 * (1 - tired));
    this.rolled += trail.moved * 1.4;
    const over = clamp(this.over.x, -0.1, 1.15),
      // A top that is running down leans out further and further and swings round slowly.
      nod = (0.05 + tired * 0.34) * (1 - over),
      { root, model } = this;
    root.scale.setScalar(this.size);
    root.rotation.set(0, Math.PI / 2 - f.face, 0);
    model.rotation.set(this.lean.x + Math.cos(this.wobble) * nod + over * 1.45, 0, Math.sin(this.wobble) * nod);
    model.position.set(0, FOOT + over * 0.95, 0);
    // As modelled the stem lies along x: stood up, x is up.
    part.key.rotation.set(0, (1 - over) * this.turn + over * this.rolled, Math.PI / 2, 'YXZ');
    part.key.position.set(0, 0, 0);
    part.key.scale.set(TALL, WIDE, WIDE);
    this.shade(effects, f.x, f.z, 0.95);
    if (trail.pace > 3) this.dust(effects, 'key', dt, 26, f.x, f.z, 0.08, 0.7, 0.26, 0.06);
  }
}
