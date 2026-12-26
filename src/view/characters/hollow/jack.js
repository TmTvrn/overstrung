/** The Jack. All nose and hurry, with its tail behind it: a stub of curly cable when it is loose, and the width of the floor when it isn't. */
import { Color, Vector3 } from 'three';
import { clamp, smooth } from '../../../shared/math.js';
import { col } from '../../colours.js';
import { Character } from '../character.js';
import { cable, curlyCord } from '../../effects/coils.js';
import { repainted } from '../../build/paint.js';

const WIRE = col('#8a3fc4'),
  LIVE = new Color(0.3, 0.85, 1.6),
  AT = new Vector3();
// Splitter, in orange, with orange cable, and two of it.
const SPLITTER = { 2: 0xf0541e, 3: 0xffd23c, 7: 0x18b7c4, 8: 0xa8fff4 },
  ORANGE = col('#ff6a1c');
const TAIL = 1.5; // units of it when it is loose

/* What it reads past x, z, face, r, id, enter:
     wind          0..1   about to run, or to spit
     out           0..1   is its cable out?
     ax, az, bx, bz       where that is plugged in, and where it is going
     first         above 0, Splitter has one lying already, from px, pz to qx, qz
     mode          'walk', 'aim', 'plug', 'run', 'live', 'reel' */
export class Jack extends Character {
  constructor(rig, dice) {
    super('jack', rig, dice);
    this.own = rig.material.map;
    this.squash = this.spring(260, 10);
    this.nod = this.spring(180, 11);
    this.swing = this.spring(60, 5);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.was = face;
    this.glow = 0;
  }
  landed() {
    super.landed();
    this.squash.v -= 6;
  }
  on(e) {
    if (e.type === 'jackplug') this.nod.v += 8;
    else if (e.type === 'jackrun') this.squash.v += 8;
    else if (e.type === 'spit') this.nod.v -= 9;
    else if (e.type === 'jackyank' || e.type === 'jacktrip') this.squash.v -= 10;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    this.rig.material.map = f.champion ? repainted(this.own, SPLITTER) : this.own;
    const { mode } = f,
      wind = smooth(f.wind || 0),
      silly = mode === 'reel' || f.stun > 0 ? 1 : 0,
      live = mode === 'live',
      run = mode === 'run' ? 1 : 0,
      pace = clamp(this.trail.pace * 0.25);
    this.swing.v += clamp(this.was - f.face, -0.5, 0.5) * 9;
    this.was = f.face;
    this.swing.to = 0;
    this.squash.to = mode === 'plug' ? -0.2 * wind : run ? 0.14 : 0;
    this.nod.to = silly ? -0.75 : mode === 'plug' ? 0.25 * wind : run ? 0.2 : -0.28 * wind;
    this.stepSprings(dt);
    const hopping = mode === 'walk' ? Math.max(0, Math.sin(((f.modeT || 0) / 0.42) * Math.PI)) * pace : 0,
      stride = Math.sin(this.trail.walked * 3.4) * pace * (run || 0.3),
      hum = live ? Math.sin(this.age * 90) * 0.02 : 0,
      fat = clamp(this.squash.x - this.sunk * 0.13, -0.35, 0.35),
      { body, nose, eyes, heel, toe } = this.part;
    this.glow += ((live ? 0.55 + 0.45 * wind : mode === 'aim' ? wind : 0) - this.glow) * Math.min(1, dt * 12);
    this.rig.material.emissiveIntensity = this.glow * 1.7;
    const leap = f.mode === 'vault' ? f.leap : 0;
    this.root.scale.setScalar((this.size * f.r) / 0.85); // Splitter's halves are small
    this.root.position.y = this.up + 0.62 * hopping + 0.14 * Math.abs(stride) + 3.4 * Math.sin(leap * Math.PI);
    this.model.scale.set(1 - fat * 0.4, 1 + fat * 0.5, 1 - fat * 0.4 + 0.12 * run);
    this.model.rotation.set(
      this.bz * 0.35,
      silly * 0.4 * Math.sin(this.age * 6),
      -this.bx * 0.35 + 0.12 * stride + silly * 0.2 * Math.sin(this.age * 8) + hum,
    );
    body.set(this.nod.x + 0.2 * hopping, 0, hum * 2, 0, 0.05 * Math.sin(this.age * 2.7));
    nose.set(0, 0, 0, 0, 0, -0.16 * wind + (live ? 0.04 * Math.sin(this.age * 60) : 0));
    const blink = Math.max(0, Math.cos(this.age * 2.1 + f.id)) ** 90,
      big = 1 + 0.18 * wind + 0.12 * run;
    eyes.scale.set(big, big * (silly ? 0.45 : 1 - 0.85 * blink), big);
    eyes.set(0, 0, silly * 0.25 * Math.sin(this.age * 11));
    const kick = silly * 0.7 * Math.sin(this.age * 17);
    heel.set(0.7 * stride + kick, 0, 0, 0, 0.3 * Math.max(0, stride), 0.35 * stride);
    toe.set(-0.7 * stride - kick, 0, 0, 0, 0.3 * Math.max(0, -stride), -0.35 * stride);
    if (this.glow > 0.05) {
      const c = Math.cos(f.face),
        s = Math.sin(f.face);
      AT.set(f.x + c * 1.7, 1 + this.up, f.z + s * 1.7);
      effects.gleam(AT, 0.3, 0.55 * this.glow);
    }
    if (f.enter > 0) return void this.shade(effects, f.x, f.z, 0.4);
    const back = f.face + Math.PI + this.swing.x * 0.7,
      tx = f.x + Math.cos(back) * 0.85,
      tz = f.z + Math.sin(back) * 0.85,
      ty = 0.9 + this.root.position.y;
    const wire = f.champion ? ORANGE : WIRE;
    if (f.first) cable(effects, f.px, f.pz, f.qx, f.qz, 0.7, wire, LIVE, 1, this.age);
    if (mode === 'plug' || run) cable(effects, f.ax, f.az, tx, tz, 0.55, wire, LIVE, 0.25, this.age, 0.16);
    else if (live) cable(effects, f.ax, f.az, f.bx, f.bz, 0.7, wire, LIVE, 1, this.age);
    else {
      const wag = 0.5 * Math.sin(this.age * (silly ? 13 : 4));
      curlyCord(
        effects,
        tx,
        ty,
        tz,
        f.x + Math.cos(back + wag * 0.5) * (0.85 + TAIL),
        0.2 + 0.5 * hopping,
        f.z + Math.sin(back + wag * 0.5) * (0.85 + TAIL),
        TAIL + 0.3,
        0,
        wire,
        0.95,
        0.2,
      );
    }
    this.shade(effects, f.x, f.z, f.r * (1.2 - 0.6 * clamp(this.up / 16)));
  }
}
