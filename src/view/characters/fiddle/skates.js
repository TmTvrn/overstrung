/** The Skates. They lean into everything, look where they are going, and finish with a flourish; and there is nothing at all for them to hold on to
    when a blade catches. */
import { Vector3 } from 'three';
import { clamp, damp, smooth } from '../../../shared/math.js';
import { WHITE, col } from '../../colours.js';
import { Character } from '../character.js';
import { CHALK } from '../../effects/sprites.js';
import { curlyCord } from '../../effects/coils.js';
import { figureAt } from '../../../sim/enemies/fiddle/skates.js';

const LACE = col('#d2303f'),
  LEAP = 3.6,
  STEPS = 26, // strokes to a ring
  AT = new Vector3(),
  A = { x: 0.5, z: 0.5, a: 0.5 },
  B = { x: 0.5, z: 0.5, a: 0.5 };

/* What it reads past x, z, face, r, id, enter:
     single  0 both, -1 left, 1 right    figX, figZ, figA, figR, turn, figS   the figure, and how much of it is cut
     shown 0..1  how much of it is scratched    blunt    wind 0..1    leap 0..1
     mode 'glide', 'aim', 'cut', 'spill', 'vault' */
export class Skates extends Character {
  constructor(rig, dice) {
    super('skates', rig, dice);
    this.lean = this.spring(120, 10);
    this.over = this.spring(95, 6);
    this.squash = this.spring(230, 9);
    this.tall = this.spring(140, 9);
  }
  begin(x, z, face) {
    super.begin(x, z, face);
    this.was = face;
    this.rate = 0;
    this.old = 0; // 0..1, what is left of the last figure
    this.last = { figX: 0, figZ: 0, figA: 0, figR: 2, turn: 1 };
  }
  landed() {
    super.landed();
    this.squash.v -= 7;
  }
  on(e) {
    if (e.type === 'skatesover') this.squash.v += 8;
    else if (e.type === 'skatesblunt') this.squash.v -= 5;
    else if (e.type === 'skatesgo') this.tall.v += 6;
    else if (e.type === 'hello') {
      this.tall.v += 13;
      this.squash.v += 6;
    }
  }
  pose(f, W, dt, effects) {
    this.follow(f, dt);
    const { mode } = f,
      wind = smooth(f.wind || 0),
      down = mode === 'spill' ? 1 : 0,
      cut = mode === 'cut' ? 1 : 0,
      leap = clamp(f.leap || 0),
      arc = Math.sin(leap * Math.PI),
      hello = this.flourish(1.5),
      late = f.lie - f.modeT < 0.6 && down ? 1 : 0;
    let turned = f.face - this.was;
    turned -= Math.round(turned / (Math.PI * 2)) * Math.PI * 2;
    this.was = f.face;
    if (dt > 0) this.rate = damp(this.rate, clamp(turned / dt, -9, 9), 9, dt);
    this.lean.to = down ? 0 : this.rate * (0.03 + 0.075 * cut);
    this.over.to = down && !late ? 1 : 0;
    this.squash.to = -0.16 * wind;
    this.tall.to = 0.14 * wind;
    this.stepSprings(dt);
    const run = clamp(this.trail.pace * 0.3),
      push = Math.sin(this.trail.walked * 0.95) * run * (1 - cut * 0.6) * (1 - down),
      fat = clamp(this.squash.x - this.sunk * 0.12, -0.3, 0.3),
      over = clamp(this.over.x, 0, 1.2),
      kick = down * Math.sin(this.age * 13);
    this.root.position.y = this.up + LEAP * arc;
    this.model.scale.set(1 - fat * 0.3, 1 + fat * 0.45, 1 - fat * 0.3);
    this.model.rotation.set(
      this.bz * 0.3 + 0.1 * cut,
      hello * Math.PI * 2 * smooth(clamp(this.hail / 1.5)),
      -this.lean.x - this.bx * 0.3,
    );
    for (const side of [1, -1]) {
      const n = side > 0 ? 'L' : 'R',
        p = this.part,
        boot = p['boot' + n],
        gone = f.single && f.single !== side,
        mine = push * side;
      boot.scale.setScalar(gone ? 0.001 : 1);
      if (gone) continue;
      const mid = f.single ? -side * 0.52 : 0; // by itself it stands where it is
      // One pushes off behind while the other one glides.
      boot.set(
        -0.28 * Math.max(0, mine) -
          0.5 * hello * (side > 0 ? 1 : 0) -
          0.35 * this.tall.x -
          over * (1.45 + 0.35 * kick * side) +
          (leap ? -0.5 + 0.3 * side : 0),
        side * (0.42 * Math.max(0, mine) + 0.12 * run + 0.35 * over),
        side * (-0.14 * Math.max(0, mine) + 0.45 * over),
        mid + side * (0.3 * Math.max(0, mine) + 0.12 * over),
        0.12 * Math.max(0, mine) + 0.35 * over + 0.3 * hello * (side > 0 ? 1 : 0),
        -0.42 * mine - 0.25 * over,
      );
      const eyes = p['eyes' + n],
        blink = Math.max(0, Math.cos(this.age * 1.4 + f.id + side)) ** 90;
      eyes.scale.set(1 + 0.12 * wind, (1 - 0.88 * blink) * (down ? 0.72 : 1) * (1 + 0.12 * wind), 1);
      eyes.set(0, 0, down * 0.3 * Math.sin(this.age * 11 + side));
      p['brows' + n].set(0, 0, 0, 0, cut || wind ? -0.09 : down ? 0.12 : 0.02, 0.02);
      p['mouth' + n].scale.set(1 + 0.3 * wind, 1 + 1.7 * down + hello, 1);
    }
    this.rig.material.emissiveIntensity = 0.5 + cut * 2 + wind;
    this.scratch(f, effects, dt);
    if (cut && dt > 0) {
      const q = figureAt(f, f.figS, A);
      effects.sparks(q.x, q.z, 1, 4, -Math.cos(q.a), -Math.sin(q.a), 0.15);
      this.dust(effects, 'ice', dt, 40, f.x, f.z, 0.1, 1.2, 0.3, 0.12);
      AT.set(f.x, 0.25, f.z);
      effects.gleam(AT, 0.3, 0.35);
    }
    if (f.mode === 'spill') this.laces(f, effects);
    this.shade(effects, f.x, f.z, f.r * (1.2 - 0.35 * arc - 0.6 * clamp(this.up / 16)));
  }
  /** The figure: faint to begin with, and then cut. What is cut stays a while. */
  scratch(f, effects, dt) {
    const showing = f.mode === 'aim' || f.mode === 'cut' ? 1 : 0;
    if (showing) {
      const { last } = this;
      last.figX = f.figX;
      last.figZ = f.figZ;
      last.figA = f.figA;
      last.figR = f.figR;
      last.turn = f.turn;
      this.done = f.mode === 'cut' ? f.figS : 0;
      this.old = 1;
    } else if (this.old > 0) this.old = Math.max(0, this.old - dt * 0.4);
    if (!(this.old > 0)) return;
    for (let i = 0; i < STEPS * 2; i++) {
      const s = i / STEPS,
        cut = s < this.done;
      if (showing && s > f.shown * 2) break;
      if (!showing && !cut) break;
      figureAt(this.last, s, A);
      figureAt(this.last, s + 1 / STEPS - 1e-4, B);
      const dx = B.x - A.x,
        dz = B.z - A.z,
        long = Math.sqrt(dx * dx + dz * dz) || 1;
      effects.floor.put(
        CHALK,
        A.x,
        0.025,
        A.z,
        dx / long,
        0,
        dz / long,
        WHITE,
        1,
        long * 1.3,
        (cut ? 2.6 : 0.85) * this.old,
        2,
      );
    }
  }
  /** On the floor, every which way. */
  laces(f, effects) {
    const c = Math.cos(f.face),
      s = Math.sin(f.face),
      k = smooth(clamp(f.modeT * 3)) * 1.3;
    for (const side of f.single ? [f.single] : [-1, 1])
      curlyCord(
        effects,
        f.x,
        0.5,
        f.z,
        f.x + (c * 0.7 - s * side) * k,
        0.14,
        f.z + (s * 0.7 + c * side) * k,
        2.2,
        0,
        LACE,
        0.5,
        0.13,
      );
  }
}
