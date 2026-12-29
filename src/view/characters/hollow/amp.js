/** The Amp. All of it is a face, and it plays with its whole body: it leans into a chord, chews on what it hears, and when its lid goes up
    you can see right into the works. */
import { Color, Quaternion, Vector3 } from 'three';
import { clamp, damp, smooth } from '../../../shared/math.js';
import { col } from '../../colours.js';
import { Character } from '../character.js';
import { cable } from '../../effects/coils.js';

const HIGH = 4.2;
const REACH = 13; // units its ring runs, as the rules have it
const WIRE = col('#e8573c'),
  LIVE = new Color(1.5, 0.8, 0.25),
  CHROME = col('#e6ecf0'),
  LEVEL = new Quaternion(),
  AT = new Vector3();

/* What it reads past x, z, face, r, id, enter:
     phase  1..3    wind  0..1  about to play        open   0..1  how far its lid is up
     empty          its valves are out               leap   0..1  over the wire
     reach  0..1    how far its lead has got         leadX, leadZ where the plug is
     din    0..1    the worst howl there is          ring, ringX, ringZ
     mode           'walk', 'aim', 'reach', 'wired', 'crash', 'open', 'hollow', 'flee', 'vault', 'bow' */
export class Amp extends Character {
  constructor(rig, dice) {
    super('amp', rig, dice);
    this.lid = this.spring(150, 7);
    this.works = this.spring(130, 6);
    this.squash = this.spring(170, 8);
    this.jaw = this.spring(300, 13);
    this.brow = this.spring(160, 12);
    this.lean = this.spring(130, 11);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.air = this.heat = this.sway = 0;
  }
  landed() {
    super.landed();
    this.squash.v -= 8;
  }
  on(e) {
    if (e.type === 'ampstrum') {
      this.jaw.x = 1.3;
      this.squash.v -= 7;
      this.lean.v += 7;
    } else if (e.type === 'ampthud') this.squash.v -= 3;
    else if (e.type === 'hello') {
      // One chord, to see whether it is on. It is on.
      this.jaw.x = 1.35;
      this.squash.v -= 9;
      this.lean.v -= 5;
      this.lid.v += 7;
      this.brow.v -= 9;
    } else if (e.type === 'ampopen') {
      this.lid.v += 16;
      this.works.v += 14;
      this.squash.v += 6;
    } else if (e.type === 'ampnote') {
      this.jaw.x = 1.2;
      this.squash.v += e.last ? 12 : 6;
    } else if (e.type === 'crash') this.squash.x = -0.3;
  }
  struck(dir, dmg) {
    super.struck(dir, dmg);
    this.squash.v -= 5;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const { mode } = f,
      wind = smooth(f.wind || 0),
      leap = clamp(f.leap || 0),
      arc = Math.sin(leap * Math.PI),
      open = mode === 'open' ? 1 : 0,
      fleeing = mode === 'flee' ? 1 : 0,
      bow = mode === 'bow' ? 1 : 0,
      hollow = f.empty ? 1 : 0,
      din = f.din || 0,
      last = bow ? smooth(clamp(((f.modeT || 0) - 2.9) / 0.4)) : 0,
      spent = bow ? smooth(clamp(((f.modeT || 0) - 4) / 1.1)) : 0,
      pace = clamp(this.trail.pace * 0.4);
    if (this.air > 0 && !leap) this.squash.v -= 11;
    this.air = leap;
    this.lid.to = open ? 1 : fleeing || (hollow && !leap) ? 0.42 + 0.3 * Math.abs(Math.sin(this.age * 7)) * pace : 0;
    this.works.to = open ? 1 : 0;
    this.squash.to =
      mode === 'crash' || (mode === 'hollow' && wind)
        ? -0.24 * wind
        : mode === 'squat'
          ? -0.4 * wind
          : mode === 'dazed'
            ? -0.12
            : 0.1 * wind;
    const chord = this.flourish(1.1);
    this.jaw.to = chord
      ? 0.5 + 0.7 * chord
      : open
        ? 0.75
        : fleeing
          ? 0.9
          : 0.12 + 0.3 * wind + 0.45 * din * din + 0.6 * last * (1 - spent);
    this.brow.to = open || fleeing ? -1 : bow ? -1.2 : 0.35 + 0.65 * wind;
    this.lean.to = mode === 'aim' ? -0.24 * wind : fleeing ? 0.2 * pace : 0;
    this.stepSprings(dt);
    const stride = Math.sin(this.trail.walked * 2.1) * pace,
      beat = Math.abs(Math.sin(this.age * 2.9)),
      buzz = (0.02 * din * din + 0.03 * wind + (mode === 'wired' ? 0.02 : 0) + 0.03 * last) * Math.sin(this.age * 77),
      fat = clamp(this.squash.x - this.sunk * 0.15 + 0.03 * beat, -0.36, 0.42),
      { box, works, lid, eyes, brows, mouth, lips, heel, toe } = this.part;
    this.heat = damp(
      this.heat,
      spent ? 0.05 : 0.4 + din * 1.4 + wind * 1.2 + open * 1.3 + last * 4 + chord * 2.2,
      9,
      dt,
    );
    this.rig.material.emissiveIntensity = this.heat * (1 + 0.1 * Math.sin(this.age * 19)) * (hollow ? 0.35 : 1);
    this.root.position.y = this.up + arc * HIGH + 0.12 * Math.abs(stride);
    this.model.scale.set(1 - fat * 0.4, 1 + fat * 0.6, 1 - fat * 0.4);
    // A bow is a bow, whoever makes it.
    const courtesy = bow ? 0.5 * Math.sin(clamp(((f.modeT || 0) - 4) / 1.3) * Math.PI) : 0;
    this.model.rotation.set(
      this.lean.x + courtesy + this.bz * 0.15 - 0.45 * Math.cos(leap * Math.PI) * (leap > 0 ? 1 : 0),
      buzz,
      -this.bx * 0.15 + 0.1 * stride + open * 0.07 * Math.sin(this.age * 8),
    );
    box.set(0, 0, buzz + 0.03 * stride);
    lid.set(-1.75 * Math.max(0, this.lid.x), 0, 0);
    // Out of the box they stand up on their springs, and rock.
    const up = Math.max(0, this.works.x);
    works.set(0.1 * open * Math.sin(this.age * 9), 0, 0.09 * open * Math.sin(this.age * 6.3), 0, 1.02 * up - 0.3, 0);
    works.scale.setScalar(hollow ? 0.001 : 1);
    this.part.handle.set(-0.5 * Math.min(1, Math.abs(this.lid.v) * 0.05), 0, 0);
    const jaw = clamp(this.jaw.x, 0, 1.4),
      blink = Math.max(0, Math.cos(this.age * 1.2)) ** 90;
    mouth.scale.set(1 - 0.2 * fleeing + 0.05 * jaw, 0.55 + 0.75 * jaw, 1);
    lips.scale.set(1 - 0.2 * fleeing + 0.05 * jaw, 0.55 + 0.75 * jaw, 1 + 0.5 * jaw);
    const wide = 1 + 0.15 * wind + 0.2 * open + 0.15 * fleeing + 0.12 * din;
    eyes.scale.set(wide, wide * (spent ? 1 - 0.85 * spent : 1 - 0.9 * blink), wide);
    eyes.set(0, 0, open * 0.16 * Math.sin(this.age * 9), 0, 0.05 * open);
    brows.set(0, 0, 0, 0, -0.16 * clamp(this.brow.x, -1.2, 1) + 0.1 * open, 0);
    heel.set(0.6 * stride, 0, 0, 0, 0.32 * Math.max(0, stride), 0.36 * stride);
    toe.set(-0.6 * stride, 0, 0, 0, 0.32 * Math.max(0, -stride) + 0.1 * beat * (1 - pace), -0.36 * stride);
    this.lead(f, effects);
    this.howls(W, dt, effects);
    if (f.ring) effects.shocks.put(f.ringX, f.ringZ, f.ring, smooth((1 - f.ring / REACH) * 2.2), W.strings);
    if (open && dt > 0) this.dust(effects, 'steam', dt, 12, f.x, f.z, 2.8, 0.7, 0.5, 0.08);
    if (last > 0 && !spent) {
      AT.set(f.x, 2, f.z + 0.6);
      effects.gleam(AT, 1.5, 0.16 * last);
    }
    // Where it is going to come down, darker the nearer it is.
    if (f.mode === 'dive') effects.shade(f.toX, f.toZ, f.r * (0.5 + 0.9 * clamp(f.leap || 0)));
    this.shade(effects, f.x, f.z, f.r * (1.3 - 0.35 * arc - 0.6 * clamp(this.up / 16)));
  }
  /** Its own lead: out of its side, along the floor, and into you. */
  lead(f, effects) {
    if (!(f.reach > 0)) return;
    const c = Math.cos(f.face + 0.9),
      s = Math.sin(f.face + 0.9),
      wired = f.mode === 'wired' ? 1 : 0;
    cable(
      effects,
      f.x + c * 1.6,
      f.z + s * 1.6,
      f.leadX,
      f.leadZ,
      0.62,
      WIRE,
      LIVE,
      0.4 + 0.6 * wired,
      this.age,
      0.3 * (1 - 0.6 * wired),
    );
    const k = 0.32 + 0.05 * wired * Math.sin(this.age * 40);
    effects.lead.put(f.leadX, 0.8, f.leadZ, k, k, k, LEVEL, CHROME, 1, 0.2);
    AT.set(f.leadX, 1, f.leadZ);
    effects.gleam(AT, 0.4, 0.3 + 0.5 * wired);
  }
  /** What each string has to say so far, as lights running out along it from its middle: when they have reached the ends, it goes off. */
  howls(W, dt, effects) {
    for (let i = 0; i < W.strings.length; i++) {
      const s = W.strings[i],
        k = s.mode === 'set' && s.howl > 0.12 ? s.howl : 0;
      if (!k) continue;
      const mx = (s.a[0] + s.b[0]) / 2,
        mz = (s.a[1] + s.b[1]) / 2,
        n = Math.max(1, Math.ceil(s.L / 1.1)),
        near = k > 0.7 ? 0.65 + 0.35 * Math.sin(this.age * (18 + 24 * k)) : 1;
      for (let j = -n; j <= n; j++) {
        const t = j / n;
        if (Math.abs(t) > k) continue;
        AT.set(mx + (t * (s.b[0] - s.a[0])) / 2, 0.78, mz + (t * (s.b[1] - s.a[1])) / 2);
        effects.howl(AT, 0.12 + 0.22 * k, k * near);
      }
    }
  }
}
