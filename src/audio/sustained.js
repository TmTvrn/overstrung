/** Sounds that last as long as what makes them: a string being drawn, a ball rolling, shot in the air, the boss's arm, and the
    small habits (feet, blades, wheels) that tell you what a thing is about to do before it does it. */
import { BEAT } from '../sim/tuning.js';
import { clamp } from '../shared/math.js';
import { hz } from './scale.js';
import { LASTING } from './instruments/index.js';

const TIGHTEN = 5; // semitones a string climbs when drawn all the way back
const STRIDE = { thimble: 0.3, scissors: 1, key: 0.8 };
const GEAR = 4; // damage the open Metronome takes for each gear it drops
const COCKED = 0.5; // seconds before the boss's arm moves that it draws back
const FADED = 7; // time constants until a fade can't be heard
const ENOUGH = 0.01; // changes smaller than this, as a share, aren't worth sending to the audio thread

/** An audio parameter that is only spoken to when it has something new to hear. */
class Slide {
  constructor(param) {
    this.param = param;
    this.last = NaN;
  }
  to(value, now, k = 0.03) {
    const gap = Math.abs(value - this.last);
    if (gap <= ENOUGH * Math.abs(this.last) && (value || !this.last)) return;
    this.last = value;
    this.param?.setTargetAtTime(value, now, k);
  }
}

/** A recording that goes round and round, but only while it can be heard: even a silent one keeps the whole room working. */
export class SoundLoop {
  constructor(audio, name, { lane, type = 'lowpass', Q = 0.7, tone = 600 }) {
    const { ctx, bank, mixer } = audio;
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const pan = ctx.createStereoPanner();
    filter.type = type;
    filter.Q.value = Q;
    filter.frequency.value = tone;
    gain.gain.value = 0;
    filter.connect(gain);
    gain.connect(pan);
    filter.frequency.automationRate = 'k-rate'; // a filter that moves every sample costs five times one that moves every 128
    Object.assign(this, { ctx, filter, out: pan, lane: mixer.lanes[lane], source: null, buffer: null });
    bank.when(name, buffer => (this.buffer = buffer));
    this.rate = new Slide(null);
    this.tone = new Slide(filter.frequency);
    this.vol = new Slide(gain.gain);
    this.pan = new Slide(pan.pan);
  }
  start(now) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.buffer;
    source.loop = true;
    source.playbackRate.value = this.rate.last || 1;
    source.connect(this.filter);
    source.start(now, now % this.buffer.duration); // not from the same place each time
    source.onended = () => this.source || this.out.disconnect();
    this.out.connect(this.lane.in);
    this.source = source;
    this.rate.param = source.playbackRate;
  }
  volume(v, now, k = 0.03) {
    if (v && !this.source && this.buffer) this.start(now);
    this.vol.to(v, now, k);
    if (v || !this.source) return;
    this.source.stop(now + k * FADED);
    this.source = null;
  }
}

