/** The full wire keeps its motion during a touch. Two smaller banks carry friction on either side
 * of the hand, then decay into the release. A cut reuses them for the two recoiling ends. */
import { TAU, clamp, smooth } from '../../shared/math.js';
import { seededRandom } from '../../shared/random.js';
import { hz } from '../pitch.js';
import { stiffness } from '../synthesis/string-sounds.js';
import { Contact } from './contact.js';
import { Axial } from './axial.js';
import { Modes } from './modes.js';

// Shared seeded surface roughness. Starting or recycling a wire only moves its cursor.
const dice = seededRandom(4242);
const texture = Float64Array.from({ length: 16384 }, () => dice());

export const GRAND = {
  stiffness,
  prestrain: 0.004,
  stretch: 0.00165,
  bridge: 1,
  pickup: 0.155,
  friction: 1.14,
  body: 0.38,
  longitudinal: 1,
};
// The game's. II above stays as it was, for comparison.
export const REFINED = {
  ...GRAND,
  refined: true,
  level: 0.52,
  body: 0.55,
  friction: 0.8,
  strike: 1.8,
  flick: 0.12,
  hand: 20,
};
/** What counts as moving fast, in one tick: along the wire, as a share of it, and in how far it is drawn. */
const SLIDE = 0.006;
const PULL = 0.03;
const RECENT = 0.4; // how much of the last tick's motion is still in the hand
/** A wire that has been hit once too often has a strand standing out of it, and in a wide swing that strikes the wire itself: a rattle, once
 * a swing, that stops when the swing is too small to reach. The picture shows the same strand from the same moment (view/strings/motion.js). */
const FRAY = { from: 0.3, over: 0.38, gap: 0.022, loud: 3.6, hz: 3150, dies: 1300, loss: 0.4 };
/** How fast a wire that has come down loses its ring, per second: of itself, and under a hand. */
const LOOSE = 4;
const HUSHED = 26;
const position = u => clamp(Number.isFinite(u) ? u : 0.5, 0.025, 0.975);
const strength = value => (Number.isFinite(value) ? clamp(value) : 0);

export class Wire {
  constructor(sr, low, piano) {
    this.sr = sr;
    this.piano = piano;
    this.main = new Modes(sr, low ? 22 : 54, low ? 2 : 3, piano.refined);
    this.left = new Modes(sr, low ? 6 : 14, 1, piano.refined);
    this.right = new Modes(sr, low ? 6 : 14, 1, piano.refined);
    this.id = 0;
    this.active = false;
    this.flux = 0;
    this.wide = 0;
    this.ratio = 1;
    this.pan = 0;
    this.crisp = Math.exp(-1 / (0.004 * sr));
    this.noiseDecay = this.crisp;
    this.hand = new Contact(sr);
    this.axial = new Axial(sr, low);
    this.edgeDecay = Math.exp(-1 / (0.0014 * sr));
    const r = Math.exp(-FRAY.dies / sr);
    this.strandA = 2 * r * Math.cos((TAU * FRAY.hz) / sr);
    this.strandB = -r * r;
  }

  start(id, note, seed, pan) {
    this.id = id;
    this.note = note;
    this.f = hz(note);
    const { tone } = this.piano;
    this.B = this.piano.stiffness(note) * (tone ? tone.bend : 1);
    this.main.tune(note, this.f, this.B, false, tone);
    this.cursor = seed & (texture.length - 1);
    this.pan = clamp(pan || 0, -0.68, 0.68);
    this.active = true;
    this.changed = false;
    this.held = this.broken = this.retired = this.parts = false;
    this.damp = LOOSE;
    this.age = this.draw = this.stress = this.wood = this.along = 0;
    this.axial.tune(this.f, this.B, this.piano.prestrain, note < 45);
    this.hand.reset(seed, note);
    this.noise = this.lp = this.last = this.flux = this.offset = 0;
    this.u = 0.5;
    this.ratio = 1;
    this.rebound = 0;
    this.slide = this.pull = 0;
    this.noiseDecay = this.crisp;
    this.fray = this.strand = this.strandWas = this.reach = 0;
    this.gap = FRAY.gap;
    if (tone) this.fray = tone.buzz;
  }
  /** wear: 0 fresh, 1 gone. */
  tire(wear) {
    this.fray = Math.max(this.piano.tone?.buzz || 0, smooth((wear - FRAY.from) / FRAY.over));
  }

  random(lo = 0, hi = 1) {
    this.cursor = (this.cursor + 1) & (texture.length - 1);
    return lo + (hi - lo) * texture[this.cursor];
  }

  // Preserve output across instantaneous changes in velocity or boundary conditions.
  join() {
    this.offset = this.last;
    this.changed = true;
  }

  hit(u, amount, brush = false) {
    if (this.broken || this.retired) return;
    const k = strength(amount);
    this.join();
    this.noiseDecay = this.crisp;
    this.main.excite(
      position(u),
      (brush ? 0.21 : 0.082 * (this.piano.strike ?? 1)) * k,
      brush,
      brush ? 0.083 : 0.016,
      k,
    );
    this.noise += k * (brush ? 0.035 : 0.18);
    if (!brush) this.axial.strike(position(u), 0.078 * k * k);
  }

