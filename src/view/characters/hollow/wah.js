/** The Wah. It breathes with its whole foot: tips back till you can see what it had for supper, and comes down on it. */
import { TAU, clamp } from '../../../shared/math.js';
import { soundRun } from '../../../shared/shelter.js';
import { Character } from '../character.js';
import { RADIUS } from './wah-model.js';

const GAPE = 0.62; // radians the treadle lifts, wide open
const HIGH = 3.4;
const STREAKS = 130; // wisps a second in the draught

/* What it reads past x, z, face, r, id, enter:
     swell  0..1    tipping back           rock   -1 open .. 1 toe down
     pull   -1..1   the wind: in above 0   leap   0..1 over the wire
     mode           'walk', 'aim', 'waa', 'turn', 'wow', 'pant', 'choke', 'vault', 'reel' */
export class Wah extends Character {
  constructor(rig, dice) {
    super('wah', rig, dice);
    this.jaw = this.spring(260, 13);
    this.squash = this.spring(190, 9);
    this.loll = this.spring(110, 7);
    this.cheek = this.spring(210, 10);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.owed = this.air = 0;
  }
  landed() {
    super.landed();
    this.squash.v -= 7;
  }
  on(e) {
    if (e.type === 'wahwow') {
      this.jaw.v -= 3;
      this.squash.v -= 8;
      this.loll.v += 12;
    } else if (e.type === 'hello') {
      this.loll.v += 9;
      this.squash.v += 5;
    } else if (e.type === 'wahchoke') {
      this.cheek.v += 9;
      this.squash.v += 6;
    }
  }
  struck(dir, dmg) {
    super.struck(dir, dmg);
    this.squash.v -= 5;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const { mode } = f,
      rock = f.rock || 0,
      pull = f.pull || 0,
      choke = mode === 'choke' ? 1 : 0,
      tired = mode === 'pant' ? 1 : 0,
      silly = choke || f.stun > 0 || mode === 'reel' ? 1 : 0,
      full = mode === 'turn' ? 1 : 0,
      leap = clamp(f.leap || 0),
      arc = Math.sin(leap * Math.PI),
      pace = clamp(this.trail.pace * 0.5),
      waddle = Math.sin(this.trail.walked * 2.4) * pace,
      size = f.r / RADIUS;
    if (this.air > 0 && leap === 0) this.squash.v -= 9;
    this.air = leap;
    const say = this.flourish(1.15); // its own name, once, with the lid going up and down
    this.jaw.to = say
      ? 0.95 * say
      : rock < 0
        ? -rock
        : mode === 'wow'
          ? 0.55 * clamp(-pull)
          : tired
            ? 0.4
            : silly
              ? 0.5
              : 0.1 + 0.07 * Math.sin(this.age * 2.3);
    this.squash.to = full ? 0.12 : 0;
    this.cheek.to = full || choke ? 1 : 0;
    this.loll.to = tired || silly || say > 0.3 ? 1 : pull > 0 ? 0.4 : 0;
    this.stepSprings(dt);
    const pant = tired * 0.06 * Math.sin(this.age * 12),
      cough = choke * 0.2 * Math.max(0, Math.sin(this.age * 16)),
      fat = clamp(this.squash.x - this.sunk * 0.14 + pant * 0.5, -0.3, 0.35),
      open = Math.max(0, this.jaw.x + pant + cough),
      shiver = Math.abs(pull) * 0.02 * Math.sin(this.age * 67),
      { jaw, treadle, tongue, gear, eyes, lids } = this.part;
    this.root.scale.setScalar(size);
    this.root.position.y = this.up + arc * HIGH + 0.05 * Math.abs(waddle);
    const puffed = clamp(this.cheek.x, 0, 1.2);
    this.model.scale.set(1 - fat * 0.35 + 0.14 * puffed, 1 + fat * 0.6, 1 - fat * 0.35 - 0.05 * puffed);
    this.model.rotation.set(
      0.16 * Math.min(0, rock) +
        0.1 * Math.max(0, rock) +
        this.bz * 0.25 -
        0.4 * Math.cos(leap * Math.PI) * (leap > 0 ? 1 : 0),
      0.08 * waddle + shiver,
      -this.bx * 0.25 + 0.11 * waddle + silly * 0.06 * Math.sin(this.age * 9),
    );
    jaw.set(0, 0, shiver);
    treadle.set(-GAPE * open, 0, 0.02 * waddle - shiver);
    gear.set(open * 2.4, 0, 0);
    tongue.scale.set(1, 1, 0.55 + 0.75 * Math.max(0, this.loll.x));
    tongue.set(
      0.1 - 0.12 * open,
      0,
      0.12 * silly * Math.sin(this.age * 7),
      0,
      0.03 * Math.sin(this.age * 23) * clamp(pull),
    );
    const pop = 1 + 0.18 * clamp(f.swell || 0) + 0.25 * choke,
      blink = Math.max(0, Math.cos(this.age * 1.3 + f.id)) ** 70,
      lid = clamp(0.5 + 0.35 * tired - 0.5 * (f.swell || 0) - 0.5 * choke + blink + 0.3 * full);
    eyes.scale.setScalar(pop);
    eyes.set(0, 0, silly * 0.2 * Math.sin(this.age * 10));
    lids.scale.set(pop, pop, pop);
    lids.set(-1.1 + 1.25 * lid, 0, 0);
    this.foot('lfront', waddle, 1);
    this.foot('rback', waddle, 1);
    this.foot('rfront', waddle, -1);
    this.foot('lback', waddle, -1);
    if (dt > 0 && pull) this.wind(f, W, dt, effects, pull);
    this.shade(effects, f.x, f.z, f.r * (1.25 - 0.35 * arc - 0.6 * clamp(this.up / 16)));
  }
  foot(name, waddle, side) {
    const lift = Math.max(0, waddle * side);
    this.part[name].set(0, 0, 0, 0, 0.26 * lift, 0.18 * waddle * side);
  }
  /** Which way everything is going, and where it isn't because something is in the way. */
  wind(f, W, dt, effects, pull) {
    const k = Math.abs(pull);
    for (this.owed += dt * STREAKS * k; this.owed >= 1; this.owed--) {
      const a = this.dice() * TAU,
        ux = Math.cos(a),
        uz = Math.sin(a),
        far = Math.min(soundRun(W.strings, f.x, f.z, ux, uz, 13), 13) - 0.3,
        from = f.r + 0.8 + this.dice() * Math.max(0, far - f.r - 0.8);
      if (from > far) continue;
      if (pull > 0) effects.drawn(f.x + ux * from, f.z + uz * from, -ux, -uz, from - f.r * 0.6);
      else effects.drawn(f.x + ux * from * 0.6, f.z + uz * from * 0.6, ux, uz, Math.min(4, far - from * 0.6));
    }
  }
}