export class SustainedSounds {
  constructor(audio) {
    this.audio = audio;
    this.strain = new SoundLoop(audio, 'strain', { lane: 'wire' });
    this.lead = new SoundLoop(audio, 'rollLead', { lane: 'foley', tone: 1300 });
    this.glass = new SoundLoop(audio, 'rollGlass', { lane: 'tell' });
    this.sweep = new SoundLoop(audio, 'rollLead', { lane: 'tell', type: 'bandpass', Q: 2.5 });
    this.reset();
  }
  reset() {
    this.drawn = 0;
    this.creak = 0;
    this.cog = 0;
    this.teeth = 0;
    this.quiet();
  }
  quiet() {
    const now = this.audio.ctx.currentTime;
    for (const loop of [this.strain, this.lead, this.glass, this.sweep]) loop.volume(0, now, 0.04);
  }
  hear(W, dt) {
    const now = this.audio.ctx.currentTime;
    this.drawing(W.player, now, dt);
    this.creatures(W, now, dt);
    let live = 0;
    for (let i = 0; i < W.shots.length; i++) if (!W.shots[i].held) live++;
    this.lead.volume(live ? Math.min(0.09, 0.035 + live * 0.007) : 0, now, 0.05);
  }
  /** Friction hum, climbing with the tension, and the bridge complaining. A wire that speaks for itself says all this as you pull it. */
  drawing(p, now, dt) {
    const { audio, strain } = this;
    const silent = audio.wires.active;
    const draw = p.mode === 'hold' ? p.draw || 0 : 0;
    const moved = Math.abs(draw - this.drawn);
    this.drawn = draw;
    if (draw > 0.01) {
      strain.rate.to(hz(audio.deep(p.string) + TIGHTEN * draw) / 110, now, 0.02);
      strain.tone.to(260 + 1500 * draw * draw, now);
      strain.pan.to(p.x / 20, now);
    }
    const heard = draw > 0.01 && !silent;
    strain.volume(heard ? 0.05 * draw + Math.min(0.13, moved * 4) : 0, now, heard ? 0.05 : 0.012);
    this.creak += moved * 26 + (draw > 0.85 ? dt * 3 * audio.dice() : 0);
    if (this.creak > 1 && draw) {
      this.creak = -audio.dice() * 0.8;
      audio.one('creak', {
        vol: 0.16 + 0.3 * draw,
        rate: (0.75 + 0.75 * draw) * audio.vary(),
        x: p.x,
        z: p.z,
        lane: 'wire',
        silent,
      });
    }
  }

