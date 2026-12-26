/** The last thing in the piano: a walnut case that keeps time with an arm as long as the floor. The rules own the arm;
    the case is everything the arm does to whoever has to swing it. */
import * as THREE from 'three';
import { HEIGHT } from '../../../shared/arena.js';
import { TAU, clamp, damp, lerp, smooth } from '../../../shared/math.js';
import { HALF } from '../../../sim/enemies/piano/loose.js';
import { Character } from '../character.js';

const SMALLER = 0.92, // than the rest of its scale: at full size its top is off the page
  STOOP = 0.045, // radians it leans out over the floor
  AHEAD = 0.42, // units its hinge stands in front of the line the rules sweep; more would tell lies close to the case
  UPRIGHT = -1.72, // radians the rod is folded back by when it stands in the case
  ROD = 10, // modelled length
  BOB = [2.6, 8.7], // the weight's travel along it
  DOOR = 2.05, // radians, fully open
  WALK = 1.8, // seconds it takes to walk on
  STEPS = 5,
  END = 0.12, // radians short of level that a stroke ends, at either side
  STROKE = [0, 2.95, 2.55, 2.2, 0.95], // seconds from tick to tick, by phase
  A_GEAR = 4, // damage: four gears to a phase
  BACK = 0.11; // radians the rules draw the arm back before a stroke
/* As it dies its feet give, one after another: how far gone it is by then, and how far that leaves it leaning. */
const GIVES = [
  [0.28, 0.06],
  [0.55, -0.065],
  [0.8, 0.13],
];
const TILT = 0.34, // radians back on its heels before it comes
  WAG = 0.55; // how much of the arm's swing is seen, standing up in the case
const TURN = new THREE.Euler(0, 0, 0, 'YXZ'),
  Q = new THREE.Quaternion(),
  WAGS = new THREE.Quaternion(),
  ACROSS = new THREE.Vector3(0, 0, 1),
  SPOT = new THREE.Vector3(),
  GLINT = new THREE.Vector3();

export class Metronome extends Character {
  constructor(rig, dice) {
    super('metronome', rig, dice);
    this.size *= SMALLER;
    this.sway = this.spring(70, 6.5);
    this.twist = this.spring(80, 8);
    this.lean = this.spring(110, 9);
    this.door = this.spring(95, 7.5);
    this.crank = this.spring(300, 14); // the key, turned a notch at a time
    this.jolt = this.spring(300, 13);
    this.settling = this.spring(60, 6);
    this.heels = this.spring(120, 9); // how far it is leaning on them
    this.sink = this.spring(160, 11);
    this.flop = this.spring(190, 9); // the free end of the arm, when it is dropped
    const { rod, bob } = this.part;
    this.hinge = rod.home.z;
    this.bobAt = bob.home.z;
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.steps = this.cog = this.key = this.beat = this.gave = 0;
    this.tremble = 0;
    this.shut = true;
    this.wound = true; // the key is in it
    this.lost = 0; // damage since its last gear fell out
    this.mood = '';
    this.glow = 1;
  }
  landed() {}
  /** How many gears that costs it. */
  lose(dmg) {
    this.lost += dmg;
    const n = Math.floor(this.lost / A_GEAR);
    this.lost -= n * A_GEAR;
    return n;
  }

