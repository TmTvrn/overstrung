/** The strings you didn't string. A trap closing, a parry, a tuning pin being turned: each calls up notes that belong to none of your wires,
 * and they are the piano's own, let ring for as long as they are wanted. Same steel, same bridge, same plate, so what they start your
 * wires take up, and the other way about. Nobody ever holds one or cuts one, which makes them much less work than a wire. */
import { clamp } from '../../shared/math.js';
import { hz } from '../pitch.js';
import { Modes } from './modes.js';

const AT = 0.123; // where along it a hammer would strike: about an eighth
const DEPTH = 0.36; // how far it is pulled for a note of volume 1,
const BLOW = 0.09; // and how hard it is struck with it: a hook gives neither alone
const FADE = 0.35; // it is let go over this share of the time it was held
const NEVER = 1e9;
const INAUDIBLE = 1e-7; // some 85 dB down. There may be a dozen of them, so none is worked out for longer than it is heard

export class Song {
  constructor(sr, low, piano) {
    this.piano = piano;
    this.main = new Modes(sr, low ? 14 : 28, 2, piano.refined);
    this.crisp = Math.exp(-1 / (0.004 * sr));
    this.edgeDecay = Math.exp(-1 / (0.0014 * sr));
    this.hand = { surface: 0 };
    this.along = this.wood = 0;
    this.stop();
  }
  stop() {
    this.active = false;
    this.id = 0;
    this.last = this.offset = this.noise = this.flux = this.wide = 0;
  }
  /** vol: as for a recording. lp: how bright, as the lowpass in Hz that would do it. hold: seconds before it is let go. fall: semitones it
      begins away from true, and tau how soon it gets there: that is a change of tension, so every partial goes with it. */
  start({ key, note, vol = 0.5, lp = 20000, hold = 0, fall = 0, tau = 0.1, pan = 0 }) {
    this.offset = this.last; // whatever it was saying before
    this.changed = true;
    this.active = true;
    this.id = this.seed = key; // so its noise is its own, and the same every time
    this.pan = clamp(pan, -0.68, 0.68);
    this.age = 0;
    this.hold = hold || NEVER;
    this.damp = hold ? 1 / (hold * FADE) : 0;
    this.sour = 2 ** (fall / 12) - 1;
    this.tau = tau;
    const f = hz(note);
    const { tone } = this.piano;
    this.main.tune(note, f, this.piano.stiffness(note) * (tone ? tone.bend : 1), false, tone);
    // A finger's width of `lp`: the partial that far up is down by half.
    const width = clamp((0.8 * f) / lp, 0.004, 0.12);
    this.main.excite(AT, DEPTH * vol, true, width);
    this.main.excite(AT, BLOW * vol, false, width, clamp(lp / 9000));
    this.noise = 0.2 * vol * Math.min(1, lp / 9000);
    this.lp = 0;
  }
  /** Let go now, over about k seconds. */
  hush(k) {
    this.hold = Math.min(this.hold, this.age);
    this.damp = Math.max(this.damp, 1 / k);
  }
  prepare(dt) {
    const bent = this.sour ? 1 + this.sour * Math.exp(-this.age / this.tau) : 1;
    // A hand coming down on it, firmer all the time.
    const since = this.age - this.hold;
    this.main.prepare(bent * bent, since >= 0 ? this.damp * (1 + 0.5 * since * this.damp) : 0, true);
    this.flux = this.main.flux;
    this.age += dt;
    if (this.main.energy < INAUDIBLE) this.stop();
  }
  step(bridge) {
    let y = this.main.step(bridge);
    this.flux = this.main.flux;
    if (this.noise > 1e-9) {
      this.seed = (Math.imul(this.seed, 1664525) + 1013904223) | 0;
      const n = this.seed / 2147483648;
      this.lp += (n - this.lp) * 0.18;
      y += (n - this.lp) * this.noise;
      this.noise *= this.crisp;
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
}