  creatures(W, now, dt) {
    const { audio, glass, sweep } = this;
    let roll = 0;
    let rollX = 0;
    let arm = 0;
    for (let i = 0; i < W.enemies.length; i++) {
      const f = W.enemies[i];
      const seen = audio.enemies.get(f.id);
      const dx = f.x - seen.x;
      const dz = f.z - seen.z;
      const went = Math.sqrt(dx * dx + dz * dz);
      const was = seen.mode;
      seen.x = f.x;
      seen.z = f.z;
      seen.mode = f.mode;
      seen.enter = f.enter;
      seen.gone += went;
      if (f.enter > 0) continue;
      if (LASTING[f.kind]) LASTING[f.kind](audio, f, was, dt);
      else if (f.kind === 'thimble') this.thimble(f, seen, was);
      else if (f.kind === 'cushion') this.cushion(f, was);
      else if (f.kind === 'key') this.key(f, seen);
      else if (f.kind === 'bunny') this.bunny(f, was);
      else if (f.kind === 'moth') this.moth(f, was);
      else if (f.kind === 'cymbal') this.cymbal(f, was);
      else if (f.kind === 'mother') this.mother(f, was, dt);
      else if (f.kind === 'scissors') this.scissors(f, seen, was);
      else if (f.mode === 'aim' && was !== 'aim' && ['bobbin', 'fork', 'bell'].includes(f.kind)) this.windUp(f);
      else if (f.kind === 'marble' && !f.held && went < 1) {
        // rolling at you is louder than rolling
        const px = W.player.x - f.x;
        const pz = W.player.z - f.z;
        const near = 1 - clamp(Math.sqrt(px * px + pz * pz) / 12);
        const k = clamp(went / Math.max(dt, 1e-3) / 9, 0, 1.3) * (0.75 + 0.5 * near);
        if (k > roll) {
          roll = k;
          rollX = f.x;
        }
      } else if (f.kind === 'metronome') {
        arm = clamp(Math.abs(f.armV || 0) / 3);
        if (f.mode === 'enter') {
          roll = 0.24; // walnut feet dragging over spruce
          rollX = f.x;
        }
        this.metronome(f, seen, was, dt);
      }
    }
    glass.volume(roll * 0.3, now);
    sweep.volume(arm * 0.22, now, 0.06);
    if (roll) {
      glass.rate.to(0.45 + roll * 0.8, now);
      glass.tone.to(300 + roll * 2600, now);
      glass.pan.to(clamp(rollX / 17, -1, 1), now);
    }
    if (arm) {
      sweep.tone.to(180 + arm * 500, now);
      sweep.rate.to(0.4 + arm * 0.5, now);
    }
  }
  /** A spool unwinds, tines ring, the bell sounds lower before its broad fan. */
  windUp({ kind, x, z, clapper }) {
    const a = this.audio;
    const tell = { x, z, lane: 'tell', rank: 2 };
    if (kind === 'bobbin') a.one('zip', { ...tell, vol: 0.36, rate: 0.8, hold: 0.25 });
    else if (kind === 'fork') a.one('shear', { ...tell, vol: 0.48, rate: 1.3 });
    else a.one('thimble', { ...tell, vol: 0.6, rate: clapper ? 0.85 : 0.55, hold: 0.45 });
    a.mixer.clear(kind === 'bell' ? 800 : 1500, 0.26, 8, 2);
  }
  thimble(f, seen, was) {
    const { audio } = this;
    if (seen.gone > STRIDE.thimble) {
      seen.gone = -audio.dice() * 0.12;
      audio.one('pin', { vol: 0.09 + audio.dice() * 0.07, rate: audio.vary(0.12), x: f.x, z: f.z, rank: 0 });
    }
    // Tipping back to spit: the pins take the weight, one, two, three.
    if (f.mode === 'aim' && was !== 'aim') {
      audio.mixer.clear(2600, 0.32);
      for (let i = 0; i < 3; i++)
        audio.one('pin', {
          at: audio.now + i * 0.11,
          vol: 0.36 + i * 0.05,
          rate: 0.7 + i * 0.16,
          x: f.x,
          z: f.z,
          lane: 'tell',
        });
    }
  }
  /** Opening: a hiss that climbs until the plates meet. */
  cymbal({ mode, x, z }, was) {
    if (mode === was || mode !== 'aim') return;
    const { audio } = this;
    audio.mixer.clear(2600, 0.5);
    for (let i = 0; i < 5; i++)
      audio.one('shear', {
        at: audio.now + i * 0.17,
        vol: 0.12 + i * 0.05,
        rate: 0.7 + i * 0.13,
        hold: 0.12,
        x,
        z,
        lane: 'tell',
      });
  }
  /** Wings, quickening when it draws back to dive. What it does to a string, the string says for itself. */
  moth({ mode, x, z }, was) {
    if (mode === was) return;
    const { audio } = this;
    if (mode === 'wind') {
      audio.mixer.clear(1500, 0.3);
      for (let i = 0; i < 6; i++)
        audio.one('air', {
          at: audio.now + i * (0.12 - i * 0.008),
          vol: 0.14 + i * 0.05,
          rate: 2 + i * 0.12,
          x,
          z,
          lane: 'tell',
        });
    } else if (mode === 'chew') audio.one('biteWood', { vol: 0.24, rate: 1.7, x, z, rank: 2 });
    else if (mode === 'reel' || mode === 'sit') audio.one('thump', { vol: 0.26, rate: 1.7, x, z });
  }
  /** She fills up in three long gulps, each deeper. Then one breath after another, close enough together to be one. */
  mother({ id, mode, draw, x, z }, was, dt) {
    const { audio } = this;
    if (mode === 'aim' && was !== 'aim') {
      audio.mixer.clear(900, 0.6);
      for (let i = 0; i < 3; i++)
        audio.one('air', { at: audio.now + i * 0.28, vol: 0.2 + i * 0.1, rate: 1.1 - i * 0.15, x, z, lane: 'tell' });
    }
    if (mode !== 'breathe') return;
    this.breath = (was === mode && this.breathing === id ? this.breath : 0) - dt;
    this.breathing = id;
    if (this.breath > 0) return;
    this.breath = 0.16;
    audio.one('air', { vol: 0.2 + 0.24 * draw, rate: audio.vary(0.08) * (0.62 + 0.3 * draw), x, z, lane: 'tell' });
  }
  /** Paws: barely there, but for the one gathering itself to jump at you. */
  bunny({ mode, pounce, size, x, z }, was) {
    if (mode === was) return;
    const { audio } = this;
    if (mode === 'wind' && pounce) {
      audio.mixer.clear(1300, 0.3);
      for (let i = 0; i < 3; i++)
        audio.one('thump', { at: audio.now + i * 0.13, vol: 0.3 + i * 0.08, rate: 1.5 + i * 0.25, x, z, lane: 'tell' });
    } else if (mode === 'sit' && was === 'leap')
      audio.one('step', { vol: 0.08 + 0.05 * size, rate: audio.vary(0.12) * (1.5 - 0.25 * size), x, z, rank: 0 });
  }
  /** Squashing down before it puffs: the thimble's warning, an octave lower. */
  cushion(f, was) {
    const { audio } = this;
    if (f.mode !== 'squash' || was === 'squash') return;
    audio.mixer.clear(1300, 0.32);
    for (let i = 0; i < 3; i++)
      audio.one('pin', {
        at: audio.now + i * 0.11,
        vol: 0.36 + i * 0.05,
        rate: (0.7 + i * 0.16) / 2,
        x: f.x,
        z: f.z,
        lane: 'tell',
      });
  }
  /** The loose key ticks as it runs, so you hear it tiring. */
  key(f, seen) {
    if (f.mode !== 'run') seen.gone = 0;
    else if (seen.gone > STRIDE.key) {
      seen.gone %= STRIDE.key; // never a burst to catch up
      this.audio.one('tick', { vol: 0.12, x: f.x, z: f.z, rank: 0 });
    }
  }
  scissors(f, seen, was) {
    const { audio } = this;
    if (seen.gone > STRIDE.scissors) {
      seen.gone = 0;
      audio.one('shear', { vol: 0.12, rate: 1.5 * audio.vary(), hold: 0.05, x: f.x, z: f.z });
    }
    if (f.mode === 'open' && was !== 'open') {
      audio.one('blades', { vol: 0.46, x: f.x, z: f.z, lane: 'tell', rank: 2 });
      audio.mixer.clear(4200, 0.3, 6, 2);
    }
  }
  metronome(f, seen, was, dt) {
    const { audio } = this;
    // A gear drops out of the open case. The blow that ends a phase shuts it in the same tick, so `was` counts too.
    const gears = Math.ceil(f.hp / GEAR);
    if (gears < seen.gears && (f.mode === 'open' || was === 'open'))
      for (let i = gears; i < seen.gears; i++)
        audio.one('pin', { at: audio.now + (i - gears) * 0.07, vol: 0.3, rate: 0.7, x: f.x, z: f.z });
    seen.gears = gears;
    if (was === 'enter' && f.mode !== 'enter') {
      audio.one('clunk', { vol: 0.6, rate: 0.8, x: f.x, z: f.z });
      audio.one('thump', { vol: 0.6, x: f.x, z: f.z });
    }
    if (f.mode === 'open' && (this.cog += dt) > 0.085) {
      // the escapement, naked
      this.cog = 0;
      const beat = this.teeth++ % 4;
      audio.one('pin', { vol: beat ? 0.13 : 0.24, rate: 0.62 + beat * 0.05, x: f.x, z: f.z });
    }
    // The arm draws back before every stroke, and you can hear the spring take it.
    const cocking = f.mode === 'sweep' && f.resting && f.rest > (BEAT[f.phase]?.rest ?? 1e9) - COCKED;
    if (cocking && !seen.cocked) {
      const x = f.x + (f.side ? -6 : 6);
      audio.mixer.clear(1100, 0.4, 14, 7);
      for (let i = 0; i < 4; i++)
        audio.one('creak', {
          at: audio.now + i * 0.1,
          vol: 0.8 + i * 0.05,
          rate: 1.05 + i * 0.14,
          x,
          z: f.z,
          lane: 'tell',
          rank: 2,
        });
    }
    seen.cocked = cocking;
  }
}