  on(e) {
    switch (e.type) {
      case 'tick':
        this.sway.v += (e.side ? 1 : -1) * (0.55 + 0.12 * e.phase);
        this.jolt.v -= 1.2 + 0.4 * e.phase;
        this.crank.v += 6;
        break;
      case 'hello': // it draws itself up, winds itself a turn, and gives you a glimpse of the works
        this.lean.v -= 2.6;
        this.door.v += 5;
        this.crank.v += 16;
        this.jolt.v += 5;
        break;
      case 'topple':
        this.door.v -= 6;
        this.jolt.v += 5;
        break;
      case 'slam':
        this.jolt.v -= e.feet ? 9 : 5;
        this.door.v += 12;
        this.crank.v += 20;
        if (e.feet) this.lean.v += 1.6;
        break;
      case 'jam':
        this.lean.v += 1.6;
        this.sway.v += 1.4;
        this.jolt.v -= 4;
        break;
      case 'open':
        this.lean.v -= 3.4;
        this.door.v += 16;
        this.jolt.v -= 5;
        break;
      case 'key':
        this.wound = false;
        this.sway.v += 1.6;
        this.jolt.v -= 5;
        break;
      case 'phase':
        this.wound = true;
        this.lean.v -= 2.6;
        this.sway.v += 1.8;
        break;
      case 'spit':
        this.lean.v -= 1.5;
        this.jolt.v -= 3;
        break;
    }
  }

  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const { model, root, size } = this,
      droop = f.droop || 0,
      entering = f.mode === 'enter';
    if (entering) this.walkOn(f, effects);
    if (f.mode === 'dying') this.give(droop, effects, f);

