/** The Mitten. It is all palm: it flaps along on its cuff, opens wide before it claps, and shakes itself when that hurt. */
import { Quaternion } from 'three';
import { clamp, smooth } from '../../../shared/math.js';
import { col } from '../../colours.js';
import { Character } from '../character.js';
import { curlyCord } from '../../effects/coils.js';
import { GREEN } from './mitten-model.js';
import { YARN } from '../../../sim/enemies/fiddle/mitten.js';
import { repainted } from '../../build/paint.js';

const RED = col('#d23a40'),
  PINE = col('#2f8a68'),
  LEAD = col('#c9cdd6'),
  SNOW = col('#eef4fb'),
  LEVEL = new Quaternion();

/* What it reads past x, z, face, r, id, enter:
     wind 0..1   mate  the other one's id   side  1 or -1   full  what it has caught   alone
     mode 'walk', 'aim', 'clap', 'slap', 'stung', 'reel' */
export class Mitten extends Character {
  constructor(rig, dice) {
    super('mitten', rig, dice);
    this.own = rig.material.map;
    this.lean = this.spring(190, 11);
    this.squash = this.spring(300, 9);
    this.thumb = this.spring(200, 9);
    this.turn = this.spring(150, 12);
  }
  landed() {
    super.landed();
    this.squash.v -= 7;
  }
  on(e) {
    if (e.type === 'mittencatch') {
      this.squash.v -= 6;
      this.thumb.v += 14;
    } else if (e.type === 'mittentoss') {
      this.lean.v += 14;
      this.thumb.v -= 9;
    } else if (e.type === 'mittenwire') this.squash.v += 8;
    else if (e.type === 'mittenpair') this.squash.v += 9;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    let mate = null;
    for (let i = 0; i < W.enemies.length; i++) if (W.enemies[i].id === f.mate) mate = W.enemies[i];
    const green = Math.min(f.id, f.mate || f.id) % 4 > 1;
    this.rig.material.map = green ? repainted(this.own, GREEN) : this.own;
    const { mode } = f,
      wind = smooth(f.wind || 0),
      stung = mode === 'stung' ? 1 : 0,
      silly = mode === 'reel' || f.stun > 0 ? 1 : 0,
      clap = mode === 'clap' || mode === 'slap' ? 1 : 0,
      pace = clamp(this.trail.pace * 0.3),
      lonely = f.alone && mode === 'walk' ? 1 : 0;
    if (stung && !this.was) this.squash.x = -0.42;
    this.was = stung;
    // Back, and back; and then all of it at once.
    this.lean.to = clap ? 0.75 : -0.62 * wind;
    this.squash.to = 0.16 * wind + clap * 0.12;
    this.thumb.to = f.full ? 1 : clap ? 0.2 : -0.5 * wind;
    this.turn.to = lonely * 0.5 * Math.sin(this.age * 5);
    this.stepSprings(dt);
    const { cuff, hand, thumbL, thumbR, eyes, brows, mouth } = this.part,
      flap = Math.sin(this.trail.walked * 3.1) * pace,
      fat = clamp(this.squash.x - this.sunk * 0.14, -0.45, 0.4),
      ow = stung * Math.max(0, 1 - f.modeT / 2.2),
      shake = ow * Math.sin(this.age * 40),
      fingers = wind * 0.05 * Math.sin(this.age * 34);
    this.root.position.y = this.up + 0.22 * Math.abs(flap) + 0.05 * ow * Math.abs(Math.sin(this.age * 20));
    this.model.scale.set(1 - fat * 0.3, 1 + fat * 0.45, 1 - fat * 0.3 + 0.12 * ow);
    this.model.rotation.set(
      this.bz * 0.4 + 0.1 * silly * Math.sin(this.age * 7),
      0,
      -this.bx * 0.4 + 0.13 * flap + 0.05 * shake,
    );
    cuff.set(0, 0, -0.1 * flap);
    hand.set(
      this.lean.x - 0.22 + 0.12 * flap + 0.1 * silly * Math.cos(this.age * 7),
      this.turn.x + shake * 0.22,
      fingers + 0.18 * shake + lonely * 0.2 * Math.sin(this.age * 5),
    );
    // One thumb each, on the side the other one isn't.
    const near = f.side > 0 ? thumbL : thumbR,
      off = f.side > 0 ? thumbR : thumbL,
      out = 0.3 * this.thumb.x * (f.side > 0 ? 1 : -1);
    near.scale.setScalar(1);
    near.set(-0.4 * Math.max(0, this.thumb.x), 0, out + 0.1 * Math.sin(this.age * 3 + f.id));
    off.scale.setScalar(0.001);
    const blink = Math.max(0, Math.cos(this.age * 1.5 + f.id)) ** 80,
      shut = stung && f.modeT < 0.7 ? 0.14 : 1;
    eyes.scale.set(1 + 0.15 * wind, (1 - 0.85 * blink) * shut * (silly ? 0.7 : 1) * (1 + 0.15 * wind), 1);
    eyes.set(0, 0, (silly + ow) * 0.2 * Math.sin(this.age * 11));
    brows.set(0, 0, 0, 0, wind ? -0.07 : ow || lonely ? 0.1 : 0, 0.03);
    mouth.scale.set(1 + 0.6 * wind - 0.4 * lonely, ow ? 2.6 : 1 + wind, 1);
    const c = Math.cos(f.face),
      s = Math.sin(f.face);
    if (f.full) {
      const k = f.full === 'head' ? 0.5 : 0.36;
      effects.lead.put(
        f.x + c * 0.62,
        1.35 + this.up,
        f.z + s * 0.62,
        k,
        k,
        k,
        LEVEL,
        f.full === 'lead' ? LEAD : SNOW,
        f.full === 'lead' ? 0.85 : 0,
        0.4,
      );
    }
    if (mate && f.id < mate.id && !(f.enter > 0) && !(mate.enter > 0))
      curlyCord(
        effects,
        f.x - c * 0.35,
        0.42,
        f.z - s * 0.35,
        mate.x - Math.cos(mate.face) * 0.35,
        0.42,
        mate.z - Math.sin(mate.face) * 0.35,
        YARN,
        0,
        green ? PINE : RED,
        0.72,
        0.17,
      );
    this.shade(effects, f.x, f.z, f.r * (1.1 - 0.6 * clamp(this.up / 16)));
  }
}
