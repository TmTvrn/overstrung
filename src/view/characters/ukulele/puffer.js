/** The Puffer. Nothing about it is solid: it wobbles full, sags half full, and flat it is a very sad towel. */
import { clamp, damp, smooth } from '../../../shared/math.js';
import { Character } from '../character.js';
import { RADIUS } from './puffer-model.js';

const HIGH = 4.6; // units up in the middle of a jump

/* What it reads past x, z, face, r, id, enter, hp:
     air    0 flat .. 1 tight
     leap   0..1  through a jump, or over the waist
     toX, toZ     where that comes down
     spin   radians, let go
     wind   0..1  lips out, about to come at you on one breath
     mode   'walk', 'aim', 'squat', 'leap', 'tight', 'loose', 'jet', 'flat', 'away', 'reel' */
export class Puffer extends Character {
  constructor(rig, dice) {
    super('puffer', rig, dice);
    this.wob = this.spring(210, 6);
    this.flap = this.spring(140, 8);
    this.pout = this.spring(180, 10);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.big = 0;
    this.was = 0;
  }
  landed() {
    super.landed();
    this.wob.v -= 8;
  }
  on(e) {
    if (e.type === 'pufferboing') this.wob.v += 7;
    else if (e.type === 'pufferpop') {
      this.wob.v += 14;
      this.flap.v += 14;
    } else if (e.type === 'pufferjet') {
      this.wob.v -= 16;
      this.pout.v += 12;
    } else if (e.type === 'pufferjump') this.wob.v += 9;
    else if (e.type === 'hello') this.wob.v += 11;
    else if (e.type === 'pufferflat') this.wob.v -= 5;
  }
  struck(dir, dmg) {
    super.struck(dir, dmg);
    this.wob.v -= 7;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    this.big = this.big ? damp(this.big, f.r, 16, dt) : f.r;
    const air = clamp(f.air ?? 0.35),
      leap = clamp(f.leap || 0),
      away = f.mode === 'away' ? 1 : 0,
      loose = f.mode === 'loose' ? 1 : 0,
      jet = f.mode === 'jet' ? 1 : 0,
      pucker = smooth(clamp(f.wind || 0)),
      flat = smooth(1 - air / 0.3) * (loose || jet ? 0 : 1),
      tight = smooth((air - 0.6) / 0.4),
      silly = f.mode === 'flat' || f.stun > 0 ? 1 : 0,
      filling = f.mode === 'aim' ? 1 : this.flourish(1.1), // a kiss for the back row, both fins going
      arc = Math.sin(leap * Math.PI);
    if (this.was > 0 && leap === 0) this.wob.v -= 13;
    this.was = leap;
    this.wob.to =
      f.mode === 'squat' ? -0.2 : pucker ? 0.16 * pucker + 0.05 * Math.sin(this.age * 47) * pucker : 0.06 * tight;
    this.flap.to = filling ? 0.9 * filling * Math.sin(this.age * 18) : 0.35 * Math.sin(this.age * (2.4 + 9 * arc));
    this.pout.to =
      jet || pucker
        ? 1.9 * Math.max(jet, pucker) + 0.35 * Math.sin(this.age * 60) * pucker
        : filling > 0.2
          ? 0.9 + 0.5 * Math.sin(this.age * 9)
          : loose
            ? 1.5
            : tight
              ? 0.1
              : 0.35;
    this.stepSprings(dt);
    const size = (this.big / RADIUS) * (1 + 0.02 * tight * Math.sin(this.age * 31)),
      wob = clamp(this.wob.x, -0.4, 0.4),
      bob = Math.max(0, Math.sin(this.age * 5.2)) * clamp(this.trail.pace * 0.5) * (1 - flat),
      tall = (1 + wob) * (1 - 0.74 * flat) * (0.88 + 0.12 * air),
      wide = (1 - wob * 0.45) * (1 + 0.22 * flat),
      { body, eyes, lips, finL, finR, tail, valve, patchA, patchB } = this.part;
    this.root.scale.setScalar(size);
    this.root.position.y =
      this.up + arc * (away ? HIGH * 0.8 : HIGH) + bob * 0.35 + loose * (0.5 + 0.35 * Math.sin(this.age * 17));
    this.model.scale.set(wide * (1 + 0.16 * flat), tall, wide * (1 - 0.14 * flat)); // and creased across
    this.model.rotation.set(
      this.bz * 0.3 - 0.25 * arc * Math.cos(leap * Math.PI) - 0.14 * filling * air - 0.3 * pucker + 0.42 * jet,
      0,
      -this.bx * 0.3 +
        0.08 * Math.sin(this.age * 2.6) * (1 - flat) +
        loose * (f.spin % 6.2832) +
        away * leap * 12.566 +
        jet * 0.22 * Math.sin(this.age * 41),
    );
    body.set(0, 0.03 * Math.sin(this.age * 6) * flat, 0);
    const blink = Math.max(0, Math.cos(this.age * 1.5 + f.id)) ** 80;
    // Its eyes stand out as it fills, and as it runs out they half shut.
    const pop = 1 + 0.2 * tight + 0.25 * loose;
    eyes.scale.set(pop, (pop * (1 - 0.8 * blink) * (1 - 0.35 * silly)) / Math.max(0.4, tall), pop);
    eyes.set(0, 0, silly * 0.2 * Math.sin(this.age * 7), 0, 0.12 * flat, 0);
    const pout = Math.max(0.15, this.pout.x);
    lips.scale.set(0.75 + 0.35 * pout, (0.6 + 0.6 * pout) / Math.max(0.5, tall), 0.8 + 0.5 * pout);
    finL.set(0, -0.2, -this.flap.x * 0.7 + 0.5 * flat);
    finR.set(0, 0.2, this.flap.x * 0.7 - 0.5 * flat);
    tail.set(0, 0.5 * Math.sin(this.age * (5 + 16 * loose + 8 * filling)), 0);
    valve.set(0, 0, 0.12 * Math.sin(this.age * 27) * tight, 0, 0.05 * tight, 0);
    patchA.scale.setScalar(f.hp < 3 ? 1 : 1e-3);
    patchB.scale.setScalar(f.hp < 2 ? 1 : 1e-3);
    // It has both cheeks behind it: what drives it comes out at the back.
    if (jet) {
      effects.gust(f.x, f.z, f.face + Math.PI, 0.4, 1, 6 * air + 2, 0.4, 0.12);
      this.dust(effects, 'jet', dt, 40, f.x, f.z, 0.08, 1.8, 0.4, 0.09);
    }
    if (loose) effects.gust(f.x, f.z, f.face, 0.35, 1, 5 * air + 1, 0.4, 0.1);
    if (f.mode === 'leap') {
      // Where it is coming down is plainer the nearer it gets.
      effects.shade(f.toX, f.toZ, this.big * (0.45 + 0.6 * leap));
      this.shade(effects, f.x, f.z, this.big * 0.5);
    } else this.shade(effects, f.x, f.z, this.big * (1.15 - 0.4 * arc - 0.6 * clamp(this.up / 16)));
  }
}
