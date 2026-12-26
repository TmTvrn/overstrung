/** Snake Eyes. Two of them, and never quite in agreement about where they are going. The cord between them is drawn by the elder. */
import { TAU, clamp, damp, smooth } from '../../../shared/math.js';
import { col } from '../../colours.js';
import { Character } from '../character.js';
import { curlyCord } from '../../effects/coils.js';
import { dyed } from './dice-model.js';

const CORD = col('#ffe2a0');
const ROLL = 0.72; // seconds, as the rules have it
const HIGH = 3;
/** How the cube lies to have a number on top: about x, then about z. */
const UP = {
  1: [0, 0],
  6: [Math.PI, 0],
  2: [-Math.PI / 2, 0],
  5: [Math.PI / 2, 0],
  3: [0, Math.PI / 2],
  4: [0, -Math.PI / 2],
};

/* What it reads past x, z, face, r, id, enter:
     pips  1..6  what is up       wind  0..1  rattling, or about to pay
     leap  0..1  over the wire    mate  the other one's id
     mode        'walk', 'aim', 'roll', 'show', 'snag', 'haul', 'reel' */
export class Dice extends Character {
  constructor(rig, dice) {
    super('dice', rig, dice);
    this.red = this.rig.material.map;
    this.squash = this.spring(230, 9);
    this.peep = this.spring(200, 14);
    this.sag = this.spring(120, 5);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.rx = this.rz = 0;
    this.taut = 0;
  }
  landed() {
    super.landed();
    this.squash.v -= 7;
  }
  on(e) {
    if (e.type === 'diceshow') this.squash.v -= 8;
    else if (e.type === 'hello') this.squash.v += 9;
    else if (e.type === 'diceflip') this.squash.v += 13;
    else if (e.type === 'spit') this.squash.v += 7;
  }
  struck(dir, dmg) {
    super.struck(dir, dmg);
    this.squash.v -= 5;
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const { mode } = f,
      wind = smooth(f.wind || 0),
      silly = mode === 'snag' || mode === 'reel' || f.stun > 0 ? 1 : 0,
      rolling = mode === 'roll',
      leap = clamp(f.leap || 0),
      arc = Math.sin(leap * Math.PI),
      elder = !f.mate || f.id < f.mate;
    this.rig.material.map = elder ? this.red : dyed;
    this.peep.to = rolling || arc ? 0 : 1;
    this.squash.to = mode === 'aim' ? -0.16 * wind : mode === 'show' ? 0.14 * wind : 0;
    this.stepSprings(dt);
    const [tx, tz] = UP[f.pips] || UP[1];
    if (rolling) {
      const k = 1 - smooth(clamp((f.modeT || 0) / ROLL));
      this.rx = tx - k * TAU * 1.5;
      this.rz = tz * (1 - k);
    } else {
      this.rx = damp(this.rx, tx, 14, dt);
      this.rz = damp(this.rz, tz, 14, dt);
    }
    const hop =
        mode === 'walk' ? Math.max(0, Math.sin(((f.modeT || 0) / 0.5) * Math.PI)) * clamp(this.trail.pace * 0.3) : 0,
      tumble = rolling ? Math.abs(Math.sin(((f.modeT || 0) / ROLL) * Math.PI * 2)) * (1 - (f.modeT || 0) / ROLL) : 0,
      rattle = mode === 'aim' ? wind : this.flourish(1.1),
      fat = clamp(this.squash.x - this.sunk * 0.15, -0.35, 0.35),
      { cube, eyes, mouth } = this.part;
    this.root.position.y =
      this.up + 0.4 * hop + 1.1 * tumble + arc * HIGH + 0.1 * rattle * Math.abs(Math.sin(this.age * 26));
    this.model.scale.set(1 - fat * 0.5, 1 + fat * 0.7, 1 - fat * 0.5);
    this.model.rotation.set(
      this.bz * 0.35 + arc * 0.9,
      rattle * 0.16 * Math.sin(this.age * 41) + silly * 0.16 * Math.sin(this.age * 6),
      -this.bx * 0.35 + rattle * 0.12 * Math.sin(this.age * 53) + silly * 0.12 * Math.sin(this.age * 8) + 0.09 * hop,
    );
    cube.set(this.rx, 0, 0);
    if (this.rz) cube.set(this.rx, 0, this.rz);
    // On the boil the eyes narrow; on the floor they go round.
    const out = clamp(this.peep.x, 0, 1.2),
      blink = Math.max(0, Math.cos(this.age * 1.5 + f.id * 2)) ** 80;
    eyes.scale.set(out + 0.001, out * (silly ? 1.15 : 1 - 0.35 * rattle - 0.6 * blink) + 0.001, out + 0.001);
    eyes.set(silly * 0.3 * Math.sin(this.age * 9), 0, silly * 0.3 * Math.cos(this.age * 9), 0, 0.1 * rattle);
    mouth.scale.set(out * (1 - 0.3 * silly) + 0.001, out * (silly ? 2 : 1 + 1.4 * wind) + 0.001, out + 0.001);
    if (rolling && dt > 0) this.dust(effects, 'roll', dt, 34, f.x, f.z, 0.1, 1.3, 0.5, 0.07);
    this.shade(effects, f.x, f.z, f.r * (1.2 - 0.35 * arc - 0.6 * clamp(this.up / 16)));
    if (elder && f.mate) this.tie(f, W, effects);
  }
  /** From the top of one to the top of the other: slack on the boards, or bar-tight. */
  tie(f, W, effects) {
    for (let i = 0; i < W.enemies.length; i++) {
      const o = W.enemies[i];
      if (o.id !== f.mate || o.enter > 0 || f.enter > 0) continue;
      curlyCord(
        effects,
        f.x,
        1.7 + this.root.position.y,
        f.z,
        o.x,
        1.7,
        o.z,
        6.2,
        f.mode === 'snag' ? 0.9 : 0,
        CORD,
        0.72,
        0.15,
      );
      return;
    }
  }
}
