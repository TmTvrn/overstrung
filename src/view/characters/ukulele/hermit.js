/** The Hermit: sideways, always in a hurry, and never far from its own front door. */
import { Color, Euler, Quaternion } from 'three';
import { clamp, smooth } from '../../../shared/math.js';
import { Character } from '../character.js';
import { INK } from './beach-kit.js';
import { LEGS, RADIUS } from './hermit-model.js';
import { repainted } from '../../build/paint.js';

/* What it reads past x, z, face, r, id, enter:
     bare   it has no shell
     tuck   0..1  how far in it has pulled
     wind   0..1  winding up to slide
     spin   radians
     storeys  shells it has on, one above the other: more than one, and it is the Landlord
     mode   'walk', 'aim', 'slide', 'tuck', 'reel' */
// The Landlord is a purple crab under blue and gold.
const LANDLORD = { [INK.CORAL]: 0x9a4fe0, [INK.CORALDARK]: 0x5f2aa8, [INK.STRIPE]: 0x1f6fd0, [INK.PEACH]: 0xffd76a };
const STOREY = { at: 1.62, up: 0.92, size: [1.75, 1.4] }; // how high the second one sits, how much higher the third, and how big they are
const UPSTAIRS = new Color(1, 1, 1),
  ON = new Quaternion(),
  TILT = new Euler(0, 0, 0, 'YXZ');

export class Hermit extends Character {
  constructor(rig, dice) {
    super('hermit', rig, dice);
    this.own = rig.material.map;
    this.inside = this.spring(320, 18);
    this.hop = this.spring(170, 9);
    this.snap = this.spring(300, 9);
    this.squash = this.spring(260, 9);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.turned = 0;
  }
  on(e) {
    if (e.type === 'hermitout') this.hop.v += 15;
    else if (e.type === 'hermithome') {
      this.squash.v -= 9;
      this.snap.v += 8;
    }
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    this.rig.material.map = f.champion ? repainted(this.own, LANDLORD) : this.own;
    const bare = f.bare ? 1 : 0,
      silly = f.stun > 0 || f.mode === 'reel' ? 1 : 0,
      wind = smooth(f.wind || 0),
      sliding = f.mode === 'slide' || f.mode === 'aim',
      pace = clamp(this.trail.pace * 0.35);
    this.inside.to = clamp(f.tuck || 0);
    this.hop.to = 0;
    this.snap.to = wind || (bare && pace > 0.3) ? 0.5 : 0;
    this.stepSprings(dt);
    if (sliding) this.turned = (f.spin || 0) % 6.2832;
    else {
      if (this.turned > Math.PI) this.turned -= 6.2832;
      this.turned *= Math.exp(-dt * 10);
    }
    const tuck = clamp(this.inside.x, -0.1, 1.05),
      hop = Math.max(0, this.hop.x),
      run = this.trail.walked * 6,
      fat = clamp(this.squash.x - this.sunk * 0.2, -0.3, 0.3),
      jitter = bare * pace * 0.09 * Math.sin(this.age * 33),
      { shell, crab, trunks, eyes, clawL, clawR } = this.part;
    // Bare it is small to the rules, but the crab is the size it always was.
    this.root.scale.setScalar(bare ? 1.12 : f.r / RADIUS);
    this.root.position.y = this.up + hop * (bare ? 1.5 : 0.4);
    this.model.scale.set(1 - fat * 0.4, 1 + fat, 1 - fat * 0.4);
    this.model.rotation.set(
      this.bz * 0.35,
      sliding || Math.abs(this.turned) > 0.01 ? this.turned : 0,
      -this.bx * 0.35 + jitter,
    );
    shell.scale.setScalar(bare ? 1e-3 : 1);
    trunks.scale.setScalar(bare ? 1 + 0.12 * hop : 1e-3);
    // It lifts its house to walk, and sets it down to slide.
    shell.set(
      -0.1 * (1 - tuck),
      0,
      0.09 * Math.sin(run) * pace + silly * 0.14 * Math.sin(this.age * 10),
      0,
      0.12 * (1 - tuck) + 0.05 * Math.abs(Math.sin(run)) * pace - 0.1 * tuck,
      0,
    );
    this.upstairs(f, effects, 0.09 * Math.sin(run) * pace + silly * 0.2 * Math.sin(this.age * 10));
    const small = 1 - 0.72 * tuck * (1 - bare);
    crab.scale.setScalar(small);
    crab.set(
      -0.1 * wind,
      0,
      silly * 0.16 * Math.sin(this.age * 9),
      0,
      -0.1 * tuck + 0.05 * Math.abs(Math.sin(run)) * pace,
      -0.42 * tuck + (1 - tuck) * 0.22 * (1 - bare),
    );
    const blink = Math.max(0, Math.cos(this.age * 1.8 + f.id)) ** 80,
      look = 0.16 * Math.sin(this.age * 1.4 + f.id * 2);
    eyes.scale.set(1 + 0.15 * bare, (1 - 0.8 * blink) * (1 + 0.25 * bare), 1 + 0.15 * bare);
    eyes.set(
      0.2 * silly * Math.sin(this.age * 8),
      look,
      silly * 0.4 * Math.cos(this.age * 8) - 0.12 * Math.sin(run) * pace,
    );
    // Bare, both claws go up in the air.
    const up = bare * (0.7 + 0.35 * Math.sin(this.age * 19)),
      nip = 0.2 * Math.max(0, Math.sin(this.age * 2.1 + f.id)) ** 6 + 0.3 * this.snap.x;
    clawL.set(-up - nip, 0.25 + 0.2 * Math.sin(run) * pace, 0);
    clawR.set(-up * 0.9 - nip * 0.5, -0.25 + 0.2 * Math.sin(run) * pace, 0);
    for (let i = 0; i < LEGS; i++) {
      const side = i % 2 ? 1 : -1,
        step = Math.sin(run + i * 2.1);
      this.part[`leg${i}`]?.set(
        0,
        0.35 * step * pace,
        side * (0.3 * Math.max(0, step) * pace + silly * 0.25 * Math.sin(this.age * 21 + i)),
      );
    }
    if (f.mode === 'slide') this.dust(effects, `slide${f.id}`, dt, 22, f.x, f.z, 0.08, 1.4, 0.4, 0.07);
    else if (wind > 0.3) this.dust(effects, `rev${f.id}`, dt, 20 * wind, f.x, f.z, 0.08, 2, 0.3, 0.07);
    this.shade(effects, f.x, f.z, (bare ? 0.75 : f.r) * (1.15 - 0.3 * clamp(hop) - 0.6 * clamp(this.up / 16)));
  }
  /** The rest of the Landlord's property. Each sways a little more than the one it stands on. */
  upstairs(f, effects, sway) {
    const k = this.root.scale.x;
    for (let i = 0; i < f.storeys - 1; i++) {
      const lean = sway * (i + 1) * 1.6 + 0.05 * (i + 1) * Math.sin(this.age * 2.3 + i),
        side = Math.sin(lean) * (i + 1) * k,
        size = STOREY.size[i] * k;
      ON.setFromEuler(TILT.set(0, Math.PI / 2 - f.face + this.turned * (1 + 0.15 * i) + (i ? -1.9 : 1.7), lean));
      effects.oddments.shell.put(
        f.x - Math.sin(f.face) * side,
        this.root.position.y + (STOREY.at + STOREY.up * i) * k * this.model.scale.y,
        f.z + Math.cos(f.face) * side,
        size,
        size,
        size,
        ON,
        UPSTAIRS,
        0,
        0.4,
      );
    }
  }
}
