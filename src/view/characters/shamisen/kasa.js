/** The Umbrella. One foot, so it hops; one eye, so it stares. Shut it is a bean-pole with its tongue out. Open it is a cartwheel. Inside out it is mortified. */
import { TAU, clamp, damp, lerp, smooth } from '../../../shared/math.js';
import { Character } from '../character.js';
import { PANELS, RADIUS } from './kasa-model.js';

// radians each panel stands off the pole
const SHUT = 0.24,
  OPEN = 1.2,
  OUT = 2.05;
const HIGH = 1.15; // units it clears in a hop: enough for a wire
const AWAY = 4.6; // and going off over a trap
const OVER = 3.6; // ...and afloat: well over your head
const BEAT = 0.5; // seconds to a hop, as the rules have it

/* What it reads past x, z, face, r, id, enter:
     open  0..1
     wind  0..1  opening, or leaning back to ride
     leap  0..1  out of a trap, and floating down
     high  0..1  over your head, raining
     mode        'hop', 'aim', 'whirl', 'lean', 'ride', 'flipped', 'vault', 'reel' */
export class Kasa extends Character {
  constructor(rig, dice) {
    super('kasa', rig, dice);
    this.ribs = this.spring(240, 11, SHUT);
    this.lean = this.spring(120, 10);
    this.lick = this.spring(90, 6); // the tongue is always late
    this.tall = this.spring(280, 11);
    this.panels = Array.from({ length: PANELS }, (_, i) => this.part[`p${i}`]);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.ribs.rest(SHUT);
    this.turned = 0;
    this.whirl = 0;
    this.beat = 0;
    this.wet = 0;
  }
  on(e) {
    if (e.type === 'kasaFlip') {
      this.ribs.v += 24;
      this.lick.v += 10;
      this.lean.v -= 7;
    } else if (e.type === 'kasaPat') this.tall.v -= 5;
    else if (e.type === 'hello') {
      this.ribs.v += 16;
      this.lick.v += 12;
    } else if (e.type === 'kasaWhirl') this.ribs.v += 5;
    else if (e.type === 'die') for (const p of this.panels) p.scale.x = 1;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const { crown, pole, face, lid, tongue, foot } = this.part,
      silly = f.mode === 'flipped' || f.mode === 'reel' || f.stun > 0,
      riding = f.mode === 'ride',
      whirling = f.mode === 'whirl' || riding,
      leap = clamp(f.leap || 0),
      floating = f.mode === 'float' ? 1 : 0,
      // Going up it is a kite, and coming down a stone.
      high = smooth(f.high || 0),
      arc = leap > 0 ? Math.sin(leap ** 0.6 * Math.PI) : 0,
      hopping = f.mode === 'hop' && !(f.enter > 0),
      wind = smooth(f.wind || 0),
      twirl = this.flourish(1.15); // up it goes, round it goes, and down
    const beat = hopping ? (f.modeT / BEAT) % 1 : 0,
      up = hopping ? Math.sin(beat * Math.PI) * clamp(this.trail.pace * 0.4 + 0.3) : 0;
    if (beat < this.beat) {
      this.tall.v -= 6;
      this.lick.v += 4;
      this.dust(effects, 'hop', 0.05, 90, f.x, f.z, 0.06, 1.2, 0.3);
    }
    this.beat = beat;
    this.ribs.to = silly
      ? OUT
      : lerp(SHUT, OPEN, clamp(Math.max(f.open || 0, twirl * 1.3))) + 0.08 * Math.sin(this.age * 21) * arc;
    if (floating && f.wind) this.ribs.to = lerp(OPEN, SHUT + 0.35, wind); // it draws itself in to drop
    this.lean.to = riding ? 1 : f.mode === 'lean' ? -0.55 * wind : -0.6 * twirl;
    this.tall.to = f.mode === 'aim' ? -0.14 * wind : 0;
    this.lick.to = silly ? 0.9 : riding ? 1.3 : 0.12 * Math.sin(this.age * 3);
    this.stepSprings(dt);
    this.whirl = damp(
      this.whirl,
      whirling ? 15 : twirl > 0.2 ? 9 : f.mode === 'lean' ? 6 : floating ? 7 - 6 * wind : arc * 5,
      5,
      dt,
    );
    this.turned = (this.turned + this.whirl * dt) % TAU;
    const tall = clamp(this.tall.x - this.sunk * 0.12, -0.35, 0.3),
      ribs = this.ribs.x,
      spread = Math.sin(clamp(ribs, 0, Math.PI)),
      size = this.size,
      lean = this.lean.x;
    this.root.scale.setScalar(size);
    this.root.position.y =
      this.up + HIGH * up + AWAY * arc + 0.25 * Math.max(0, lean) + high * (OVER + 0.25 * Math.sin(this.age * 3.1));
    this.model.scale.set(1 - tall * 0.4, 1 + tall, 1 - tall * 0.4);
    // Riding, it is right over on its rim with the canopy to you.
    this.model.rotation.set(
      0.72 * lean + 0.16 * up - (silly ? 0.18 : 0) + this.bz * 0.3 + high * 0.1 * Math.sin(this.age * 2.3),
      0,
      -this.bx * 0.3 + (silly ? 0.16 * Math.sin(this.age * 6) : 0.05 * Math.sin(this.age * 2)),
    );
    crown.set(0, this.turned, 0);
    for (let i = 0; i < PANELS; i++) {
      const flap = 0.05 * Math.sin(this.age * 19 + i * 2.3) * (0.2 + arc + (silly ? 1 : 0));
      // Hung from the ferrule it swings out from the pole. Shut, one lies over the next.
      this.panels[i].set(-(ribs + flap + (ribs < 0.5 ? (i % 2) * 0.05 : 0)), (i / PANELS) * TAU, 0);
      this.panels[i].scale.x = 0.2 + 0.8 * clamp(spread * 1.07);
    }
    pole.set();
    // Where the paper in front of its eye has got to.
    const out = 0.34 + 0.3 * (1 - clamp((ribs - SHUT) / (OPEN - SHUT))),
      blink = Math.max(0, Math.cos(this.age * 1.3 + f.id)) ** 90;
    face.set(
      -0.28,
      0,
      0,
      silly ? 0.06 * Math.cos(this.age * 11) : 0,
      silly ? 0.06 * Math.sin(this.age * 11) : 0,
      out - 0.42,
    );
    lid.set(-0.28 + 0.2, 0, silly ? 0.2 : 0, 0, 0.02, out - 0.42);
    face.scale.setScalar(1 + 0.12 * wind + 0.08 * (silly ? 1 : 0));
    lid.scale.set(
      face.scale.x,
      clamp(0.3 + blink * 1.4 - 0.4 * wind + (silly ? 0.35 : 0) + (riding ? 0.25 : 0), 0.05, 1.3),
      face.scale.x,
    );
    tongue.set(
      -0.35 * this.lick.x,
      0,
      0.3 * Math.sin(this.age * 2.6) + (silly ? 0.4 * Math.sin(this.age * 7) : 0),
      0,
      0,
      out - 0.42,
    );
    tongue.scale.set(1, 1 + 0.5 * Math.abs(this.lick.x), 1 + 0.4 * this.lick.x);
    foot.set(-0.5 * up + 0.9 * Math.max(0, lean), silly ? 0.4 * Math.sin(this.age * 8) : 0, 0, 0, 0.1 * up);
    // Rain shaken off it.
    if (whirling) this.dust(effects, 'spray', dt, 40, f.x, f.z, 1.3, 3.2, 0.25, 0.05);
    const wide = 0.7 + 1.35 * clamp(spread);
    // Overhead, the shadow is what there is to watch: it draws together as the thing makes up its mind.
    if (floating) {
      this.shade(effects, f.x, f.z, lerp(2.6, 1.7, wind));
      this.shade(effects, f.x, f.z, lerp(1.9, 1.7, wind));
    } else this.shade(effects, f.x, f.z, wide * (1.1 - 0.3 * arc - 0.12 * up - 0.4 * clamp(this.up / 16)));
  }
}
export { RADIUS };