  /** Shaken all along by something else ringing, and not by a touch: it adds to whatever the wire is doing. */
  strum(u, amount) {
    if (!this.held) this.hit(u, amount, true);
  }

  hold(u, draw) {
    if (this.broken || this.retired) return;
    u = position(u);
    draw = strength(draw);
    if (!this.held) {
      this.join();
      this.split(u, false);
      this.held = true;
      this.slide = this.pull = 0;
      this.u = u;
      this.draw = draw;
      // The pads briefly brush both new spans, more strongly if the wire was already moving.
      const seat = 0.017 + 0.033 * Math.min(1, Math.sqrt(this.main.energy));
      this.left.excite(0.84, seat, false, 0.19, 0.13);
      this.right.excite(0.86, seat, false, 0.19, 0.13);
    }
    this.hand.move(u, draw);
    this.slide += RECENT * (clamp(Math.abs(u - this.u) / SLIDE) - this.slide);
    this.pull += RECENT * (clamp(Math.abs(draw - this.draw) / PULL) - this.pull);
    this.draw = draw;
    this.u = u;
    this.main.contact(u, this.piano.hand ?? 52); // a soft hand: a ring that is stopped dead sounds like a fault
  }

  catch(u, count, heavy) {
    this.hit(u, heavy ? 0.76 : 0.36);
    const mass = (heavy ? 0.5 : 0.055) * clamp(count || 1, 1, 12);
    this.main.contact(position(u), mass, true);
    if (this.held) {
      const side = u < this.u ? this.left : this.right;
      const at = u < this.u ? u / this.u : (1 - u) / (1 - this.u);
      side.contact(position(at), mass, true);
      side.excite(position(at), heavy ? 0.17 : 0.08, false, 0.09, 0.2);
    }
  }

  loose(u, power) {
    if (this.broken || this.retired) return;
    const p = strength(power);
    this.join();
    this.held = false;
    this.hand.release();
    this.draw = 0;
    this.main.touch.fill(0);
    this.main.load.fill(0);
    this.u = position(u);
    // For the same strain, move a shorter distance near the bridge. The width is a fraction of L.
    const depth = (0.135 + 0.865 * p ** 0.78) * Math.sqrt(4 * this.u * (1 - this.u));
    const soft = (1 - p) ** 2;
    // A hand still going back as it opens leaves a sharper corner. One still sliding along drags the wire off its fingers. How hard it
    // was pulled, and so how loud it is, is the same either way.
    const smear = this.piano.refined ? (1 - 0.3 * this.pull) * (1 + 0.45 * this.slide) : 1;
    const drag = this.piano.refined ? 1 + 0.25 * this.pull + 0.6 * this.slide : 1;
    const corner = this.piano.refined ? 0.021 + 0.039 * soft : 0.014 + 0.046 * soft;
    this.noiseDecay = this.piano.refined ? this.crisp ** (1 / (1 + 1.6 * this.slide)) : this.crisp;
    this.slide = this.pull = 0;
    this.main.excite(this.u, depth, true, corner * smear);
    // The harder it was drawn the faster the hook gets out of its way: a flick on top of the pull, and that is where the steel is.
    if (this.piano.flick) this.main.excite(this.u, this.piano.flick * p * p, false, corner * smear);
    this.stress = (this.piano.refined ? 0.031 : 1) * p * p;
    this.initial = Math.max(this.main.energy, 1e-9);
    this.noise += (this.piano.refined ? 0.042 + 0.15 * p : 0.075 + 0.31 * p) * drag;
    this.axial.strike(this.u, 0.32 * p * p);
  }

  split(u, free) {
    this.parts = true;
    this.splitAt = u;
    const scale = free ? 0.5 : 1;
    this.left.tune(this.note, (this.f * scale) / u, this.B * (scale / u) ** 2, free);
    this.right.tune(this.note, (this.f * scale) / (1 - u), this.B * (scale / (1 - u)) ** 2, free);
  }

  cut(u) {
    if (this.broken || this.retired) return;
    this.join();
    this.broken = true;
    this.held = false;
    this.age = 0;
    this.u = position(u);
    this.split(this.u, true);
    this.atBreak = Math.max(this.ratio, 1 + (this.piano.stretch / this.piano.prestrain) * this.draw ** 2);
    const snap = 0.35 * Math.sqrt(this.atBreak) + 0.09 * Math.min(this.main.energy, 2);
    // Each free tip is at phase nπ/2 for the retained odd modes. Both pull on the plate.
    this.left.excite(0.5, snap * Math.sqrt(this.u), false, 0.031);
    this.right.excite(0.5, snap * Math.sqrt(1 - this.u), false, 0.031);
    this.noise += 1.8;
    this.noiseDecay = this.crisp;
    this.hand.release();
    this.axial.strike(this.u, 0.6 * Math.sqrt(this.atBreak));
    this.rebound = Math.round(this.sr * 0.024);
  }

  retire() {
    this.hand.release();
    this.retired = true;
    this.held = false;
    this.age = 0;
  }

