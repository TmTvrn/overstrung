/** Things that move by themselves toward where they are wanted. Both are solved exactly, so one step of 1/30 s lands where eight of
    1/240 s do. The goal is a field and not an argument: a number passed to a busy method leaves a boxed copy on the heap. */

const NEAR = 1e-4;

/** A weight on a spring: the follow-through under almost everything that moves.
    `stiffness` is the pull per unit, `drag` the braking per unit of speed; drag below 2*sqrt(stiffness) overshoots. */
export class Spring {
  constructor(stiffness, drag, x = 0) {
    this.tune(stiffness, drag);
    this.rest(x);
  }
  tune(stiffness, drag) {
    if (stiffness === this.stiffness && drag === this.drag) return;
    this.stiffness = stiffness;
    this.drag = drag;
    this.half = drag / 2;
    const inside = stiffness - this.half * this.half;
    this.loose = inside > 1e-6;
    this.w = Math.sqrt(Math.max(Math.abs(inside), 1e-6));
  }
  /** Put it somewhere, at rest and content to be there. */
  rest(x = 0) {
    this.x = this.to = x;
    this.v = 0;
  }
  step(dt) {
    if (dt <= 0) return;
    const { w, half, stiffness, to } = this,
      off = this.x - to,
      e = Math.exp(-half * dt),
      c = this.loose ? Math.cos(w * dt) : Math.cosh(w * dt),
      s = (this.loose ? Math.sin(w * dt) : Math.sinh(w * dt)) / w;
    this.x = to + e * (off * c + (this.v + half * off) * s);
    this.v = e * (this.v * c - (stiffness * off + half * this.v) * s);
  }
  /** Near enough to where it is wanted that nobody could see it move. */
  get settled() {
    return Math.abs(this.x - this.to) < NEAR && Math.abs(this.v) < NEAR * 10;
  }
}

/** Eases to a stop without overshooting, and stays smooth when the goal jumps. */
export class Glide {
  /** `time`: seconds to cover most of the way. */
  constructor(time, x = 0) {
    this.time = time;
    this.set(x);
  }
  set(x) {
    this.x = x;
    this.v = 0;
  }
  step(to, dt) {
    const w = 2 / this.time,
      d = this.x - to,
      pull = (this.v + w * d) * dt,
      fade = Math.exp(-w * dt);
    this.v = (this.v - w * pull) * fade;
    return (this.x = to + (d + pull) * fade);
  }
}
