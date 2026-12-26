/** Old Conch. The eyebrows do most of the work. In the shell it is slow and grand; out of it, it is a small wet crab who would like you to look away. */
import { clamp, damp, smooth } from '../../../shared/math.js';
import { FLOOR, toRim } from '../../../shared/arena.js';
import { soundRun } from '../../../shared/shelter.js';
import { Character } from '../character.js';
import { LEGS, NAKED, RADIUS } from './conch-model.js';

const HATS = [1, 0.66, 1.42]; // how big each shell is that it tries on
const LANES = 13; // places along a tide that it spits from, in turn
const HIGH = 3.6,
  REACH = 13; // units a ring runs, as the rules have it

/* What it reads past x, z, face, r, id, enter, hp:
     dress  'shell', 'bare', 'hat'
     wind   0..1  breathing in, or getting up to speed
     tuck   0..1  how far in it has pulled
     spin   radians
     leap   0..1  over the wire
     ring, ringX, ringZ   how far its last note has got, and from where
     mode   'walk', 'aim', 'blow', 'wind', 'spin', 'pant', 'leap', 'reel', 'held', 'thrown' */
export class Conch extends Character {
  constructor(rig, dice) {
    super('conch', rig, dice);
    this.inside = this.spring(240, 15);
    this.chest = this.spring(150, 8);
    this.cross = this.spring(170, 9); // eyebrows: 1 is furious, -1 is amazed
    this.jaw = this.spring(220, 10);
    this.hop = this.spring(160, 9);
    this.shiver = this.spring(700, 6);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.turned = 0;
    this.open = 0;
    this.air = 0;
  }
  landed() {
    super.landed();
    this.chest.v -= 8;
    this.cross.v += 8;
  }
  on(e) {
    if (e.type === 'conchblow') {
      this.chest.v -= 9;
      this.jaw.v += 9;
      this.shiver.v += 8;
    } else if (e.type === 'conchcrack' || e.type === 'conchcarom') this.shiver.v += 9;
    else if (e.type === 'hermitout' || e.type === 'conchbare') this.hop.v += 12;
    else if (e.type === 'hello') {
      this.chest.v += 7;
      this.cross.v -= 12;
      this.shiver.v += 5;
    } else if (e.type === 'hermithome') this.chest.v += 8;
    else if (e.type === 'choke') {
      this.chest.v -= 8;
      this.cross.v -= 9;
    }
  }
  /** The sea itself is drawn by the effects. Before it comes, the wall it is coming from glitters; when it does, it spits. */
  tide(f, W, dt, effects) {
    const way = f.tideWay,
      x = way * (f.tide - FLOOR.half);
    if (f.tide > 0) effects.tide.put(f.tide, way, this.age, W.strings);
    this.foam = (this.foam || 0) + dt * 40;
    for (; this.foam >= 1; this.foam--) {
      const z = ((this.lane = ((this.lane || 0) + 5) % LANES) / (LANES - 1) - 0.5) * 11.6;
      if (f.tide < 0) {
        const wall = toRim(0, z, -way, 0) - 0.4;
        effects.sparks(-way * wall, z, 1, 3);
        effects.smoke(-way * wall, z, 1, 1.4, 0.1, 0.6, 0.14);
      } else if (
        toRim(0, z, way, 0) > Math.abs(x) &&
        soundRun(W.strings, x, z, -way, 0, f.tide) >= Math.min(f.tide, toRim(x, z, -way, 0)) - 0.05
      )
        effects.sparks(x, z, 1, 3.5, way, 0);
    }
  }
  struck(dir, dmg) {
    super.struck(dir, dmg * 0.5);
    this.shiver.v += 6;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const shelled = f.dress === 'shell',
      hat = f.dress === 'hat',
      bare = f.dress === 'bare',
      riding = f.mode === 'held' || f.mode === 'thrown',
      whirl = f.mode === 'spin' || f.mode === 'wind' || riding,
      panting = f.mode === 'pant' || f.mode === 'reel' ? 1 : 0,
      silly = f.stun > 0 || (panting && f.phase === 2) ? 1 : 0,
      breathing = f.mode === 'aim' ? smooth(f.wind || 0) : 0,
      leap = clamp(f.leap || 0),
      arc = Math.sin(leap * Math.PI),
      pace = clamp(this.trail.pace * 0.3);
    if (this.air > 0 && !leap) this.chest.v -= 10;
    this.air = leap;
    this.inside.to = riding ? 1 : clamp(f.tuck || 0);
    this.chest.to = 0.3 * breathing;
    this.cross.to = breathing || whirl ? 1 : bare ? -0.8 : silly ? -0.5 : 0.35 + 0.25 * Math.sin(this.age * 0.8);
    this.jaw.to =
      f.mode === 'blow'
        ? 1.3
        : breathing
          ? 0.35
          : this.flourish(1) > 0.3
            ? 1
            : panting
              ? 0.7 + 0.3 * Math.sin(this.age * 10)
              : bare
                ? 0.7
                : 0.15;
    this.stepSprings(dt);
    this.open = damp(this.open, shelled ? 0 : 1, 10, dt);
    if (whirl) this.turned = (f.spin || 0) % 6.2832;
    else {
      if (this.turned > Math.PI) this.turned -= 6.2832;
      this.turned *= Math.exp(-dt * 8);
    }
    const tuck = clamp(this.inside.x, -0.05, 1.04),
      chest = clamp(this.chest.x - this.sunk * 0.15 + panting * 0.05 * Math.sin(this.age * 10), -0.3, 0.4),
      shake = this.shiver.x,
      run = this.trail.walked * (shelled ? 3.2 : 4.4),
      // As drawn, not as the rules have it: the crab is the same crab with its shell off.
      size = shelled ? 1.9 / RADIUS : (NAKED / 1.2) * 1.12,
      {
        shell,
        crab,
        eyes,
        browL,
        browR,
        tache,
        mouth,
        clawL,
        clawR,
        crackA,
        crackB,
        crown,
        hat: small,
        flower,
      } = this.part;
    this.root.scale.setScalar(size);
    this.root.position.y = this.up + arc * HIGH + Math.max(0, this.hop.x) * 0.9;
    this.model.rotation.set(
      this.bz * 0.25 - 0.22 * breathing + 0.14 * (f.mode === 'blow' ? 1 : 0),
      this.turned,
      -this.bx * 0.25 +
        0.05 * Math.sin(run) * pace +
        0.05 * shake +
        silly * 0.09 * Math.sin(this.age * 7) +
        (whirl ? 0.1 : 0),
    );
    this.model.scale.set(1 - chest * 0.25, 1 + chest * 0.4, 1 - chest * 0.25);
    shell.scale.setScalar(shelled ? 1 + 0.05 * breathing + 0.03 * shake : 1e-3);
    shell.set(
      -0.06 * (1 - tuck) - 0.16 * breathing,
      0,
      0.04 * Math.sin(run) * pace,
      0,
      0.1 * (1 - tuck) - 0.18 * tuck,
      0,
    );
    crackA.scale.setScalar(f.hp <= 4 ? 1 : 1e-3);
    crackB.scale.setScalar(f.hp <= 3 ? 1 : 1e-3);
    crown.set(0, 0, 0.03 * shake);
    const k = shelled ? 1 - 0.75 * tuck : 1;
    crab.scale.setScalar(k);
    crab.set(
      -0.12 * breathing,
      0,
      silly * 0.1 * Math.sin(this.age * 8),
      0,
      (shelled ? -0.12 * tuck : 0) + 0.06 * Math.abs(Math.sin(run)) * pace,
      shelled ? 0.5 * (1 - tuck) - 0.5 * tuck : -0.5,
    );
    const blink = Math.max(0, Math.cos(this.age * 1.2)) ** 80,
      cross = this.cross.x;
    eyes.scale.set(1, (1 - 0.8 * blink) * (1 - 0.18 * Math.max(0, cross)) * (bare ? 1.2 : 1), 1);
    eyes.set(
      silly * 0.18 * Math.sin(this.age * 9),
      0.14 * Math.sin(this.age * 0.9),
      silly * 0.28 * Math.cos(this.age * 9),
    );
    const brow = 0.15 * cross - (bare ? -0.1 : 0);
    browL.set(0, 0, -0.55 * cross, 0, -brow + 0.03 * Math.sin(this.age * 3), 0);
    browR.set(0, 0, 0.55 * cross, 0, -brow + 0.03 * Math.sin(this.age * 3 + 1), 0);
    tache.set(0.25 * this.jaw.x * 0.4 - 0.2 * breathing, 0, 0.05 * Math.sin(this.age * 5) + 0.06 * shake);
    tache.scale.set(1 + 0.14 * breathing, 1, 1);
    const jaw = Math.max(0.1, this.jaw.x);
    mouth.scale.set(0.6 + 0.6 * jaw, 0.4 + 1.1 * jaw, 1);
    // It shakes a claw at you; with nothing on, both, and for another reason.
    const grand = this.flourish(1.15), // both arms out, as if you had come to see him
      up = grand ? 1.1 * grand : bare ? 0.75 + 0.3 * Math.sin(this.age * 17) : 0,
      fist = shelled && !panting ? 0.5 * Math.max(0, Math.sin(this.age * 1.1)) ** 8 * Math.sin(this.age * 22) : 0;
    clawL.set(
      -up - 0.5 * breathing + fist - 0.2 * Math.max(0, Math.sin(this.age * 1.1)) ** 8,
      0.3 + 0.12 * Math.sin(run) * pace,
      0,
    );
    clawR.set(-up * 0.9 - 0.5 * breathing, -0.3 + 0.12 * Math.sin(run) * pace, 0);
    for (let i = 0; i < LEGS; i++) {
      const side = i % 2 ? 1 : -1,
        step = Math.sin(run + i * 2.1);
      this.part[`leg${i}`].set(
        0,
        0.32 * step * pace,
        side * (0.3 * Math.max(0, step) * pace - 0.5 * arc + silly * 0.12 * Math.sin(this.age * 19 + i)),
      );
    }
    // The first fits, nearly. The second is a thimble of a thing, over one ear, and gives it hiccups. The third is down over its eyes.
    const nth = hat ? Math.min(3, f.hats || 1) : 0,
      hiccup = nth === 2 ? Math.max(0, Math.sin(this.age * 7)) ** 12 : 0;
    small.scale.setScalar(nth ? HATS[nth - 1] * (1 + 0.12 * breathing + 0.2 * hiccup) : 1e-3);
    small.set(
      -0.12 * breathing + (nth === 3 ? 0.32 : 0),
      0,
      0.12 * Math.sin(run * 0.8) * pace + 0.1 * shake + (nth === 2 ? 0.42 : 0),
      0,
      0.3 * hiccup - (nth === 3 ? 0.3 : 0),
      nth === 3 ? 0.22 : 0,
    );
    if (f.tideWay) this.tide(f, W, dt, effects);
    flower.scale.setScalar(Math.max(1e-3, this.open));
    flower.set(0, 0, 0.1 * Math.sin(this.age * 2.3));
    if (f.mode === 'spin') this.dust(effects, 'conch', dt, 34, f.x, f.z, 0.1, 2, 0.5, 0.08);
    else if (whirl && !riding) this.dust(effects, 'conch', dt, 40 * (f.wind || 0), f.x, f.z, 0.1, 2.8, 0.4, 0.08);
    if (breathing && dt > 0) this.breath(f, effects, breathing);
    if (f.ring) effects.shocks.put(f.ringX, f.ringZ, f.ring, smooth((1 - f.ring / REACH) * 2.2), W.strings);
    this.shade(effects, f.x, f.z, (shelled ? 1.95 : 1.15) * (1.15 - 0.35 * arc - 0.6 * clamp(this.up / 16)));
  }
  /** The air it is about to blow at you, going in. */
  breath(f, effects, k) {
    const a = f.face + (this.dice() - 0.5) * 1.5,
      far = 2.4 + this.dice() * 2.4;
    if (this.dice() > 0.5 * k + 0.2) return;
    effects.drawn(f.x + Math.cos(a) * far, f.z + Math.sin(a) * far, -Math.cos(a), -Math.sin(a), far - 1);
  }
}
