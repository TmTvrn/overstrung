import { clamp, TAU } from '../../shared/math.js';
import { seededRandom } from '../../shared/random.js';

// A fixed roughness field, sampled in space. Reverse a slide and the same
// tight and worn patches pass the hook in the opposite order.
const rand = seededRandom(5721);
const grain = Float64Array.from({ length: 8192 }, () => rand(-1, 1));
function texture(x) {
  const n = Math.floor(x);
  const t = x - n;
  const a = grain[n & 8191];
  return a + (grain[(n + 1) & 8191] - a) * t * t * (3 - 2 * t);
}

/** The hook drags an elastic contact patch across the wire. Slip distances
 * vary with local grip. Filter the resulting traction before driving modes. */
export class Contact {
  constructor(sr) {
    this.dt = 1 / sr;
    this.follow = 1 - Math.exp(-68 / sr);
    this.fade = 1 - Math.exp(-245 / sr);
    this.skin = 1 - Math.exp((-TAU * 2350) / sr);
    this.body = 1 - Math.exp((-TAU * 480) / sr);
    this.dc = 1 - Math.exp((-TAU * 85) / sr);
    // A small sprung metal shoe rides the winding. Short memory avoids a bell-like attack.
    const r = Math.exp(-1150 / sr);
    this.shoeA = 2 * r * Math.cos((TAU * 1870) / sr);
    this.shoeB = -r * r;
    this.shoeGain = (1 - r) * Math.sin((TAU * 1870) / sr);
    this.scale = Math.sqrt(sr / 48000);
    this.reset(0, 60);
  }

  reset(seed, note) {
    this.seed = seed | 0;
    this.origin = seed & 8191;
    this.turns = note < 45 ? 1580 + 20 * (45 - note) : 0;
    this.held = false;
    this.u = this.draw = this.toU = this.toDraw = this.speed = this.slide = this.pull = 0;
    this.grip = 1;
    this.strain = this.phase = this.grain = this.rub = this.mean = 0;
    this.wood = this.surface = this.level = this.shoe = this.prev = this.rough = 0;
  }

  move(u, draw) {
    this.toU = clamp(u);
    this.toDraw = clamp(draw);
    if (!this.held) {
      this.held = true;
      this.slide = this.pull = 0;
      this.u = this.toU;
      this.draw = this.toDraw;
    }
  }

  release() {
    this.held = false;
  }

  step(velocity = 0) {
    this.level += this.fade * (+this.held - this.level);
    if (!this.held && this.level < 1e-5) {
      this.level = this.wood = this.surface = this.speed = 0;
      return 0;
    }

    // A second compliant stage keeps the 60 Hz input staircase off the winding.
    this.slide += this.follow * ((this.toU - this.u) * this.follow - this.slide);
    this.pull += this.follow * ((this.toDraw - this.draw) * this.follow - this.pull);
    const du = this.slide;
    const dd = this.pull;
    this.u += du;
    this.draw += dd;
    const speed = Math.min(3, (Math.abs(du) + 0.7 * Math.abs(dd)) / this.dt);
    this.speed += this.follow * (speed - this.speed);
    const load = this.draw * this.draw;
    const pressure = (0.38 + 0.62 * this.draw) * this.level;
    const motion = this.speed / (0.32 + this.speed);
    // Slow creep under sustained strain keeps the bridge settling.
    const track = this.u + 0.055 * load;
    const wear = texture(this.origin + 370 * track);
    const drive = pressure * (motion * (1 + 0.36 * wear) + 0.085 * load);
    // Slip responds to the local speed of the wire under the moving hook.
    const travel = Math.max(0, speed - motion * clamp(velocity * 2.1, -0.16, 0.16));
    this.strain += this.dt * (1360 * travel + 37 * load);
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) | 0;
    const noise = this.seed / 2147483648;
    let slip = 0;
    if (this.strain >= this.grip) {
      slip = this.strain * (1 + noise * 0.28);
      this.strain *= 0.12;
      this.grip = (1 + 0.54 * noise) * (1 + 0.22 * load);
    }

    // Axial travel crosses copper turns. Patch compliance rounds the ridges.
    this.grain += this.skin * (noise * this.scale - this.grain);
    let ridge = 0;
    if (this.turns) {
      // Some of the wrap also rolls over the curved hook during a straight pull.
      const roll = du + 0.11 * dd * this.draw;
      this.phase += clamp(roll * this.turns, -0.18, 0.18) * (1 + 0.35 * this.grain);
      this.phase -= Math.floor(this.phase);
      ridge = Math.sin(TAU * this.phase) * Math.min(1, (Math.abs(roll) / this.dt) * 12);
    }
    this.rub += this.body * (this.strain + this.grain - this.rub);
    this.mean += this.dc * (this.rub - this.mean);
    const traction = this.rub - this.mean;
    // Slip distance and surface asperities feed the shoe. The continuous part
    // follows hook pressure. There is no separate click generator.
    this.rough += this.body * (this.grain - this.rough);
    const high = this.grain - this.rough;
    const distance = Math.abs(du + dd * 0.11 * this.draw);
    // At very high speeds the fine spatial detail would fold back into the audio band.
    const detail =
      texture(this.origin + 31200 * track) *
      Math.min(1, (distance / this.dt) * 85) *
      clamp((0.6 - 31200 * distance) / 0.3);
    const scrape = this.grain + 0.5 * detail;
    const ring =
      this.shoeA * this.shoe +
      this.shoeB * this.prev +
      this.shoeGain * (slip * this.dt * 48000 + 0.46 * high + 0.45 * detail);
    this.prev = this.shoe;
    this.shoe = ring;
    this.surface = drive * (0.055 * scrape + 0.016 * high + 0.95 * ring + 0.051 * ridge);
    this.wood = drive * (0.049 + 0.028 * load) * traction;
    return this.dt * 48000 * (0.075 * this.wood + 0.011 * this.surface);
  }
}
