/** The Octopus. Eight arms, each a little behind the last. Looking over the edge it is two eyes and a snorkel; on your wire it is nothing but arms. */
import { HEIGHT } from '../../../shared/arena.js';
import { clamp, damp, smooth } from '../../../shared/math.js';
import { Character } from '../character.js';
import { ARM, ARMS, RADIUS, armAt } from './octopus-model.js';

const HIGH = 2.6;

/* What it reads past x, z, face, r, id, enter:
     show   0..1  how far it is looking over the edge
     leap   0..1  over it
     wind   0..1  mouthful of ink
     grip   0..1  how nearly it has the wire away, from gripX, gripZ
     mode   'hide', 'peep', 'in', 'aim', 'walk', 'grab', 'out', 'reel' */
export class Octopus extends Character {
  constructor(rig, dice) {
    super('octopus', rig, dice);
    this.squash = this.spring(170, 7);
    this.cheeks = this.spring(230, 9);
    this.rise = this.spring(110, 11);
    this.tilt = this.spring(60, 6);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.hold = 0;
    this.air = 0;
    this.rise.x = this.rise.to = 1;
  }
  landed() {
    super.landed();
    this.squash.v -= 8;
  }
  on(e) {
    if (e.type === 'octoink') {
      this.cheeks.x = 0;
      this.cheeks.v = -6;
      this.squash.v += 8;
    } else if (e.type === 'octoslip' || e.type === 'octoboing') this.squash.v += 10;
    else if (e.type === 'hello') {
      this.squash.v += 9;
      this.cheeks.v += 7;
    } else if (e.type === 'octohop') this.squash.v += 6;
  }
  struck(dir, dmg) {
    super.struck(dir, dmg);
    this.squash.v -= 7;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const hiding = f.mode === 'hide' || f.mode === 'peep',
      silly = f.mode === 'reel' || f.stun > 0 ? 1 : 0,
      wave = this.flourish(1.15), // hello, with all of them at once
      wind = smooth(f.wind || 0),
      leap = clamp(f.leap || 0),
      arc = Math.sin(leap * Math.PI),
      grip = f.mode === 'grab' ? 1 : 0,
      size = f.r / RADIUS,
      pace = clamp(this.trail.pace * 0.4);
    if (this.air > 0 && !leap) this.squash.v -= 9;
    this.air = leap;
    this.rise.to = hiding ? 0.62 * smooth(f.show || 0) - 0.75 : 0;
    if (f.enter > 0) this.rise.x = this.rise.to = 0;
    this.cheeks.to = wind;
    this.squash.to = 0.16 * wind - 0.08 * grip + 0.05 * Math.sin(this.age * 2.2);
    this.hold = damp(this.hold, grip, 12, dt);
    this.tilt.to = f.mode === 'peep' ? 0.3 * Math.sin(this.age * 3.4) : silly * 0.22 * Math.sin(this.age * 6);
    this.stepSprings(dt);
    const fat = clamp(this.squash.x - this.sunk * 0.2, -0.35, 0.35),
      { head, eyes, mouth, snorkel } = this.part;
    this.root.scale.setScalar(size);
    this.root.position.y = this.up + arc * HIGH + this.rise.x * 2.1;
    this.model.rotation.set(this.bz * 0.3 - 0.12 * wind - 0.3 * grip * smooth(f.grip), 0, -this.bx * 0.3 + this.tilt.x);
    head.scale.set(1 - fat * 0.5, 1 + fat, 1 - fat * 0.5);
    head.set(
      0.05 * Math.sin(this.age * 1.9),
      0,
      0.06 * Math.sin(this.trail.walked * 2.4) * pace,
      0,
      0.08 * Math.abs(Math.sin(this.trail.walked * 2.4)) * pace,
    );
    const blink = Math.max(0, Math.cos(this.age * 1.5 + f.id)) ** 80,
      inked = f.inked > W.t ? 1 : 0;
    eyes.scale.set(1 + 0.1 * silly, (1 - 0.84 * blink) * (1 - 0.7 * inked) * (1 + 0.14 * wind), 1);
    eyes.set(0, 0, silly * 0.28 * Math.sin(this.age * 10));
    const puff = Math.max(-0.4, this.cheeks.x);
    mouth.scale.set(1 + 0.5 * puff, 1 + 0.5 * puff, 1 + 1.5 * Math.max(0, puff));
    snorkel.set(
      0.04 * Math.sin(this.age * 4.4) - 0.1 * fat,
      0,
      0.12 * this.tilt.x + 0.08 * silly * Math.sin(this.age * 15),
    );
    // The two arms nearest it have the wire. They reach just as far as it is.
    const gx = f.gripX - f.x,
      gz = f.gripZ - f.z,
      far = Math.sqrt(gx * gx + gz * gz),
      reach = (far / size - 0.35) / ARM;
    for (let i = 0; i < ARMS; i++) {
      const arm = this.part[`arm${i}`],
        a = armAt(i),
        late = i * 0.8,
        fore = i === 0 || i === ARMS - 1 ? this.hold : 0,
        swim = Math.sin(this.age * 2.3 + late),
        walk = Math.sin(this.trail.walked * 3 + late * 1.6) * pace;
      const up =
        0.06 * swim -
        0.22 * Math.max(0, walk) -
        0.75 * arc -
        silly * 0.3 * (1 + Math.sin(this.age * 13 + late * 2)) -
        0.22 * wind * Math.abs(Math.sin(a)) -
        wave * (0.75 + 0.3 * Math.sin(this.age * 15 + i * 2.1)) +
        (hiding ? -0.9 - 0.2 * swim : 0);
      arm.set(
        up * (1 - fore) - fore * (0.12 + 0.1 * Math.sin(this.age * 31)),
        a * (1 - fore) + fore * (i ? -0.13 : 0.13) + 0.13 * swim * (1 - fore) + 0.25 * walk,
        0,
      );
      arm.scale.set(1, 1, 1 + fore * (clamp(reach, 0.5, 2.6) - 1) - 0.2 * arc);
    }
    if (grip && dt > 0) effects.wisp(`grip${f.id}`, dt, 10, f.gripX, f.gripZ, 0.8, HEIGHT, 0.2, 0.09);
    if (!hiding) this.shade(effects, f.x, f.z, f.r * (1.25 - 0.35 * arc - 0.65 * clamp(this.up / 16)));
    else this.shadow = 0;
  }
}