  /** Nobody's any more, and on its way out. */
  leave() {
    this.id = 0;
    this.damp = HUSHED;
    if (!this.retired) this.retire();
  }

  prepare(dt) {
    this.axial.quiet();
    const stretch = this.piano.stretch / this.piano.prestrain;
    const swing = this.stress ? this.stress * Math.min(1, this.main.energy / this.initial) : 0;
    this.ratio = 1 + stretch * (this.held ? this.draw ** 2 : swing);
    this.stress = this.stress > 1e-12 ? this.stress * Math.exp(-dt / (this.piano.refined ? 0.088 : 0.14)) : 0;
    this.flux = 0;
    const loss = this.broken ? 210 : this.retired ? this.damp : FRAY.loss * this.fray;
    this.main.prepare(this.ratio, loss, !this.broken && !this.retired);
    this.flux = this.main.flux;
    if (this.parts) {
      const a = this.left,
        b = this.right;
      if (this.broken) {
        // Tension collapses first in the shorter piece.
        a.prepare(
          this.atBreak * Math.exp(-this.age / (0.055 + 0.135 * this.u)) * (1 + 0.045 * Math.sin(195 * this.age)),
          3 + 1.65 / this.u,
          false,
        );
        b.prepare(
          this.atBreak * Math.exp(-this.age / (0.055 + 0.135 * (1 - this.u))) * (1 - 0.058 * Math.sin(143 * this.age)),
          3 + 1.65 / (1 - this.u),
          false,
        );
      } else if (this.held) {
        a.prepare(this.ratio, 13, true, this.splitAt / this.u);
        b.prepare(this.ratio, 13, true, (1 - this.splitAt) / (1 - this.u));
        this.flux += a.flux + b.flux;
      } else {
        a.prepare(this.ratio, 45, false, this.splitAt / this.u);
        b.prepare(this.ratio, 45, false, (1 - this.splitAt) / (1 - this.u));
      }
      if (!this.held && !a.alive && !b.alive) this.parts = false;
    }
    this.age += dt;
    if ((this.retired || this.broken) && !this.parts && !this.main.alive && this.age > 0.5) this.active = false;
  }

  step(bridge) {
    const coupled = !this.broken && !this.retired;
    let y = this.main.step(coupled ? bridge : 0);
    this.flux = coupled ? this.main.flux : 0;
    const slipVelocity = this.held ? this.left.velocityAtGrip() + this.right.velocityAtGrip() : 0;
    const force = this.hand.step(slipVelocity) * this.piano.friction;
    this.wood = this.hand.wood * this.piano.friction;
    if (this.held) {
      y += this.left.step(bridge, force) + this.right.step(bridge, 0.87 * force);
      this.flux += this.left.flux + this.right.flux;
    } else if (this.parts) {
      const tip = this.u >= 0.5 ? this.left : this.right;
      const before = tip.q[0];
      if (this.left.alive) y += this.left.step(0);
      if (this.right.alive) y += this.right.step(0);
      if (this.broken && this.age < 0.4) {
        // A recoiling tip can brush the plate as it passes back through the gap.
        // Only the longer part reaches it. A little energy is lost on every bounce.
        if (this.rebound > 0) this.rebound--;
        else if (tip.size && before > 0 && tip.q[0] <= 0 && tip.v[0] < -0.029) {
          const impulse = -tip.v[0];
          tip.v[0] *= 0.82;
          this.wood += impulse * 0.5;
          this.noise += 1.7 * impulse;
          this.axial.strike(this.u, 0.65 * impulse);
          this.rebound = Math.round(this.sr * (0.014 + this.age * 0.16));
        }
      }
    }
    this.along = this.axial.step(this.main.q) * this.piano.longitudinal;
    y += this.along + this.hand.surface * this.piano.friction;
    if (this.fray) y += this.rattle();
    if (this.noise > 1e-9) {
      const n = this.random(-1, 1);
      this.lp += (n - this.lp) * 0.18;
      y += (n - this.lp) * this.noise;
      this.noise *= this.noiseDecay;
    }
    if (this.changed) {
      this.offset -= y;
      this.changed = false;
    }
    this.last = y + this.offset;
    this.offset = Math.abs(this.offset) > 1e-12 ? this.offset * this.edgeDecay : 0;
    this.wide = this.main.wide * this.piano.pickup;
    return this.last * this.piano.pickup;
  }
  rattle() {
    const { q } = this.main;
    const was = this.reach;
    this.reach = q[0] + 0.5 * q[1] + 0.33 * q[2];
    let slap = 0;
    if (was < this.gap && this.reach >= this.gap && !this.broken) {
      // How fast the wire comes at it, and never quite the same place twice.
      slap = FRAY.loud * this.fray * Math.min(0.25, Math.sqrt(this.main.energy)) * this.random(0.5, 1);
      this.gap = FRAY.gap * this.random(0.7, 1.5);
    }
    const x = this.strandA * this.strand + this.strandB * this.strandWas + slap;
    this.strandWas = this.strand;
    this.strand = x;
    return x - this.strandWas;
  }
}
