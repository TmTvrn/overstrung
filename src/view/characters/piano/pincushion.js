/** The Pincushion: a stuffed tomato with nothing to walk on. It gets about by squashing, and flattens itself to puff its pins. */
import * as THREE from 'three';
import { HEIGHT } from '../../../shared/arena.js';
import { clamp, smooth } from '../../../shared/math.js';
import { col } from '../../colours.js';
import { LEAD } from '../../strings/carried.js';
import { Character } from '../character.js';

const PINS = 8,
  FLAT = 0.62, // radians a pin turns to lie along the velvet
  REGROW = 1.1, // seconds until the next eight have worked their way out
  STUCK = 6, // lead seen in it at once; more is only heavier
  IN = 0.86, // how far out from its middle the lead sits, of its radius
  SHUFFLE = 5.2; // squashes to a unit walked
const DULL = col('#9a9da6'),
  STILL = new THREE.Quaternion();

export class Cushion extends Character {
  constructor(rig, dice) {
    super('cushion', rig, dice);
    this.fat = this.spring(260, 9); // it is stuffed, so it goes on wobbling
    this.leanX = this.spring(120, 8);
    this.leanZ = this.spring(120, 8);
    this.drag = this.spring(40, 6); // the strawberry, on its cord
    this.pins = Array.from({ length: PINS }, (_, i) => this.part[`pin${i}`]);
    this.lead = Array.from({ length: STUCK }, () => ({ at: 0, y: 0, on: false }));
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.out = 1;
    this.next = 0;
    this.flying = false;
    this.was = face;
    for (const l of this.lead) l.on = false;
  }
  landed() {
    super.landed();
    this.fat.v += 9;
  }
  on(e) {
    if (e.type === 'puff') {
      this.out = 0; // those were the ones you saw
      this.fat.v -= 13;
    } else if (e.type === 'stick') {
      const l = this.lead[this.next++ % STUCK];
      l.at = e.dir + Math.PI - this.face;
      l.y = 0.5 + this.dice() * 0.35;
      l.on = true;
      this.struck(e.dir, 1);
      this.fat.v += 3;
    } else if (e.type === 'die') {
      // Its pins have gone and its stuffing with them: what is left is a skin.
      this.part.body.scale.set(1.22, 0.32, 1.22);
      for (const p of this.pins) p.scale.setScalar(1e-3);
    }
  }

  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const { trail, part } = this,
      going = clamp(trail.pace / 1.4),
      squash = f.squash || 0,
      reeling = f.mode === 'reel' ? 1 : 0,
      c = Math.cos(f.face),
      s = Math.sin(f.face);
    this.fat.to = squash * 0.58 + going * (1 - squash) * 0.12 * (0.5 + 0.5 * Math.sin(trail.walked * SHUFFLE));
    this.leanZ.to = clamp((trail.vx * c + trail.vz * s) / 9, -0.35, 0.35) * (reeling ? 1.3 : 1);
    this.leanX.to = clamp((trail.vx * s - trail.vz * c) / 9, -0.35, 0.35) * (reeling ? 1.3 : 1);
    this.drag.v += (this.was - f.face) * 9;
    this.was = f.face;
    this.stepSprings(dt);
    this.out = Math.min(1, this.out + dt / REGROW);
    const fat = clamp(this.fat.x - this.sunk * 0.25, -0.35, 0.62),
      // The last breath before it lets go it shivers.
      shiver = squash > 0.75 ? Math.sin(W.t * 70) * 0.03 * (squash - 0.75) * 4 : 0,
      grown = smooth(this.out);
    part.body.scale.set(1 + fat * 0.42, 1 - fat, 1 + fat * 0.42);
    part.body.set(this.bz * 0.22 + this.leanZ.x * 0.5, shiver, -this.bx * 0.22 - this.leanX.x * 0.5);
    for (let i = 0; i < PINS; i++) {
      const p = this.pins[i];
      p.set(FLAT * squash + Math.sin(W.t * 2.2 + i * 1.9) * 0.05 * (1 - squash) - reeling * 0.2);
      p.scale.setScalar(Math.max(0.05, grown));
    }
    part.tail.set(0, clamp(this.drag.x, -0.9, 0.9) + Math.sin(trail.walked * SHUFFLE * 0.5) * 0.2 * going, 0);
    const leap = f.mode === 'vault' ? f.leap : 0;
    this.root.position.y = this.up + Math.sin(leap * Math.PI) * 4.6;
    if (f.mode !== 'vault' && this.flying) this.fat.v += 16; // and flat as a cake where it comes down
    this.flying = f.mode === 'vault';
    if (this.flying) this.fat.to = -0.3 * Math.sin(leap * Math.PI * 2 + 0.6);
    this.wearing(f, fat, effects);
    this.shade(effects, f.x, f.z, this.high ? 0.35 + 0.8 * (1 - this.up / 16) : 1.35 + fat * 0.4);
    if (trail.pace > 3) this.dust(effects, 'shove', dt, 30, f.x, f.z, 0.1);
  }
  /** The lead you have wasted on it. */
  wearing(f, fat, effects) {
    const r = 0.27 * LEAD,
      out = this.size * IN * (1 + fat * 0.42);
    for (const l of this.lead) {
      if (!l.on) continue;
      const a = l.at + f.face;
      effects.lead.put(
        f.x + Math.cos(a) * out,
        this.up + this.size * l.y * (1 - fat) + HEIGHT * 0.1,
        f.z + Math.sin(a) * out,
        r,
        r,
        r,
        STILL,
        DULL,
        0.85,
        0.45,
      );
    }
  }
}
