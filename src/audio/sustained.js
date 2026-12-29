/** Sounds that last as long as what makes them: a string being drawn, a ball rolling, shot in the air, the boss's arm. And
    where everybody's small habits are listened for (feet, blades, wheels), which tell you what a thing is about to do before it does it: what
    each has is under `lasting` in ./instruments. */
import { clamp } from '../shared/math.js';
import { hz, TIGHTEN } from './scale.js';
import { LASTING } from './instruments/index.js';
import { FADED } from './voices.js';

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
    this.rolling = this.swinging = 0;
    for (let i = 0; i < W.enemies.length; i++) {
      const f = W.enemies[i];
      const seen = audio.enemies.get(f.id);
      const dx = f.x - seen.x;
      const dz = f.z - seen.z;
      const was = seen.mode;
      seen.went = Math.sqrt(dx * dx + dz * dz);
      seen.gone += seen.went;
      seen.x = f.x;
      seen.z = f.z;
      seen.mode = f.mode;
      seen.enter = f.enter;
      if (!(f.enter > 0)) LASTING[f.kind]?.(audio, f, was, dt, seen, W);
    }
    const { rolling, swinging } = this;
    glass.volume(rolling * 0.3, now);
    sweep.volume(swinging * 0.22, now, 0.06);
    if (rolling) {
      glass.rate.to(0.45 + rolling * 0.8, now);
      glass.tone.to(300 + rolling * 2600, now);
      glass.pan.to(clamp(this.rollingAt / 17, -1, 1), now);
    }
    if (swinging) {
      sweep.tone.to(180 + swinging * 500, now);
      sweep.rate.to(0.4 + swinging * 0.5, now);
    }
  }
  /** Something round and heavy is on its way over the floor, `k` hard. One of them is heard at a time: the loudest. */
  roll(k, x) {
    if (k <= this.rolling) return;
    this.rolling = k;
    this.rollingAt = x;
  }
  /** And an arm, through the air. */
  swing(k) {
    this.swinging = k;
  }
}
