/** The Tuner's one steel foot. It is planted or it is in the air; planted, it stays exactly where it bit while the body
    travels over it like a pole-vaulter, so it can never slide. */
import { smooth } from '../../../shared/math.js';

const LEAD = 0.27, // units ahead of the body it comes down at a full run; the rules sound a step every 1.1
  LAG = 0.27, // and how far behind it is left before it lifts
  SLACK = 0.12, // standing still, how far out of place is worth a shuffle
  AIR = 0.55, // units the body covers while the foot is up
  SETTLE = 6, // and at least this many hops a second, so it always comes down
  RISE = 0.25,
  RUN = 7; // units a second that count as flat out

export class Foot {
  constructor() {
    this.stand(0, 0);
  }
  stand(x, z) {
    this.x = this.fromX = x;
    this.z = this.fromZ = z;
    this.up = 0;
    this.air = -1; // how far through a hop, 0..1; below 0 when planted
    this.landed = false;
    this.side = 1; // hops lean left and right by turns
    this.still = 0;
  }
  /** (x, z) the body, moving (vx, vz); the foot wants to be (bx, bz) away from it: braced against a string, say. */
  step(x, z, vx, vz, bx, bz, dt) {
    this.landed = false;
    const v = Math.sqrt(vx * vx + vz * vz),
      k = (Math.min(1, v / RUN) * LEAD) / (v || 1),
      wantX = x + bx + vx * k,
      wantZ = z + bz + vz * k;
    if (this.air < 0) {
      const ox = this.x - x - bx,
        oz = this.z - z - bz,
        off = Math.sqrt(ox * ox + oz * oz),
        behind = v > 0.5 ? -(ox * vx + oz * vz) / v : 0;
      this.still = v < 0.5 ? this.still + dt : 0;
      if (behind > LAG * Math.min(1, 0.4 + v / RUN) || off > 0.45 || (this.still > 0.06 && off > SLACK)) this.lift();
    } else {
      this.air = Math.min(1, this.air + dt * Math.max(v / AIR, SETTLE));
      const u = smooth(this.air);
      this.x = this.fromX + (wantX - this.fromX) * u;
      this.z = this.fromZ + (wantZ - this.fromZ) * u;
      this.up = Math.sin(this.air * Math.PI) * RISE * (0.45 + 0.55 * Math.min(1, v / RUN));
      if (this.air >= 1) this.plant();
    }
  }
  lift() {
    this.air = 0;
    this.fromX = this.x;
    this.fromZ = this.z;
    this.side = -this.side;
  }
  plant() {
    this.air = -1;
    this.up = 0;
    this.landed = true;
    this.still = 0;
  }
  /** Off the ground altogether, trailing behind a dash. */
  fly(x, z, up) {
    this.x = this.fromX = x;
    this.z = this.fromZ = z;
    this.up = up;
    this.air = 0.6;
  }
}
