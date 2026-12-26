/** Who is sounding. Each lane owns a few channel strips that are built once and used again and again; only the player of the recording
    itself is new each time, because Web Audio allows no other way. When a lane is full, the least important voice, and of those the one
    that has rung out furthest, is faded over a few milliseconds, never cut. */
import { clamp } from '../shared/math.js';
import { NEAREST } from './samples.js';
import { Takes } from './takes.js';

/** Voices at once, and strips kept spare so that some can fade while others begin. The wire has many, because its rings are let go
    slowly. A strip costs nothing while it is silent. */
const LANES = { tell: 12, wire: 24, foley: 26, score: 24, last: 4, ui: 4 };
const SPARE = { tell: 6, wire: 24, foley: 10, score: 8, last: 4, ui: 4 };
const FADE = 0.008;
const YIELD = 0.022; // slower, for one that only makes room: it is not the one you were meant to notice
export const FADED = 7; // time constants until a fade can't be heard
export const WIDE = 0.68; // hard left and hard right are for headphones demos
const NEAR = 7; // z of the front rim, where your ears are
const DEEP = 14; // and how far it is to the back
const OPEN = 20000;
/** 0 at the front rim, 1 at the back. The far end of the piano is quieter and duller. */
const distance = z => clamp((NEAR - z) / DEEP);
export const nearness = z => 1.06 - 0.24 * distance(z);

class Strip {
  constructor(ctx, lane, grit) {
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.Q.value = 0.3;
    this.gain = ctx.createGain();
    this.pan = ctx.createStereoPanner();
    this.tone.connect(this.gain);
    this.gain.connect(this.pan);
    this.lane = lane;
    this.grit = grit;
    this.drive = null;
    if (grit) {
      this.drive = ctx.createGain();
      this.gain.connect(this.drive);
    }
    this.on = false;
    this.source = null;
    this.born = 0;
    this.end = 0;
    this.rank = 0;
    this.leaving = false;
    this.turn = 0; // counts its sounds, so an old handle can't stop a new one
  }
  /** Plugged into the desk only while it sounds: a filter with nothing in it costs as much as one at work, and there are well over a hundred. */
  plug(on) {
    if (on === this.on) return;
    this.on = on;
    if (on) this.pan.connect(this.lane.in);
    else this.pan.disconnect();
    if (!this.drive) return;
    if (on) this.drive.connect(this.grit);
    else this.drive.disconnect();
  }
}
function unplug() {
  const { strip } = this;
  if (strip.source === this) strip.plug(false);
}

