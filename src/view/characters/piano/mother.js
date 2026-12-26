/** The Dust Mother. All bulk and appetite: she wallows as she walks, swells until her eyes pop, and then is nothing but mouth. */
import { TAU, clamp, damp, smooth } from '../../../shared/math.js';
import { soundRun } from '../../../shared/shelter.js';
import { Character } from '../character.js';
import { RADIUS } from './mother-model.js';

const HIGH = 3.4; // units she clears, going over
const STREAKS = 120; // wisps a second drawn into her
const SHUT = 0.16; // how open her mouth hangs when she isn't using it

/* What it reads past x, z, face, r, id, enter:
     swell  0..1  filling up, before she breathes
     draw   0..1  how hard she is breathing in
     leap   0..1  over the wire
     mode         'walk', 'aim', 'breathe', 'pant', 'choke', 'vault', 'reel' */
export class Mother extends Character {
  constructor(rig, dice) {
    super('mother', rig, dice);
    this.puff = this.spring(150, 8); // fat above 0, flat below
    this.jaw = this.spring(190, 13);
    this.bun = this.spring(120, 6);
    this.flap = this.spring(80, 6);
    this.turn = this.spring(80, 8);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.was = face;
    this.big = 0;
    this.air = this.owed = 0;
  }
  landed() {
    super.landed();
    this.puff.v -= 6;
    this.bun.v += 7;
  }
  on(e) {
    if (e.type === 'eaten') {
      this.puff.v += 5;
      this.jaw.x = 0;
      this.jaw.v = 0;
    } else if (e.type === 'hello') {
      this.puff.v += 4;
      this.bun.v += 12;
    } else if (e.type === 'choke') {
      this.puff.v -= 6;
      this.bun.v -= 9;
    } else if (e.type === 'die') {
      // The lint goes everywhere. What held it together rolls off by itself.
      const r = this.root.scale.x;
      for (const name in this.part) if (name !== 'bun') this.part[name].scale.setScalar(1e-3);
      for (const y of [0.3, 0.9, 1.6, 2.2])
        this.dust(this.effects, `gone${y}`, 0.1, 160 * r, this.x, this.z, y * r, 4.2, 1.1 * r, 0.05);
    }
  }
  struck(dir, dmg) {
    super.struck(dir, dmg * 0.6);
    this.puff.v -= 4;
    this.dust(this.effects, 'beaten', 0.1, 110, this.x, this.z, 1.4, 2.4, 0.8, 0.045);
  }
  pose(f, W, dt, effects) {
    this.effects = effects;
    this.follow(f, dt);
    this.big = this.big ? damp(this.big, f.r, 7, dt) : f.r;
    const size = this.big / RADIUS,
      proud = this.flourish(1.1), // she fills up until her eyes stand out, looks round at you all, and lets it go
      swell = Math.max(smooth(f.swell || 0), proud),
      draw = clamp(f.draw || 0),
      leap = clamp(f.leap || 0),
      choke = f.mode === 'choke' ? 1 : 0,
      tired = f.mode === 'pant' ? 1 : 0,
      silly = f.stun > 0 || choke ? 1 : 0,
      pace = clamp(this.trail.pace * 0.5),
      arc = Math.sin(leap * Math.PI);
    if (this.air > 0 && leap === 0) {
      this.puff.v -= 9;
      this.bun.v += 11;
      this.flap.v += 9;
      this.dust(effects, 'down', 0.1, 220 * size, f.x, f.z, 0.1, 4.5, 0.9 * size, 0.05);
    }
    this.air = leap;
    this.puff.to =
      0.2 * swell * (1 - draw) - 0.1 * draw + 0.16 * Math.abs(Math.cos(leap * Math.PI)) * (leap > 0 ? 1 : 0);
    this.jaw.to =
      f.mode === 'breathe' || (this.hail > 0.95 && this.hail < 1.35)
        ? 1
        : silly
          ? 0.55
          : tired
            ? 0.4
            : SHUT * (1 - swell);
    this.flap.to = 1.05 * draw - 0.5 * arc;
    this.bun.to = 0.25 * swell - 0.5 * draw;
    this.turn.v += clamp(this.was - f.face, -0.5, 0.5) * 6;
    this.was = f.face;
    this.stepSprings(dt);

    const pant = tired * 0.05 * Math.sin(this.age * 11),
      cough = choke * 0.09 * Math.max(0, Math.sin(this.age * 17)),
      hum = draw * 0.018 * Math.sin(this.age * 61),
      fat = clamp(this.puff.x + pant - cough + hum - this.sunk * 0.16, -0.35, 0.4),
      wide = 1 + fat * 0.75,
      waddle = Math.sin(this.trail.walked * 1.9) * pace,
      jaw = Math.max(0.06, this.jaw.x),
      { body, bun, curlsL, curlsR, left, right, eyes, lids, mouth, lips, nose } = this.part;
    this.root.scale.setScalar(size);
    this.root.position.y = this.up + arc * HIGH;
    this.model.scale.set(wide, 1 + fat * 0.45, wide);
    this.model.rotation.set(
      -0.13 * swell +
        0.2 * draw +
        0.22 * cough * 4 +
        this.bz * 0.3 -
        0.3 * Math.cos(leap * Math.PI) * (leap > 0 ? 1 : 0),
      0.1 * waddle,
      -this.bx * 0.3 + 0.1 * waddle + this.turn.x * 0.2 + silly * 0.05 * Math.sin(this.age * 8),
    );
    body.set(0, 0, 0.02 * Math.sin(this.age * 1.6));
    // The bun, the curls and the ears all lean into the draught.
    const sway = this.turn.x * 0.35 + 0.1 * waddle;
    bun.set(this.bun.x + 0.05 * Math.sin(this.age * 2.3), 0, sway);
    curlsL.set(0.5 * this.flap.x, 0, sway - 0.06 * waddle);
    curlsR.set(0.5 * this.flap.x, 0, sway + 0.06 * waddle);
    const shiver = draw * 0.09 * Math.sin(this.age * 37);
    left.set(-this.flap.x + shiver, 0, sway - 0.2 * arc - 0.12 * swell);
    right.set(-this.flap.x - shiver, 0, sway + 0.2 * arc + 0.12 * swell);
    const pop = 1 + 0.16 * swell * (1 - draw) + 0.2 * choke,
      blink = Math.max(0, Math.cos(this.age * 1.4 + f.id)) ** 70;
    eyes.scale.set(pop, pop, pop);
    // How much of each eye the lid has.
    const lid = clamp(0.62 + 0.3 * tired - 0.75 * swell - 0.6 * choke + blink + 0.25 * draw);
    lids.scale.set(pop, Math.max(0.05, lid), pop);
    lids.set(0.75 * (1 - lid) - 0.35, 0, 0);
    mouth.scale.set(0.45 + 0.75 * jaw, 0.1 + 1.15 * jaw, 1);
    lips.scale.set(0.47 + 0.77 * jaw, 0.13 + 1.2 * jaw, 0.8 + 0.5 * jaw);
    nose.set(0.1 * Math.sin(this.age * 19) * swell, 0, 0, 0, 0.12 * jaw, 0);
    if (dt > 0 && draw > 0.05) this.draught(f, W, dt, effects, draw);
    if (pace > 0.2 && !arc) this.dust(effects, 'sweep', dt, 26 * pace, f.x, f.z, 0.1, 0.9, 0.7 * size, 0.04);
    this.shade(effects, f.x, f.z, this.big * (1.18 - 0.3 * arc - 0.6 * clamp(this.up / 16)));
  }
  /** Dust running in along the boards from everywhere she can get at. Where a wire stops the draught none comes, so you can see what is safe. */
  draught(f, W, dt, effects, draw) {
    this.owed += dt * STREAKS * draw;
    for (; this.owed >= 1; this.owed--) {
      const a = this.dice() * TAU,
        ux = Math.cos(a),
        uz = Math.sin(a),
        far = Math.min(soundRun(W.strings, f.x, f.z, ux, uz, 14), 14) - 0.3,
        from = f.r + 1.2 + this.dice() * Math.max(0, far - f.r - 1.2);
      if (from > far) continue;
      effects.drawn(f.x + ux * from, f.z + uz * from, -ux, -uz, from - f.r * 0.7);
    }
  }
}
