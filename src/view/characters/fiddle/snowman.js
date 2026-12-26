/** The Snowman. He slides from hop to hop on his behind, and without his head he is an embarrassed pair of arms. */
import { Color, Quaternion } from 'three';
import { clamp, smooth } from '../../../shared/math.js';
import { Character } from '../character.js';

const SNOW = new Color('#eef4fb'),
  WHITE = new Color(1, 1, 1), // it brings its own colours
  LEVEL = new Quaternion();

/* What it reads past x, z, face, r, id, enter:
     head  has he one   spare  how many more under it   grown 0..1  of a new one   wind 0..1   left  snowballs still to go
     mode  'walk', 'aim', 'spit', 'grope', 'roll', 'reel' */
export class Snowman extends Character {
  constructor(rig, dice) {
    super('snowman', rig, dice);
    this.squash = this.spring(200, 7);
    this.arm = this.spring(260, 12);
    this.head = this.spring(170, 8);
    this.reach = this.spring(90, 9);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.backwards = 0;
  }
  landed() {
    super.landed();
    this.squash.v -= 8;
  }
  on(e) {
    if (e.type === 'snowmanthrow') {
      this.arm.v += 26;
      this.squash.v += 3;
    } else if (e.type === 'snowmanhead') {
      this.squash.v -= 6;
      this.head.v += 10;
    } else if (e.type === 'snowmanwhole') {
      // Back to front, as anybody would who can't see what he is doing.
      this.backwards = 1.5;
      this.head.x = 0.7;
      this.squash.v -= 5;
    }
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    this.backwards = Math.max(0, this.backwards - dt);
    const { mode } = f,
      wind = smooth(f.wind || 0),
      lost = f.head ? 0 : 1,
      groping = mode === 'grope' ? 1 : 0,
      rolling = mode === 'roll' ? 1 : 0,
      silly = mode === 'reel' || f.stun > 0 ? 1 : 0;
    this.arm.to = mode === 'aim' || mode === 'spit' ? wind : 0;
    this.squash.to = -0.14 * (mode === 'aim' ? wind : 0) - 0.05 * lost;
    this.head.to = 0;
    this.reach.to = groping ? 1 : 0;
    this.stepSprings(dt);
    const { base, chest, scarf, tail, armL, armR, head } = this.part,
      hop = mode === 'walk' ? Math.max(0, Math.sin(f.modeT * 6.5)) * clamp(this.trail.pace * 0.5) : 0,
      waddle = groping * Math.sin(this.trail.walked * 2.4),
      fat = clamp(this.squash.x - this.sunk * 0.14, -0.35, 0.35),
      flail = this.arm.x,
      r = this.reach.x;
    this.root.scale.setScalar((this.size * f.r) / 1.05);
    this.root.position.y = this.up + 0.2 * hop;
    this.model.scale.set(1 - fat * 0.45, 1 + fat * 0.55, 1 - fat * 0.45);
    this.model.rotation.set(
      this.bz * 0.3 + 0.12 * groping - 0.16 * wind * (mode === 'aim' ? 1 : 0),
      0.5 * silly * Math.sin(this.age * 5),
      -this.bx * 0.3 + 0.09 * waddle + 0.12 * silly * Math.sin(this.age * 7),
    );
    base.set(0, 0, -0.05 * waddle);
    chest.set(0.05 * hop, 0, 0.05 * waddle, 0, 0.05 * hop);
    scarf.set(0, 0.1 * waddle, 0);
    tail.set(-0.25 * clamp(this.trail.pace * 0.2) - 0.5 * hop, 0, 0.12 * Math.sin(this.age * 2.2));
    // Out in front of him, patting at nothing.
    armL.set(
      -0.2 * r,
      -1.15 * r - 0.3 * rolling,
      0.25 + 0.2 * hop + r * 0.3 * Math.sin(this.age * 6.3) + silly * 0.5 * Math.sin(this.age * 15),
    );
    armR.set(
      -0.2 * r,
      1.15 * r + 0.3 * rolling + 0.9 * Math.max(0, -this.arm.v * 0.03),
      -0.25 - 0.2 * hop - 1.35 * flail + r * 0.3 * Math.sin(this.age * 5.1 + 2) + silly * 0.5 * Math.sin(this.age * 14),
    );
    const k = lost ? 0.001 : 1;
    head.scale.setScalar(k);
    head.set(
      -0.2 * wind,
      Math.PI * smooth(clamp(this.backwards * 2.2)),
      0.1 * silly * Math.sin(this.age * 9) + 0.04 * waddle,
      0,
      0.35 * Math.max(0, this.head.x) + 0.05 * hop,
    );
    this.rig.material.emissiveIntensity = 0.55;
    const c = Math.cos(f.face),
      s = Math.sin(f.face);
    if (wind > 0.15 && !(mode === 'spit' && !f.left)) {
      // Patted together over his head, and bigger with every pat.
      const g = 0.33 * wind;
      effects.lead.put(
        f.x + s * -1.0 * (f.r / 1.05),
        2.1 + 0.5 * flail,
        f.z + c * 1.0 * (f.r / 1.05),
        g,
        g,
        g,
        LEVEL,
        SNOW,
        0,
        0.95,
      );
    }
    if (rolling) {
      const g = 0.18 + 0.4 * (f.grown || 0);
      effects.lead.put(f.x + c * (f.r + g), g, f.z + s * (f.r + g), g, g, g, LEVEL, SNOW, 0, 0.95);
      effects.shade(f.x + c * (f.r + g), f.z + s * (f.r + g), g);
    }
    // One on top of another, as long as they last.
    for (let i = 0; i < (f.spare || 0); i++) {
      const g = (this.size * f.r) / 1.05;
      effects.oddments.head.put(
        f.x,
        this.root.position.y + (2.46 + (i + 1) * 0.86) * g * (1 + fat * 0.55),
        f.z,
        g,
        g,
        g,
        turned(-f.face, 0.12 * Math.sin(this.age * 3 + i * 2) + 0.3 * silly * Math.sin(this.age * 9 + i)),
        WHITE,
        0,
        0.9,
      );
    }
    if (dt > 0 && hop > 0.5) this.dust(effects, 'snow', dt, 14, f.x, f.z, 0.1, 0.8, 0.3, 0.1);
    this.shade(effects, f.x, f.z, f.r * (1.15 - 0.6 * clamp(this.up / 16)));
  }
}
const Q = new Quaternion(),
  UP = { x: 0, y: 1, z: 0 };
/** Facing, with a lean. `head` lies along +x, like everything that can be thrown. */
function turned(a, lean) {
  Q.setFromAxisAngle(UP, a);
  LEAN.setFromAxisAngle(ACROSS, lean);
  return Q.multiply(LEAN);
}
const LEAN = new Quaternion(),
  ACROSS = { x: 1, y: 0, z: 0 };