export class Voices {
  constructor(ctx, mixer, bank, dice) {
    Object.assign(this, { ctx, mixer, bank, dice });
    this.lanes = {};
    for (const name in LANES) {
      const grit = name === 'wire' ? mixer.grit : name === 'score' ? mixer.warmth : null;
      this.lanes[name] = Array.from(
        { length: LANES[name] + SPARE[name] },
        () => new Strip(ctx, mixer.lanes[name], grit),
      );
    }
    this.lastTake = {};
    this.takes = new Takes();
    this.stolen = 0;
  }
  /** A free strip in the lane, making room if it has to. Null if everything sounding matters more. */
  strip(name, rank) {
    const now = this.ctx.currentTime;
    const strips = this.lanes[name];
    let free = null;
    let busy = 0;
    let victim = null;
    let most = 0;
    for (let i = 0; i < strips.length; i++) {
      const s = strips[i];
      if (s.end <= now) {
        free = s;
        continue;
      }
      if (s.leaving) continue;
      busy++;
      if (s.rank > rank) continue;
      const rung = (now - s.born) / (s.end - s.born);
      if (victim && (s.rank > victim.rank || (s.rank === victim.rank && rung <= most))) continue;
      victim = s;
      most = rung;
    }
    if (busy >= LANES[name] && free) {
      if (victim) this.fade(victim, now, YIELD);
      else free = null;
      this.stolen++;
    }
    return free;
  }
  /** Play a recording. at: when, x and z: where on the floor, lp: lowpass in Hz, hold: seconds before it is let fade,
      fall: semitones it begins away from true, reaching it with time constant tau, grit: overtones, rank: who gives way to whom.
      silent: everything is decided as if it were played, so that what follows is the same either way, but something else is saying it. */
  play(
    buffer,
    {
      at = 0,
      vol = 1,
      rate = 1,
      x = 0,
      z = 0,
      lp = OPEN,
      hold = 0,
      fall = 0,
      tau = 0.1,
      lane = 'foley',
      grit = 0,
      rank = 1,
      silent = false,
    },
  ) {
    if (!buffer || silent) return null;
    const strip = this.strip(lane, rank);
    if (!strip) return null;
    const { ctx } = this;
    const source = ctx.createBufferSource();
    at = Math.max(at, ctx.currentTime);
    source.buffer = buffer;
    source.playbackRate.value = fall ? rate * 2 ** (fall / 12) : rate;
    if (fall) source.playbackRate.setTargetAtTime(rate, at, tau);
    strip.pan.pan.value = clamp(x / 12, -1, 1) * WIDE;
    strip.tone.frequency.value = Math.min(lp, OPEN - 11000 * distance(z));
    strip.gain.gain.cancelScheduledValues(0);
    strip.gain.gain.setValueAtTime(vol * nearness(z), at);
    if (strip.drive) strip.drive.gain.value = grit;
    let end = at + buffer.duration / Math.min(rate, source.playbackRate.value);
    if (hold) {
      strip.gain.gain.setTargetAtTime(0, at + hold, hold * 0.35);
      end = Math.min(end, at + hold * (1 + 0.35 * FADED));
    }
    source.connect(strip.tone);
    source.strip = strip;
    source.onended = unplug;
    strip.plug(true);
    source.start(at);
    source.stop(end);
    strip.source = source;
    strip.born = at;
    strip.end = end;
    strip.rank = rank;
    strip.leaving = false;
    return { strip, turn: ++strip.turn };
  }
  one(name, options) {
    // Recorded takes go round in turn: the dice are for the sounds that were always there.
    let sound = this.takes.get(name) ?? this.bank.get(name);
    if (Array.isArray(sound)) {
      // never the same take twice running
      let i = (this.dice() * sound.length) | 0;
      if (i === this.lastTake[name]) i = (i + 1) % sound.length;
      this.lastTake[name] = i;
      sound = sound[i];
    }
    return this.play(sound, options);
  }
  /** A note on the wire, or on soft hammers ('felt'). No two alike: a few hundredths of a semitone, and a shade of tone. */
  note(kind, midi, options) {
    const from = NEAREST[kind][midi];
    if (from === undefined) return null; // not a note: better nothing than a night that stops
    const sour = (this.dice() - 0.5) * 0.07;
    options.rate = 2 ** ((midi - from + sour) / 12);
    if (options.lp) options.lp *= 0.88 + this.dice() * 0.24;
    return this.play(this.bank.get(kind, from), options);
  }
  fade(strip, when, k) {
    if (when >= strip.end) return;
    if (strip.born > when) k = Math.min(k, FADE); // not begun yet: it is left unsaid
    const g = strip.gain.gain;
    if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(when);
    else g.cancelScheduledValues(when);
    g.setTargetAtTime(0, when, k);
    strip.end = Math.min(strip.end, when + k * FADED);
    strip.source.stop(strip.end);
    strip.leaving = true;
  }
  /** Let go of what `play` returned, unless its strip has long moved on. */
  stop(voice, k = 0.04) {
    if (voice && voice.strip.turn === voice.turn) this.fade(voice.strip, this.ctx.currentTime, k);
  }
  /** `but`: a lane to leave alone. */
  stopAll(but) {
    const now = this.ctx.currentTime;
    for (const name in this.lanes) {
      if (name === 'ui' || name === but) continue;
      for (const strip of this.lanes[name]) this.fade(strip, now, 0.03);
    }
  }
  /** How many are sounding now, for the measuring tools. */
  get busy() {
    const now = this.ctx.currentTime;
    let n = 0;
    for (const name in this.lanes) for (const s of this.lanes[name]) if (s.end > now) n++;
    return n;
  }
}
