/** The Valve. A nervous little person whose temper you can see coming from across the room: it is the light it gives off. */
import { Vector3 } from 'three';
import { clamp, damp, smooth } from '../../../shared/math.js';
import { Character } from '../character.js';

const GLOW = 3.4; // how bright white hot is
const AT = new Vector3();

/* What it reads past x, z, face, r, id, enter:
     heat  0..1  how hot
     wind  0..1  about to go
     mode        'walk', 'aim', 'rush', 'soot' (after), 'reel' */
export class Valve extends Character {
  constructor(rig, dice) {
    super('valve', rig, dice);
    this.lean = this.spring(170, 13);
    this.squash = this.spring(260, 9);
    this.brow = this.spring(140, 12);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.heat = this.grime = 0;
  }
  on(e) {
    if (e.type === 'valverush') {
      this.squash.v += 9;
      this.lean.v += 5;
    }
  }
  landed() {
    super.landed();
    this.squash.v -= 6;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const { mode } = f,
      silly = mode === 'reel' || mode === 'soot' || f.stun > 0 ? 1 : 0,
      soot = mode === 'soot' ? 1 : 0,
      wind = smooth(f.wind || 0),
      rush = mode === 'rush' ? 1 : 0;
    this.heat = damp(this.heat, rush ? 1.15 : f.heat || 0, soot ? 9 : 5, dt);
    const { heat } = this,
      nerves = clamp((heat - 0.55) / 0.45),
      pace = clamp(this.trail.pace * 0.35);
    this.lean.to = rush ? 0.62 : -0.24 * wind;
    this.squash.to = rush ? 0.2 : -0.24 * wind;
    this.brow.to = silly ? -0.6 : rush || wind ? 1 : 1.25 * nerves - 0.25;
    this.stepSprings(dt);
    // It flickers like anything that is about to go.
    const flicker = 1 + nerves * 0.12 * Math.sin(this.age * 31) + 0.05 * Math.sin(this.age * 7.3),
      lit = heat * heat * flicker;
    this.rig.material.emissiveIntensity = lit * GLOW + 0.1 * (1 - this.grime);
    // Black all over, until it has got its breath back.
    this.grime = damp(this.grime, soot, soot ? 14 : 1.2, dt);
    this.rig.material.color.setScalar(1 - 0.86 * this.grime);
    const shake = (wind * 0.07 + nerves * 0.018) * Math.sin(this.age * 58),
      run = this.trail.walked * 6,
      step = Math.sin(run) * pace,
      fat = clamp(this.squash.x - this.sunk * 0.12, -0.4, 0.4),
      { base, bulb, heel, toe, eyes, brows, mouth } = this.part;
    this.root.position.y = this.up + 0.06 * Math.abs(step);
    this.model.position.x = shake;
    this.model.scale.set(1 - fat * 0.45, 1 + fat * 0.6, 1 - fat * 0.45);
    this.model.rotation.set(
      this.lean.x + this.bz * 0.4 + 0.05 * silly * Math.sin(this.age * 9),
      silly ? 0.3 * Math.sin(this.age * 5) : 0,
      -this.bx * 0.4 + 0.1 * step + 0.12 * silly * Math.cos(this.age * 7),
    );
    base.set(0, 0, -0.05 * step);
    bulb.set(0, 0, 0.04 * step + 0.03 * Math.sin(this.age * 2.1));
    heel.set(0.3 * step, 0, 0, 0, 0.12 * Math.max(0, step), 0.1 * step);
    toe.set(-0.3 * step, 0, 0, 0, 0.12 * Math.max(0, -step), -0.1 * step);
    const blink = Math.max(0, Math.cos(this.age * 1.7 + f.id)) ** 90,
      wide = 1 + 0.22 * wind + 0.12 * nerves;
    eyes.scale.set(wide, wide * (silly ? 0.55 : 1 - 0.85 * blink), wide);
    eyes.set(-0.12 * wind, 0, silly * 0.2 * Math.sin(this.age * 9), 0, 0.05 * wind);
    brows.set(0, 0, 0, 0, -0.1 * clamp(this.brow.x, -1, 1) + 0.06 * silly, 0.05);
    brows.scale.set(1, 1 + 0.4 * clamp(this.brow.x), 1);
    mouth.scale.set(1 + 0.5 * wind, silly ? 1.9 : 1 + 1.8 * wind + rush, 1);
    if (lit > 0.12) {
      AT.set(f.x + Math.cos(f.face) * this.lean.x, 1.35 + this.up, f.z + Math.sin(f.face) * this.lean.x);
      effects.gleam(AT, 0.34 + 0.3 * lit, Math.min(0.8, 0.5 * lit));
    }
    if (rush && dt > 0) {
      this.dust(
        effects,
        'fizz',
        dt,
        70,
        f.x - Math.cos(f.face) * 0.9,
        f.z - Math.sin(f.face) * 0.9,
        0.7,
        0.7,
        0.45,
        0.16,
      );
      effects.sparks(f.x - Math.cos(f.face) * 0.9, f.z - Math.sin(f.face) * 0.9, 1, 5);
    } else if (soot) this.dust(effects, 'soot', dt, 9 * clamp(2.4 - (f.modeT || 0)), f.x, f.z, 2.1, 0.35, 0.4, 0.05);
    this.shade(effects, f.x, f.z, f.r * (1.15 - 0.6 * clamp(this.up / 16)));
  }
}