    const coil = f.resting && f.mode === 'sweep' ? this.coiled(f) : 0,
      side = f.side ? 1 : -1,
      hauled = f.mode === 'jammed' ? f.haul : 0;
    this.sway.to = clamp(f.armV * -0.016, -0.075, 0.075) + side * coil * -0.11;
    this.twist.to = clamp(f.armV * -0.02, -0.07, 0.07) + side * coil * 0.13;
    this.lean.to = hauled * 0.15 + (f.mode === 'open' ? -0.05 : 0) + droop * 0.05;
    this.sink.to = this.gave * 0.07;
    this.settling.to = this.gave ? GIVES[this.gave - 1][1] : 0;
    this.hang(f, W, droop, effects);
    this.stepSprings(dt);
    const sway = this.sway.x,
      tip = this.settling.x,
      sunk = this.sink.x;
    root.scale.setScalar(size);
    // Hauled, it comes up onto its front feet; it never quite gets the pivot off the boards.
    model.rotation.set(
      STOOP + this.lean.x + this.bz * 0.05,
      this.twist.x,
      sway + this.shudder(f, W, coil) + tip - this.bx * 0.06,
    );
    model.position.set(
      0,
      Math.abs(sway + tip) * 0.9 + hauled * 0.1 + this.jolt.x * 0.05 - sunk + 0.04,
      AHEAD / size - this.hinge,
    );
    if (f.phase === 4) this.stagger(f, W);
    this.swingArm(f, W);
    if (coil > 0.05) this.wind(f, W, coil, effects);
    this.works(f, dt, droop);
    this.shade(effects, f.x, f.z + (f.phase === 4 ? 0 : AHEAD - this.hinge * size), 2.6 + (f.down || 0) * 1.3);
  }
  /** On its feet: rocked from corner to corner, right back on its heels, and over on its face about the front edge of it. The rules have where
      its middle is; it stands where its feet are. */
  stagger(f, W) {
    const { model, root, size } = this,
      down = f.down || 0,
      side = f.side ? 1 : -1,
      c = Math.cos(f.face),
      s = Math.sin(f.face);
    root.position.x -= c * HALF * down;
    root.position.z -= s * HALF * down;
    const waddling = f.mode === 'waddle',
      stepping = waddling ? Math.sin(clamp((f.u - 0.35) / 0.65) * Math.PI) : 0,
      tipsy = waddling || f.mode === 'lean' ? f.tips / 4 : 0,
      back = f.mode === 'lean' ? smooth(f.modeT * 1.9) : 0;
    this.heels.to = back + tipsy * 0.35;
    const heels = this.heels.x,
      shake =
        f.mode === 'tear'
          ? Math.sin(W.t * 61) * 0.035 * clamp(f.modeT)
          : f.mode === 'flat'
            ? Math.sin(W.t * 23) * 0.035 * Math.max(0, Math.sin(W.t * 3.1)) // it struggles, and has a rest from it
            : Math.sin(W.t * 47) * 0.02 * (tipsy + back * 0.7),
      over = down * (Math.PI / 2) - heels * TILT * (1 - down);
    model.rotation.set(
      over + this.lean.x * 0.4,
      this.twist.x + side * stepping * 0.16,
      shake + side * stepping * 0.15 + this.sway.x,
    );
    // About its front edge going forward, its back edge going back.
    const edge = this.hinge * (over > 0 ? 1 : -0.8);
    model.position.set(
      0,
      Math.sin(over) * edge +
        stepping * 0.32 +
        Math.abs(model.rotation.z) * 0.9 +
        this.jolt.x * 0.05 * (1 - down) +
        0.04,
      edge - Math.cos(over) * edge,
    );
    if (f.mode === 'tear') this.door.to = 0.12 + 0.12 * Math.sin(W.t * 29);
    else if (waddling) this.door.to = 0.16 + 0.16 * side * stepping;
    root.scale.setScalar(size);
  }

  /** It walks on like a wardrobe, a corner at a time, stops dead, and winds itself up. */
  walkOn(f, effects) {
    const u = clamp(f.modeT / WALK),
      far = 1 - (1 - u) ** 3, // as the rules move it
      step = Math.floor(far * STEPS);
    if (step > this.steps) {
      this.steps = step;
      const side = step % 2 ? 1 : -1;
      this.sway.v += side * 1.5;
      this.jolt.v -= 6;
      effects.smoke(f.x + side * 1.9, f.z + 0.6, 5, 2.4, 0.12, 0.55, 0.1);
      if (step === STEPS) {
        this.lean.v += 1.5;
        this.jolt.v -= 5;
      }
    }
    if (f.modeT > WALK + 0.86 && this.mood !== 'down') {
      this.mood = 'down'; // the arm hits the floor
      this.jolt.v -= 8;
      this.lean.v += 0.9;
      this.flop.v += 2.2;
      const c = Math.cos(f.arm),
        s = Math.sin(f.arm);
      for (let i = 2; i < 7; i++) effects.smoke(f.x + c * i * 1.8, f.z + s * i * 1.8, 1, 1.4, 0.1, 0.4, 0.08);
    }
  }
  /** A foot goes, and it drops a little and hangs there. */
  give(droop, effects, f) {
    while (this.gave < GIVES.length && droop > GIVES[this.gave][0]) {
      const side = Math.sign(GIVES[this.gave++][1]);
      this.jolt.v -= 9;
      this.lean.v += 0.8;
      this.door.v -= side * 3;
      effects.smoke(f.x + side * -1.6, f.z + 0.4, 6, 2, 0.12, 0.5, 0.1);
    }
  }
  /** Its warning: the lamp's light runs down the arm from the hinge, and when it reaches the tip the arm comes. */
  wind(f, W, coil, effects) {
    const far = coil * coil * f.reach;
    GLINT.set(f.x + Math.cos(f.arm) * far, HEIGHT + 0.18, f.z + Math.sin(f.arm) * far);
    effects.gleam(GLINT, 0.16, 0.3 + 0.5 * coil);
  }
  /** How far the rules have drawn the arm back for its next stroke, 0..1. */
  coiled(f) {
    const past = f.side ? f.arm - (Math.PI - END) : END - f.arm;
    return clamp(past / BACK);
  }
  shudder(f, W, coil) {
    if (f.mode === 'jammed') return Math.sin(W.t * 55) * 0.014 * (0.3 + f.haul);
    if (f.double) return Math.sin(W.t * 62) * 0.012 * (0.35 + coil); // twice, this time
    return f.phase === 3 && f.mode === 'sweep' ? Math.sin(W.t * 41) * 0.0035 : 0;
  }

  /** The steel you see lies along the line that hurts you: from the hinge to exactly where the rules say it ends. */
  swingArm(f, W) {
    const { rod, bob } = this.part,
      { size } = this,
      lift = f.lift || 0,
      ex = Math.cos(f.arm) * f.reach,
      ez = Math.sin(f.arm) * f.reach - AHEAD,
      long = Math.sqrt(ex * ex + ez * ez) / size,
      hum = Math.sin(W.t * 31) * 0.004 * clamp(Math.abs(f.armV)),
      sag = (f.droop || 0) * 0.03;
    // The case rocks; the arm stays level, at the height everything lives at. So take the case's rocking back out.
    const model = this.model;
    Q.copy(model.quaternion).invert();
    TURN.set(
      lerp(hum + sag - Math.abs(this.flop.x) * 0.3, UPRIGHT + model.rotation.x, lift),
      Math.atan2(ex, ez) * (1 - lift),
      0,
    );
    SPOT.set(0, HEIGHT / size, AHEAD / size)
      .sub(model.position)
      .applyQuaternion(Q);
    rod.position.copy(rod.home).lerp(SPOT, 1 - lift);
    WAGS.setFromAxisAngle(ACROSS, (Math.PI / 2 - f.arm) * WAG * lift * lift * (f.phase === 4 ? 1 : 0.5));
    rod.quaternion.setFromEuler(TURN).premultiply(WAGS).premultiply(Q);
    rod.scale.z = lerp(long / ROD, 1, lift);
    bob.set(0, 0, 0, 0, 0, lerp(BOB[0], BOB[1], f.bob) - this.bobAt);
    bob.scale.z = 1 / rod.scale.z;
  }

  /** The door bursts open past its hinges and is slammed shut; dying, it swings. */
  hang(f, W, droop, effects) {
    if (f.door <= 0 && !this.shut) {
      this.jolt.v -= 5; // forced shut
      this.lean.v -= 1.2;
      this.sway.v += 0.9;
      effects.smoke(f.x, f.z + 1, 5, 1.8, 1.4, 0.4, 0.09);
    }
    this.shut = f.door <= 0;
    this.door.tune(this.shut ? 420 : 95, this.shut ? 34 : 6.5);
    this.door.to = f.door + droop * 0.12 * Math.sin(W.t * 2.1);
  }

  /** Key, door, wheels, and the ruby, which beats. */
  works(f, dt, droop) {
    const { part } = this,
      open = f.mode === 'open',
      dying = f.mode === 'dying',
      quick = f.phase,
      running = open
        ? 7
        : dying
          ? 5 * (1 - droop) ** 2
          : f.mode === 'jammed'
            ? 0.25
            : f.mode === 'rundown' || f.mode === 'keyless'
              ? 0.5 * f.lift
              : 0.9 + 0.5 * quick + Math.abs(f.armV);
    this.cog = (this.cog + running * dt) % (TAU * 10);
    part.door.set(0, -Math.max(0, this.door.x) * DOOR, 0);
    // The key: wound by hand on the way in, running down after, freewheeling when the front is off.
    if (f.mode === 'enter') this.key -= 7 * dt * (1 - smooth((f.modeT - 1.6) * 3));
    else this.key += running * 0.22 * dt;
    part.key.set(-this.key - this.crank.x * 0.12);
    // Without it there is only the square peg it fitted on.
    if (this.wound) part.key.scale.set(1, 1, 1);
    else part.key.scale.set(0.45, 0.4, 0.16);
    part.wheelA.set(0, 0, this.cog);
    part.wheelB.set(0, 0, -this.cog * 1.4);
    part.wheelC.set(0, 0, this.cog * 2);
    this.heart(f, dt, open, dying, droop, quick);
  }
  heart(f, dt, open, dying, droop, quick) {
    this.beat = (this.beat + (dt * (open ? 10 : 3)) / STROKE[quick]) % 1; // three to a stroke, so it quickens with the arm
    const pulse = Math.exp(-this.beat * 5) + 0.6 * Math.exp(-((this.beat + 0.75) % 1) * 6),
      life =
        f.mode === 'keyless' || f.mode === 'rundown'
          ? 0.3 + pulse * 0.25
          : dying
            ? (1 - droop) * (0.5 + pulse)
            : open
              ? 0.9 + pulse * 1.6
              : 0.6 + pulse * 0.6;
    this.glow = damp(this.glow, life, 25, dt);
    this.rig.material.emissiveIntensity = this.glow;
  }
}
