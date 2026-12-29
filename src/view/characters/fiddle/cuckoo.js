/** The Cuckoo. A house has not much of a waist, so it acts with its roof and its moustache, which is the time. */
import { Color, Quaternion, Vector3 } from 'three';
import { TAU, clamp, damp, smooth, turn } from '../../../shared/math.js';
import { WHITE, col } from '../../colours.js';
import { Character } from '../character.js';
import { curlyCord } from '../../effects/coils.js';
import { CHALK, GLEAM } from '../../effects/sprites.js';

const LEAP = 4.2,
  LIFT = 0.34, // how far its chains hold the house off its cones
  IRON = col('#6d655c'),
  DROOP = 1.98, // ten past eight: how it wears them
  CHEER = 0.92, // ten to two
  AT = new Vector3();

/* What it reads past x, z, face, r, id, enter:
     phase 1..4   arm  which way its hand points, on the floor   out  its two hands, not 0 while they are away   stuck  seconds one is in its face
     swung, paid  the weight on its chain   wind 0..1   open 0..1   beat  of its last hour   leap 0..1
     mode 'walk', 'aim', 'strike', 'swing', 'hook', 'open', 'house', 'vault', 'midnight', 'spent', 'farewell' */
export class Cuckoo extends Character {
  constructor(rig, dice) {
    super('cuckoo', rig, dice);
    this.squash = this.spring(170, 8);
    this.tilt = this.spring(85, 6);
    this.jaw = this.spring(300, 13);
    this.brow = this.spring(160, 12);
    this.long = this.spring(120, 9);
    this.short = this.spring(100, 9);
    this.burst = this.spring(90, 4);
    this.roof = this.spring(260, 9);
    this.lids = this.spring(190, 8);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.long.x = this.long.to = DROOP;
    this.short.x = this.short.to = -DROOP;
    this.heat = 0;
    this.air = 0;
  }
  landed() {
    super.landed();
    this.squash.v -= 8;
    this.roof.v += 8;
  }
  struck(dir, dmg) {
    super.struck(dir, dmg);
    this.squash.v -= 4;
  }
  on(e) {
    if (e.type === 'cuckoothrow') {
      this.tilt.v += 5;
      this.squash.v += 4;
      this.jaw.v += 8;
    } else if (e.type === 'cuckoostrike') {
      this.squash.v -= e.twelve ? 5 : 8;
      this.jaw.x = 1.1;
      this.roof.v += 7;
    } else if (e.type === 'cuckooknock') {
      this.squash.v -= 3;
      this.roof.v += 4;
    } else if (e.type === 'cuckoohand') this.squash.v -= 3;
    else if (e.type === 'cuckooopen') {
      this.roof.v += 12;
      this.squash.v += 6;
      this.lids.v += 12;
    } else if (e.type === 'cuckoospent') {
      this.burst.v += 14;
      this.roof.v += 16;
    } else if (e.type === 'cuckooknell') {
      this.squash.v += e.last ? 10 : 5;
      this.roof.v += e.last ? 18 : 6;
      this.jaw.x = 1;
    } else if (e.type === 'cuckoobird') {
      this.lids.v += 14;
      this.squash.v += 6;
    } else if (e.type === 'hello') {
      // Up go both its hands, and out come the doors to see who is there.
      this.lids.v += 15;
      this.squash.v += 7;
      this.roof.v += 9;
      this.jaw.x = 1.2;
    }
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const { mode } = f,
      wind = smooth(f.wind || 0),
      leap = clamp(f.leap || 0),
      arc = Math.sin(leap * Math.PI),
      open = mode === 'open' ? 1 : 0,
      banging = f.back > 0 ? Math.sin(this.age * 47) * (f.back < 1.1 ? 1 : 0.3) : 0, // somebody indoors wants to be let out
      spent = mode === 'spent' ? 1 : 0,
      swinging = mode === 'swing' || mode === 'hook' ? 1 : 0,
      empty = mode === 'house' ? 1 : 0,
      bow = mode === 'farewell' ? 1 : 0,
      tolling = mode === 'midnight' || mode === 'strike' || (empty && wind) ? 1 : 0,
      hello = this.flourish(1.5),
      down = open || spent;
    if (this.air > 0 && !leap) this.squash.v -= 10;
    this.air = leap;
    this.squash.to = tolling ? 0.16 * wind : swinging ? 0.08 : 0;
    this.tilt.to = mode === 'aim' ? -0.24 * wind : mode === 'hook' ? 0.5 : down ? -0.42 : 0;
    this.jaw.to = down ? 0.7 : empty ? 0.1 : hello ? hello : 0.12 + 0.35 * wind * (1 - tolling);
    this.brow.to = down || bow ? -1 : empty ? -0.2 : 0.3 + 0.7 * wind;
    this.burst.to = spent ? 1 : 0;
    this.roof.to = 0;
    this.lids.to = f.back > 0 ? 0.14 * Math.max(0, banging) : f.open || 0;
    this.point(f, tolling, wind, down, hello, bow, dt);
    this.stepSprings(dt);
    const p = this.part,
      pace = clamp(this.trail.pace * 0.45),
      stride = Math.sin(this.trail.walked * 1.9) * pace * (1 - swinging),
      tick = Math.sin(W.t * Math.PI * 2),
      fat = clamp(this.squash.x - this.sunk * 0.13, -0.32, 0.34),
      buzz =
        0.03 * banging +
        (tolling * wind * 0.02 + bow * 0.012 + spent * 0.02 * Math.sin(this.age * 5)) * Math.sin(this.age * 71);
    this.root.position.y = this.up + LEAP * arc;
    this.model.scale.set(1 - fat * 0.4, 1 + fat * 0.55, 1 - fat * 0.4);
    const courtesy = bow && f.beat < 4 ? 0.2 * this.flash : 0;
    this.model.rotation.set(
      this.tilt.x + courtesy + this.bz * 0.15 - (leap ? 0.4 * Math.cos(leap * Math.PI) : 0),
      buzz,
      -this.bx * 0.15 + 0.13 * stride + down * 0.08 * Math.sin(this.age * 5),
    );
    p.house.set(-0.3, 0, buzz + 0.05 * stride, 0, LIFT + 0.12 * Math.abs(stride), 0);
    p.roof.set(0, 0, 0.03 * this.roof.x, 0, 0.09 * Math.abs(this.roof.x) + 0.35 * this.burst.x, 0);
    // Doors: past flat, and they bang.
    const doors = Math.max(0, this.lids.x + 0.5 * hello);
    p.doorL.set(0, 2.1 * doors, 0);
    p.doorR.set(0, -2.1 * doors, 0);
    p.lamp.scale.setScalar(doors > 0.05 ? 1 : 0.001);
    const out = clamp(this.burst.x, 0, 1.3);
    p.springs.scale.set(1, 1, Math.max(0.001, out * (1 + 0.12 * Math.sin(this.age * 9))));
    p.springs.set(0.12 * Math.sin(this.age * 6), 0.1 * Math.sin(this.age * 4.7), 0);
    p.bob.set(0, 0, 0.5 * tick * (down ? 0 : 1));
    const blink = Math.max(0, Math.cos(this.age * 1.1)) ** 90,
      wide = 1 + 0.15 * wind + 0.15 * hello,
      asleep = empty ? 0.24 : 1;
    p.eyes.scale.set(wide, wide * asleep * (down ? 0.8 : 1 - 0.9 * blink), 1);
    p.eyes.set(0, 0, down * 0.35 * Math.sin(this.age * 7));
    p.brows.set(0, 0, 0, 0, -0.14 * clamp(this.brow.x, -1.2, 1), 0.02);
    p.mouth.scale.set(1 + 0.4 * clamp(this.jaw.x, 0, 1), 0.7 + 2.2 * clamp(this.jaw.x, 0, 1.2), 1);
    this.heat = damp(this.heat, down || empty ? 1.2 : 0.5 + 0.6 * wind + bow * (0.6 + 0.5 * f.beat), 6, dt);
    this.rig.material.emissiveIntensity = this.heat;
    this.legs(f, effects, stride, swinging, arc);
    if (tolling) this.hour(f, effects, wind);
    if (doors > 0.3 && dt > 0 && down) this.dust(effects, 'clock', dt, 9, f.x, f.z, 3, 0.7, 0.45, 0.08);
    if (doors > 0.4) {
      AT.set(f.x + Math.cos(f.face) * 0.7, 4.1, f.z + Math.sin(f.face) * 0.7);
      effects.gleam(AT, 0.45, 0.1 * doors);
    }
    this.shade(effects, f.x, f.z, f.r * (1.25 - 0.35 * arc - 0.6 * clamp(this.up / 16)));
  }
  /** What time it is. Away, a hand is away; and one that has come home the wrong way sticks straight out. */
  point(f, tolling, wind, down, hello, bow, dt) {
    const { long, short } = this.part,
      rel = turn(f.face, f.arm);
    if (tolling) {
      this.long.to = nearest(this.long.x, Math.PI - rel);
      this.short.to = nearest(this.short.x, Math.PI - rel);
    } else if (f.mode === 'aim') {
      // Both of them at you.
      this.long.to = nearest(this.long.x, Math.PI + 0.1);
      this.short.to = nearest(this.short.x, Math.PI - 0.1);
    } else if (bow) {
      this.long.to = nearest(this.long.x, 0);
      this.short.to = nearest(this.short.x, 0);
    } else if (down) {
      // Round and round, one of them each way.
      this.long.to += dt * 7;
      this.short.to -= dt * 4;
    } else {
      const at = hello ? CHEER : DROOP + 0.07 * Math.sin(this.age * 2.4);
      this.long.to = nearest(this.long.x, at);
      this.short.to = nearest(this.short.x, -at);
    }
    const stuck = f.stuck > 0 ? 1 : 0;
    long.scale.setScalar(f.out[0] || (f.due[0] > 0.25 && !stuck) ? 0.001 : 1);
    short.scale.setScalar(f.out[1] || f.due[1] > 0.25 ? 0.001 : 1);
    if (stuck)
      long.set(-Math.PI / 2 + 0.2 * Math.sin(this.age * 23) * Math.exp(-3 * (4.4 - f.stuck)), 0, 0, 0.2, 0.1, 0.8);
    else long.set(-0.25 * (f.mode === 'aim' ? wind : 0), 0, this.long.x);
    short.set(0, 0, this.short.x);
  }
  /** Two iron pine cones on two chains; one of them is, sometimes, a good way off. */
  legs(f, effects, stride, swinging, arc) {
    const c = Math.cos(f.face),
      s = Math.sin(f.face),
      { coneL, coneR } = this.part;
    coneL.set(0.35 * stride, 0, 0, 0, 0.42 * Math.max(0, stride) + 0.2 * arc, 0.4 * stride);
    if (!swinging || !(f.paid > 0))
      coneR.set(-0.35 * stride, 0, 0, 0, 0.42 * Math.max(0, -stride) + 0.2 * arc, -0.4 * stride);
    else {
      const dx = Math.cos(f.swung) * f.paid,
        dz = Math.sin(f.swung) * f.paid,
        k = this.size,
        wild = f.mode === 'hook' ? 0.2 : 1.25;
      // In its own right and forward, since that is what its legs are hung in.
      coneR.set(wild * 1, 0, 0, (dx * s - dz * c) / k + 0.62, 0.25, (dx * c + dz * s) / k - 0.1);
      const from = 1.3 + LIFT;
      for (let i = 1; i < 22; i++) {
        const t = i / 22;
        CHAIN.setFromAxisAngle(UP, -f.swung);
        if (i % 2) CHAIN.multiply(QUARTER);
        effects.coils.put(
          f.x + dx * t,
          from + (1.05 - from) * t - 0.25 * Math.sin(t * Math.PI) * (1 - 0.6 * (f.wind || 0)),
          f.z + dz * t,
          0.85,
          0.85,
          0.85,
          CHAIN,
          IRON,
          0.8,
          0.4,
        );
      }
      effects.shade(f.x + dx, f.z + dz, 0.75);
    }
    for (const side of [1, -1]) {
      if (side < 0 && swinging) continue;
      const x = f.x + s * 0.62 * side,
        z = f.z - c * 0.62 * side,
        y = this.root.position.y;
      curlyCord(
        effects,
        x + c * 0.1,
        y + 1.45,
        z + s * 0.1,
        x + c * (0.1 + 0.4 * stride * side),
        y + 1.1 + 0.42 * Math.max(0, stride * side),
        z + s * (0.1 + 0.4 * stride * side),
        0.4,
        0,
        IRON,
        0.8,
        0.14,
      );
    }
  }
  /** On the floor, in chalk and in light: the one hour there will be nothing from. */
  hour(f, effects, wind) {
    const strong = 0.7 + 0.7 * wind;
    for (let i = -1; i <= 1; i++) {
      const a = f.arm + i * 0.5,
        c = Math.cos(a),
        s = Math.sin(a),
        from = f.r + 0.5;
      effects.floor.put(
        CHALK,
        f.x + c * from,
        0.03,
        f.z + s * from,
        c,
        0,
        s,
        WHITE,
        1,
        i ? 3.2 + 2 * wind : 5 + 3 * wind,
        strong * (i ? 0.8 : 1.6),
        i ? 2 : 1,
      );
    }
    // Lamplight from between the numerals, along both edges and down the middle.
    for (let i = 0; i < 24; i++) {
      const t = ((this.age * 1.3 + Math.floor(i / 3) / 8) % 1) * 7,
        a = f.arm + ((i % 3) - 1) * 0.5;
      effects.air.put(
        GLEAM,
        f.x + Math.cos(a) * (t + f.r),
        0.12,
        f.z + Math.sin(a) * (t + f.r),
        0,
        0,
        0,
        LAMP,
        1.5 * strong * (1 - t / 7),
        i % 3 === 1 ? 0.75 : 0.4,
        1,
      );
    }
  }
}
const LAMP = new Color(1, 0.52, 0.08); // stronger than gold is: it has to be seen on blue
const CHAIN = new Quaternion(),
  UP = new Vector3(0, 1, 0),
  QUARTER = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
/** The same angle, by the shortest way from where it is now. */
const nearest = (from, to) => to + Math.round((from - to) / TAU) * TAU;
