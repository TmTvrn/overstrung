/** The Fuzz. Two eyes in the rug, and then, much too close, the rest of it. */
import { Quaternion } from 'three';
import { TAU, clamp, smooth } from '../../../shared/math.js';
import { cols } from '../../colours.js';
import { Character } from '../character.js';
import { RADIUS } from './fuzz-model.js';

const DEEP = 0.8; // units it settles into the pile
const HIGH = 3.2;
const PILE = cols('#a23a68', '#c67d2e'), // the rug, and the flower in the middle of it
  FLOWER = [4.4, 3.4], // half its width, and its depth
  FLAT = new Quaternion();
const REACH = 11.5; // units the wave runs, as the rules have it

/* What it reads past x, z, face, r, id, enter:
     sink  0..1  down in the pile       wind  0..1  about to stamp
     leap  0..1  over everything        ring, ringX, ringZ  how far its wave has got, and from where
     mode        'sit', 'croak', 'aim', 'smug', 'leap', 'reel' */
export class Fuzz extends Character {
  constructor(rig, dice) {
    super('fuzz', rig, dice);
    this.squash = this.spring(230, 9);
    this.sac = this.spring(150, 7);
    this.press = this.spring(420, 14);
    this.lid = this.spring(190, 13);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.air = 0;
  }
  landed() {
    super.landed();
    this.squash.v -= 7;
  }
  on(e) {
    if (e.type === 'fuzzcroak') {
      this.sac.v += 26;
      this.squash.v += 11;
    } else if (e.type === 'fuzzgulp') this.sac.v += 20;
    else if (e.type === 'fuzzburp') {
      this.sac.v -= 22;
      this.squash.v -= 9;
    } else if (e.type === 'fuzzstamp') {
      this.squash.x = -0.3;
      this.squash.v = -4;
      this.press.x = 1;
      this.sac.v += 9;
    }
  }
  struck(dir, dmg) {
    super.struck(dir, dmg);
    this.squash.v -= 5;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const { mode } = f,
      sink = smooth(f.sink || 0),
      wind = smooth(f.wind || 0),
      leap = clamp(f.leap || 0),
      arc = Math.sin(leap * Math.PI),
      crouch = mode === 'leap' && !leap ? clamp((f.modeT || 0) / 0.28) : 0,
      silly = mode === 'reel' || f.stun > 0 ? 1 : 0,
      smug = mode === 'smug' ? 1 : 0,
      size = f.r / RADIUS;
    if (this.air > 0 && !leap) this.squash.v -= 8;
    this.air = leap;
    const full = mode === 'full' ? 1 : 0;
    this.squash.to = 0.3 * full + 0.26 * wind - 0.28 * crouch + 0.2 * arc;
    this.sac.to = full * (1.5 + 0.25 * Math.sin(this.age * 7)) + 0.2 + 0.55 * wind + 0.3 * smug;
    this.press.to = 0;
    this.lid.to = silly ? 0.25 : smug ? 0.62 : sink > 0.5 ? 0.4 : wind ? 0.05 : 0.28;
    this.stepSprings(dt);
    const breath = 0.04 * Math.sin(this.age * 2.6),
      gloat = smug * Math.abs(Math.sin(this.age * 9)),
      fat = clamp(this.squash.x + breath - this.sunk * 0.14, -0.4, 0.5),
      shake = wind * 0.03 * Math.sin(this.age * 50),
      { body, left, right, lidL, lidR, throat, tongue, handL, handR, legL, legR } = this.part;
    this.root.scale.setScalar(size);
    this.root.position.y = this.up + arc * HIGH - DEEP * sink + 0.1 * gloat;
    this.model.scale.set(1 - fat * 0.35, 1 + fat * 0.7, 1 - fat * 0.35);
    this.model.rotation.set(
      this.bz * 0.3 - 0.22 * wind - 0.5 * Math.cos(leap * Math.PI) * (leap > 0 ? 1 : 0),
      shake,
      -this.bx * 0.3 + 0.07 * gloat * Math.sin(this.age * 4.5) + silly * 0.12 * Math.sin(this.age * 8),
    );
    body.set(0, 0, shake);
    this.part.switch.set(0, 0, 0, 0, -0.2 * clamp(this.press.x, 0, 1) + 0.06 * wind);
    this.rig.material.emissiveIntensity = wind ? 1.2 + 2.6 * wind : smug ? 1.6 + 1.4 * Math.sin(this.age * 22) : 0.35;
    // It blinks one eye at a time.
    const blinkL = Math.max(0, Math.cos(this.age * 1.1 + f.id)) ** 60,
      blinkR = Math.max(0, Math.cos(this.age * 1.1 + f.id - 0.5)) ** 60,
      lid = clamp(this.lid.x);
    lidL.set(-1.15 + 1.5 * Math.max(lid, blinkL), 0, 0);
    lidR.set(-1.15 + 1.5 * Math.max(lid, blinkR), 0, 0);
    // Down in the pile only the eyes are up.
    const stalk = 0.26 * sink + 0.12 * wind;
    left.set(silly * 0.4 * Math.sin(this.age * 9), 0, 0.12 * wind, 0, stalk);
    right.set(silly * 0.4 * Math.cos(this.age * 9), 0, -0.12 * wind, 0, stalk);
    const sac = clamp(this.sac.x, 0, 2.2);
    throat.scale.set(0.7 + 0.42 * sac, 0.6 + 0.5 * sac, 0.7 + 0.5 * sac);
    throat.set(0, 0, 0, 0, 0, 0.1 * sac);
    const lick = smug * clamp(Math.sin(this.age * 5));
    let far = 0.05 + 1.2 * Math.max(lick, silly * 0.8);
    if (f.tongue > 0)
      far = Math.max(far, Math.sqrt((f.tongueX - f.x) ** 2 + (f.tongueZ - f.z) ** 2) * Math.sin(f.tongue * Math.PI));
    tongue.scale.set(1, 1, far);
    tongue.set(0.3 * silly, 0.5 * lick * Math.sin(this.age * 2.2), 0);
    handL.set(-0.6 * wind, 0, 0, 0, 0.1 * wind, 0);
    // One foot up, and held there.
    handR.set(-0.9 * wind, 0, 0, 0, 0.85 * wind + 0.2 * arc, 0.1 * wind);
    const kick = 0.9 * arc;
    legL.set(-kick, 0, 0, 0, 0, -0.6 * arc);
    legR.set(-kick, 0, 0, 0, 0, -0.6 * arc);
    // The pile gives way when it lands and closes over it as it sinks in.
    const stands = (0.24 + 0.92 * sink - 0.2 * clamp(-fat * 3)) * clamp(1 - this.root.position.y * 1.6);
    if (stands > 0.02) {
      const on = (f.x / FLOWER[0]) ** 2 + (f.z / FLOWER[1]) ** 2 < 1 ? 1 : 0,
        wide = f.r * (1.02 - 0.1 * sink - 0.15 * fat);
      effects.oddments.pile.put(f.x, 0, f.z, wide, stands, wide, FLAT, PILE[on], 0, 1);
    }
    if (f.ring) this.wave(f, W, effects);
    this.shade(effects, f.x, f.z, f.r * (1.25 - 0.35 * arc - 0.6 * clamp(this.up / 16)));
  }
  /** Sound with its edges torn: the ring, and teeth all round the front of it. */
  wave(f, W, effects) {
    const k = smooth((1 - f.ring / REACH) * 2.2);
    effects.shocks.put(f.ringX, f.ringZ, f.ring, k, W.strings);
    effects.teeth(f.ringX, f.ringZ, f.ring, k, W.strings, (f.id * 0.37) % TAU, this.age);
  }
}
