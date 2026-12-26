/** The Fan, a lady of moods. Shut, she is all posture; and then, snap, she is a peacock. Blown out, she droops one rib at a time. */
import { clamp, damp, smooth } from '../../../shared/math.js';
import { soundRun } from '../../../shared/shelter.js';
import { Character } from '../character.js';
import { BLADES, RADIUS, SPREAD } from './fan-model.js';
import { repainted } from '../../build/paint.js';

const WIDE = 0.56, // radians either side the wind reaches, and how far, as the rules have it
  REACH = 11.5,
  STREAKS = 95; // wisps a second

// The Leading Lady: midnight blue and scarlet, and twice the gold.
const LADY = { 0: 0x1d3f9e, 1: 0x101f5c, 3: 0xffd24a, 8: 0xff3d2e };

/* What it reads past x, z, face, r, id, enter:
     open  0..1  how far spread
     blow  0..1  how hard it is blowing
     wind  0..1  winding up
     leap  0..1  over your head, as the Leading Lady goes
     mode        'walk', 'aim', 'blow', 'poise' (to stab), 'stab', 'gasp' */
export class Fan extends Character {
  constructor(rig, dice) {
    super('fan', rig, dice);
    this.own = rig.material.map;
    this.spread = this.spring(300, 14);
    this.tilt = this.spring(150, 11); // forward above 0
    this.flap = this.spring(260, 9);
    this.tail = this.spring(60, 5);
    this.blades = Array.from({ length: BLADES }, (_, i) => this.part[`b${i}`]);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.was = face;
    this.owed = 0;
    this.ruffle = 0;
  }
  on(e) {
    if (e.type === 'fanBlow') {
      this.tilt.v += 9;
      this.flap.v += 8;
    } else if (e.type === 'fanTurn') this.flap.v += 4;
    else if (e.type === 'fanStab') this.tilt.v += 12;
  }
  struck(dir, dmg) {
    super.struck(dir, dmg);
    this.spread.v += 9;
    this.flap.v -= 8;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    this.rig.material.map = f.champion ? repainted(this.own, LADY) : this.own;
    const { sticks, head, eyes, tassel, left, right } = this.part,
      silly = f.stun > 0 || f.mode === 'reel',
      tired = f.mode === 'gasp' || silly ? 1 : 0,
      stab = f.mode === 'stab' || f.mode === 'poise',
      wind = smooth(f.wind || 0),
      blow = clamp(f.blow || 0),
      pace = clamp(this.trail.pace * 0.3),
      step = Math.sin(this.trail.walked * 3.1);
    this.spread.to = tired ? Math.max(0.45, f.open || 0) : Math.max(stab ? 0 : 0.09, f.open || 0);
    this.tilt.to =
      f.mode === 'stab'
        ? 1.35
        : f.mode === 'poise'
          ? -0.5 * wind
          : f.mode === 'aim'
            ? -0.5 * wind
            : tired
              ? -0.3
              : -0.16 + blow * (0.42 * Math.sin(this.age * 15) - 0.1);
    this.flap.to = 0;
    this.tail.v += clamp(this.was - f.face, -0.5, 0.5) * 7;
    this.was = f.face;
    this.stepSprings(dt);
    this.ruffle = damp(this.ruffle, blow, 8, dt);
    const open = clamp(this.spread.x, 0, 1.12),
      bob = f.mode === 'walk' ? Math.abs(step) * pace : 0,
      breath = tired * Math.sin(this.age * 9);
    this.root.scale.setScalar(this.size * (f.r / RADIUS));
    const leap = clamp(f.leap || 0);
    this.root.position.y = this.up + 0.14 * bob + 4.2 * Math.sin(leap * Math.PI);
    this.model.scale.set(1 + this.sunk * 0.1, 1 - this.sunk * 0.14, 1 + this.sunk * 0.1);
    this.model.rotation.set(
      this.tilt.x * 0.3 + this.bz * 0.4 + 0.04 * breath,
      0,
      -this.bx * 0.4 + 0.09 * step * pace + this.tail.x * 0.2,
    );
    if (leap > 0) this.model.rotation.y = smooth(leap) * Math.PI * 4; // two turns, for the gallery
    // Stabbing, all of her is the point.
    sticks.set(this.tilt.x * (stab ? 1.05 : 0.6) + 0.07 * this.flap.x, 0, 0);
    for (let i = 0; i < BLADES; i++) {
      const k = i / (BLADES - 1) - 0.5, // -0.5..0.5 across her
        droop = tired * 0.3 * Math.sin(this.age * 2.2 + i * 0.9) * k,
        flutter = this.ruffle * 0.035 * Math.sin(this.age * 47 + i * 1.7);
      this.blades[i].set(flutter + 0.05 * breath * Math.abs(k), 0, -k * SPREAD * open - droop + flutter);
      this.blades[i].scale.set(0.45 + 0.55 * clamp(open), 1, 1);
    }
    const blink = Math.max(0, Math.cos(this.age * 1.8 + f.id)) ** 80,
      nod = 0.1 * Math.sin(this.age * 1.3 + f.id) * (1 - tired);
    head.set(0.15 * tired + 0.1 * wind, 0, nod + 0.12 * breath * tired);
    head.scale.set(1 + 0.16 * blow - 0.05 * wind, 1 + 0.12 * wind - 0.08 * blow, 1); // cheeks full
    eyes.set(0.15 * tired, 0, nod, 0, 0.02 * wind, 0.02);
    eyes.scale.set(
      1,
      tired
        ? 0.35 + 0.1 * breath
        : blow > 0.3
          ? 0.28
          : (1 - 0.88 * blink) * (1 + 0.15 * wind - 0.35 * (stab ? wind : 0)),
      1,
    );
    tassel.set(0.25 * pace + 0.5 * blow, this.tail.x + 0.2 * step * pace, 0.12 * Math.sin(this.age * 2.7));
    left.set(0.5 * step * pace, 0, 0, 0, 0.1 * Math.max(0, step) * pace, 0.16 * step * pace);
    right.set(-0.5 * step * pace, 0, 0, 0, 0.1 * Math.max(0, -step) * pace, -0.16 * step * pace);
    if (dt > 0 && blow > 0.05) this.gale(f, W, dt, effects, blow);
    this.shade(effects, f.x, f.z, f.r * (1.15 + 0.3 * open - 0.6 * clamp(this.up / 16)));
  }
  /** Streaks running out along the floor from her, as far as a wire lets them, so you can see where the wind is and where it isn't. */
  gale(f, W, dt, effects, blow) {
    this.owed += dt * STREAKS * blow;
    for (; this.owed >= 1; this.owed--) {
      const a = f.face + (this.dice() * 2 - 1) * WIDE,
        ux = Math.cos(a),
        uz = Math.sin(a),
        far = soundRun(W.strings, f.x, f.z, ux, uz, REACH) - 0.2,
        from = f.r + this.dice() * Math.max(0, far - f.r) * 0.7;
      if (far - from < 0.6) continue;
      effects.drawn(f.x + ux * from, f.z + uz * from, ux, uz, Math.min(far - from, 4.5));
    }
  }
}
