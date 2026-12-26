/** The Lion. It is a puppet with nobody in it, and it thinks it is a kitten. Its head does everything a head can; the cloth comes along behind and has its own
    ideas about when. */
import { clamp, damp, lerp, smooth, turn } from '../../../shared/math.js';
import { Character } from '../character.js';
import { HUMPS, RADIUS } from './lion-model.js';

const HIGH = 3.2; // units it clears in a pounce
const OVER = 5; // and going off over a trap
const GAPE = 0.85; // radians its jaw opens
const LAG = 0.075; // seconds later that each hump does what the one before it did
const MEMORY = 48; // pictures of its own height it remembers

/* What it reads past x, z, face, r, id, enter:
     jaw     0..1
     leap    0..1  through the air
     cloth         where each hump is: x, z, x, z...
     haul, tug     0..1  in a tug of war: how nearly it has lost, and whether it is pulling just now
     drowse  0..1
     mode          'prowl', 'clack', 'lunge', 'pounce', 'skid', 'bite', 'down', 'sneeze', 'pinned', 'shake', 'vault', 'nod', 'doze' */
export class Lion extends Character {
  constructor(rig, dice) {
    super('lion', rig, dice);
    this.jaw = this.spring(420, 20);
    this.nod = this.spring(130, 9); // nose down above 0
    this.over = this.spring(60, 6); // rolled on its back
    this.ears = this.spring(110, 6);
    this.fluff = this.spring(90, 5);
    this.cock = this.spring(70, 7); // head on one side
    this.duck = this.spring(170, 11);
    this.lid = this.spring(120, 13);
    this.humps = Array.from({ length: HUMPS }, (_, i) => this.part[`h${i}`]);
    this.highs = new Float32Array(MEMORY);
    this.turns = new Float32Array(HUMPS);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.was = face;
    this.air = 0;
    this.highs.fill(0);
    this.at = 0;
    this.kept = 0;
    this.turns.fill(face);
    this.tilt = 0;
  }
  landed() {
    super.landed();
    this.fluff.v -= 6;
    this.jaw.x = 0.9;
  }
  on(e) {
    if (e.type === 'lionClack') {
      this.fluff.v += 5;
      this.nod.v += 3;
      this.cock.x = (e.n % 2 ? 1 : -1) * 0.12;
    } else if (e.type === 'hello') {
      this.fluff.v += 9;
      this.ears.v -= 9;
    } else if (e.type === 'lionSneeze') {
      this.nod.v += 14;
      this.ears.v -= 10;
    } else if (e.type === 'lionPop') this.fluff.v += 12;
    else if (e.type === 'lionPinned') {
      this.nod.v -= 9;
      this.ears.v += 12;
    } else if (e.type === 'lionPat') this.fluff.v += 4;
    else if (e.type === 'lionBite') this.nod.v += 6;
    else if (e.type === 'lionNod') this.nod.v += 5;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const { head, mane, eyes, lids, brows, left, right, jaw, tongue, pawL, pawR } = this.part,
      m = f.mode,
      size = this.size * (f.r / RADIUS),
      leap = clamp(f.leap || 0),
      arc = Math.sin(leap * Math.PI) * (m === 'vault' ? OVER : HIGH),
      down = m === 'down' ? 1 : 0,
      asleep = m === 'doze' ? 1 : 0,
      nodding = m === 'nod' ? 1 : 0,
      biting = m === 'bite' ? 1 : 0,
      pinned = m === 'pinned' ? 1 : 0,
      shaking = m === 'shake' ? smooth(f.modeT / 0.3) : 0,
      windy = m === 'clack' ? 1 : 0,
      pace = clamp(this.trail.pace * 0.16),
      step = Math.sin(this.trail.walked * 1.7),
      drowse = nodding || asleep ? Math.max(f.drowse || 0, 0.3) : 0,
      tug = biting * (f.tug || 0);
    if (this.air > 0 && leap === 0) {
      this.duck.v += 8;
      this.fluff.v -= 9;
      this.dust(effects, 'down', 0.1, 240, f.x, f.z, 0.1, 5, 0.8, 0.06);
    }
    this.air = leap;
    const roar = this.flourish(1.2); // clack, clack, clack: it thinks that is a roar
    this.jaw.to = roar ? Math.abs(Math.sin(this.hail * 8)) : f.jaw || 0;
    this.nod.to =
      m === 'lunge' || m === 'chase'
        ? -0.12
        : asleep
          ? 0.34
          : nodding
            ? 0.2 + 0.26 * Math.sin(this.age * 2.2)
            : leap > 0
              ? -0.35 * Math.cos(leap * Math.PI)
              : biting
                ? 0.16
                : 0;
    this.over.to = down;
    this.ears.to = windy || m === 'lunge' || m === 'chase' ? -0.5 : drowse ? 0.7 : pinned ? 0.6 : 0;
    this.fluff.to = 0;
    this.cock.to = roar
      ? 0.3 * Math.sin(this.hail * 5.2)
      : m === 'spy'
        ? 0.35
        : m === 'chase'
          ? -0.3
          : m === 'prowl'
            ? 0.16 * Math.sin(this.age * 1.7)
            : 0;
    this.duck.to = m === 'clack' ? 0.32 : m === 'shake' ? 0.25 : asleep ? 0.7 : nodding ? 0.3 : 0;
    this.lid.to = asleep ? 1.15 : nodding ? 0.35 + 0.6 * drowse : down ? 0.25 : 0.12;
    this.ears.v += clamp(turn(this.face, this.was), -0.4, 0.4) * 5;
    this.was = f.face;
    this.stepSprings(dt);
    const over = clamp(this.over.x, -0.1, 1.1),
      bounce = Math.abs(step) * pace * (leap > 0 ? 0 : 1),
      shiver = shaking * Math.sin(this.age * 46),
      wag = biting * (0.13 * Math.sin(this.age * 23) + 0.2 * tug * Math.sin(this.age * 11)),
      squash = 1 - 0.1 * this.duck.x - this.sunk * 0.12,
      y = this.up + arc + 0.3 * bounce;
    this.root.scale.setScalar(size);
    this.root.position.y = 0;
    head.scale.set(2 - squash, squash, 2 - squash);
    // On its back it is upside down and grinning at the lights, and its paws paddle.
    head.set(
      this.nod.x - 0.5 * clamp(this.jaw.x) * (1 - over) + 0.22 * bounce + this.bz * 0.3 - 0.35 * over - 0.2 * tug,
      wag + 0.22 * shiver + pinned * 0.35 * Math.sin(this.age * 8),
      this.cock.x + 2.75 * over + 0.12 * over * Math.sin(this.age * 5) - this.bx * 0.3 + 0.1 * shiver,
      0,
      y / size - 0.42 * this.duck.x + 0.25 * over,
      0.25 * over - 0.3 * tug,
    );
    const open = clamp(this.jaw.x, 0, 1.15);
    jaw.set(GAPE * open, 0, 0);
    tongue.set(
      -0.12 * open + 0.1 * Math.sin(this.age * 9) * open,
      down * 0.3 * Math.sin(this.age * 3),
      0,
      0,
      0,
      (down || asleep ? 0.5 : 0.15 * open) - 0.1,
    );
    const fluff = 1 + clamp(this.fluff.x, -0.3, 0.35);
    mane.scale.set(fluff, fluff, fluff);
    mane.set(-0.08 * this.fluff.x, 0.05 * step * pace + 0.2 * shiver, 0);
    const blink = Math.max(0, Math.cos(this.age * 1.5 + f.id)) ** 90,
      lid = clamp(this.lid.x + blink, 0, 1);
    lids.scale.set(1.02, Math.max(0.04, lid * 1.05), 1.03);
    lids.set(0.75 * lid, 0, 0);
    const look = down || pinned ? 1 : 0;
    eyes.scale.setScalar(1 + 0.1 * windy + 0.12 * pinned);
    eyes.set(0, 0, 0, look * 0.04 * Math.cos(this.age * 12), look * 0.04 * Math.sin(this.age * 12));
    brows.set(0, 0, 0.05 * Math.sin(this.age * 2.3), 0, 0.12 * open - 0.2 * lid + 0.1 * windy * open - 0.05, 0.03);
    left.set(0.25 * this.ears.x, 0, -0.5 * this.ears.x + 0.06 * Math.sin(this.age * 3.1));
    right.set(0.25 * this.ears.x, 0, 0.5 * this.ears.x - 0.06 * Math.sin(this.age * 2.7));
    for (const [paw, s] of [
      [pawL, 1],
      [pawR, -1],
    ]) {
      const kick = over * Math.sin(this.age * 13 + s),
        walk = s * step * pace;
      paw.set(
        -0.9 * (leap > 0 ? 1 : 0) - 1.7 * over + 0.6 * kick,
        0,
        0,
        0,
        y / size + 0.22 * Math.max(0, walk) + 1.15 * over + 0.12 * kick + 0.2 * shaking * Math.max(0, s * shiver),
        0.4 * walk + 0.35 * (leap > 0 ? 1 : 0) + 0.45 * asleep + 0.35 * pinned * Math.sin(this.age * 15 + s),
      );
    }
    this.cloth(f, W, dt, effects, y, size, { step, pace, shiver, asleep });
    if (pinned || (biting && f.tug > 0.5)) this.dust(effects, 'paddle', dt, 60, f.x, f.z, 0.08, 2.2, 0.45, 0.07);
    this.shade(effects, f.x, f.z, f.r * (1.15 - 0.09 * arc - 0.5 * clamp(this.up / 16)));
  }
  /** Each hump goes up when the one in front of it did, a moment later, and looks the way it is being pulled. */
  cloth(f, W, dt, effects, y, size, { step, pace, shiver, asleep }) {
    // Its own height, noted sixty times a second, so that the humps can have it late.
    this.kept += dt * 60;
    for (; this.kept >= 1; this.kept--) {
      this.at = (this.at + 1) % MEMORY;
      this.highs[this.at] = y;
    }
    const c = Math.cos(this.face),
      s = Math.sin(this.face);
    let x = f.x,
      z = f.z;
    for (let i = 0; i < HUMPS; i++) {
      const wx = f.cloth[i * 2],
        wz = f.cloth[i * 2 + 1],
        dx = wx - f.x,
        dz = wz - f.z,
        ago = Math.round((i + 1) * LAG * 60),
        high = this.highs[(this.at - ago + MEMORY) % MEMORY],
        ripple = 0.13 * Math.sin(this.trail.walked * 1.7 - (i + 1) * 0.9) * pace + 0.07 * Math.abs(shiver),
        breath = asleep * 0.06 * Math.sin(this.age * 2 - i * 0.5);
      if (Math.abs(x - wx) + Math.abs(z - wz) > 0.05)
        this.turns[i] += turn(this.turns[i], Math.atan2(z - wz, x - wx)) * Math.min(1, dt * 18);
      x = wx;
      z = wz;
      const hump = this.humps[i],
        // from the floor's x and z into its own right and forward
        ahead = (dx * c + dz * s) / size,
        aside = (-dx * s + dz * c) / size;
      hump.set(0, this.face - this.turns[i], 0.05 * step * pace * (i % 2 ? 1 : -1) + 0.12 * shiver * (i % 2 ? 1 : -1));
      hump.position.set(-aside, high / size, ahead);
      const flat = f.mode === 'pinned' && Math.abs(i - f.pinAt + 0.5) < 1 ? 0.5 : 1;
      hump.scale.set(1 / Math.sqrt(flat), damp(hump.scale.y, flat * (1 + ripple + breath), 16, dt), 1);
      effects.shade(wx, wz, lerp(1.25, 0.95, i / HUMPS) * size * (1 - 0.1 * Math.min(4, high)));
    }
  }
}
