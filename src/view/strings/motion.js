/** How one string is moving, beyond where the rules say it is: ringing, bending, dented, tired. */
import { TAU, clamp, smooth } from '../../shared/math.js';
import { MODES } from './wire-geometry.js';

const STEP = 1 / 240, // the bend's spring is stiff
  SPEED = 74, // how fast a kink runs along the wire
  FURTHEST = 0.24, // the wall is where the wire is: ringing never takes it far from straight
  STIFF = 0.0007, // real wire is a little stiff, so high overtones run ahead and a sharp kink breaks into ripples
  SNAP = 0.62; // how springy the release is: below one it overshoots

export class Motion {
  constructor(id, rand) {
    this.id = id;
    this.rand = rand;
    this.off = new Float32Array(MODES); // how far out each overtone is...
    this.go = new Float32Array(MODES); // ...and how fast it is moving, in the same measure
    this.sore = new Float32Array(3).fill(-1);
    this.phase = rand() * TAU;
    this.bow = this.bowV = this.left = 0; // how far something bends it to one side, at `at`
    this.at = 0.5;
    this.snapping = 0; // the spring it is let go with, while it is still running home
    this.deep = this.flat = 0; // how far out it was let go from, and how wide between your hands
    // as last laid, for whatever rides it (thrown.js): how gently it turns, and its blur's four numbers
    this.round = 0.5;
    this.sway = new Float32Array(4);
    this.kick = 0;
    this.dent = this.dentT = 0;
    this.dentAt = 0.5;
    this.flash = 0;
    this.armed = 0; // it is a side of a live trap
    this.bellies = 5;
    this.together = 0;
    this.wear = 0;
    this.sores = 0;
    this.alive = false; // the rules have drawn it at least once
    this.seen = false;
    this.last = new Float32Array(12); // its four corners in the last picture, for when it is cut
    this.length = 1;
  }

  /** Struck at `at` (0..1): a kink sets off both ways, comes back from both ends, and what lasts is a slow swing of the whole length. */
  strike(at, force) {
    at = clamp(at, 0.04, 0.96);
    let most = 0;
    for (let k = 0; k < MODES; k++) {
      const n = k + 1;
      this.go[k] += ((1.5 * force * Math.sin(n * Math.PI * at)) / n) * Math.exp(-n * n * 0.006);
      most += Math.abs(this.go[k]) + Math.abs(this.off[k]);
    }
    const keep = most > FURTHEST * 2.2 ? (FURTHEST * 2.2) / most : 1;
    if (keep < 1)
      for (let k = 0; k < MODES; k++) {
        this.go[k] *= keep;
        this.off[k] *= keep;
      }
    this.bellies = 4 + ((this.rand() * 3) | 0);
    this.together = 0;
  }
  /** Let go from `depth` out of line. It runs home about as fast as what it throws, goes past, and only then rings. */
  release(at, depth, speed, force, flat = 0) {
    this.deep = depth;
    this.flat = flat;
    this.at = clamp(at, 0.04, 0.96);
    this.bow = depth;
    this.bowV = 0;
    const home = clamp((Math.abs(depth) / speed) * 0.8, 0.04, 0.1);
    this.snapping = Math.PI / 2 / home;
    this.kick = -Math.sign(depth) * force;
  }
  /** Something small and hard has just hit it here. */
  hit(at, depth) {
    this.dentAt = at;
    this.dent = depth;
    this.dentT = 0;
  }
  tire(wear, at) {
    if (wear > this.wear) this.sore[this.sores++ % 3] = at;
    this.wear = wear;
  }

  /** Its corners as last laid, when it is drawn, running home, or was cut while drawn. Else null: it lies between its ends. */
  bent(s) {
    const c = this.last,
      apart = Math.abs(c[6] - c[3]) + Math.abs(c[8] - c[5]) > 0.01;
    return s.mode === 'hold' || this.snapping || (s.mode === 'gone' && apart) ? c : null;
  }

  step(dt, length, lean) {
    this.length = length;
    this.ring(dt);
    this.together = Math.min(1, this.together + dt / 0.9);
    this.flash *= Math.exp(-dt * 9);
    this.dentT += dt;
    for (this.left += dt; this.left >= STEP - 1e-9; this.left -= STEP) this.bend(lean);
  }
  /** Each overtone turns exactly as far as its pitch says, however long the picture took. */
  ring(dt) {
    const base = (Math.PI * SPEED) / Math.max(2, this.length);
    for (let k = 0; k < MODES; k++) {
      const n = k + 1,
        a = this.off[k],
        b = this.go[k];
      if (a * a + b * b < 1e-9) continue;
      const turn = base * n * Math.sqrt(1 + STIFF * n * n) * dt,
        fade = Math.exp(-dt * (2.4 + 0.11 * n * n)),
        c = Math.cos(turn) * fade,
        s = Math.sin(turn) * fade;
      this.off[k] = a * c + b * s;
      this.go[k] = b * c - a * s;
    }
  }
  bend(lean) {
    const w = this.snapping,
      was = this.bow,
      k = w ? w * w : lean ? 500 : 2600,
      c = w ? 2 * w * SNAP : lean ? 30 : 86;
    this.bowV += ((lean - this.bow) * k - this.bowV * c) * STEP;
    this.bow += this.bowV * STEP;
    if (!w) return;
    if (this.kick && was * this.bow <= 0) {
      this.strike(this.at, this.kick);
      this.kick = 0;
    }
    if (!this.kick && Math.abs(this.bow) + Math.abs(this.bowV) * 0.02 < 0.03) this.snapping = 0;
  }
  /** How deep the dimple is now: all the way at the touch, then back past flat. */
  dimple() {
    return this.dentT > 0.25 ? 0 : this.dent * Math.exp(-this.dentT * 20) * Math.cos(this.dentT * 48);
  }
  /** 0 fresh, 1 about to go. Two blows in, it can't keep still. */
  tremble() {
    return smooth((this.wear - 0.3) / 0.38);
  }
}
