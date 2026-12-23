/** A weight on a spring, solved exactly: one step of 1/30 s lands where eight of 1/240 s do, and costs the same as one.
    `stiff` is the pull per unit, `drag` the braking per unit of speed; drag below 2*sqrt(stiff) overshoots. */
export class Sway {
  constructor(stiff, drag) {
    this.tune(stiff, drag);
    this.x = 0;
    this.v = 0;
    this.to = 0; // where it is being pulled
  }
  tune(stiff, drag) {
    if (stiff === this.stiff && drag === this.drag) return;
    this.stiff = stiff;
    this.drag = drag;
    this.half = drag / 2;
    const inside = stiff - this.half * this.half;
    this.loose = inside > 1e-6;
    this.w = Math.sqrt(Math.max(Math.abs(inside), 1e-6));
  }
  rest(x = 0) {
    this.x = this.to = x;
    this.v = 0;
  }
  step(dt) {
    if (dt <= 0) return;
    const { w, half, stiff, to } = this,
      off = this.x - to,
      e = Math.exp(-half * dt),
      c = this.loose ? Math.cos(w * dt) : Math.cosh(w * dt),
      s = (this.loose ? Math.sin(w * dt) : Math.sinh(w * dt)) / w;
    this.x = to + e * (off * c + (this.v + half * off) * s);
    this.v = e * (this.v * c - (stiff * off + half * this.v) * s);
  }
}
