/** Optional Piano III branch. Prepared PCM in, stereo wire signal out.
 * No decoding or future event list in the render path. The game does not import this. */
import { Frame } from './frame.js';
import { REFINED } from './wire.js';
import { Sampler } from './midimancy/sampler.js';
import { clamp } from '../../shared/math.js';

// Host thread. One take per root in the example. Additional takes can share a range
// using the sampler's seqLength/seqPosition and lovel/hivel fields.
export function prepareZones(takes, maxShift = 10) {
  const sorted = [...takes].sort((a, b) => a.root - b.root);
  return sorted.map(({ buffer, root }, i) => {
    if (!Number.isInteger(root) || root < 0 || root > 127 || root === sorted[i - 1]?.root)
      throw new RangeError('Expected one distinct MIDI root per take');
    const data = [];
    let energy = 0;
    const n = Math.min(buffer.length, Math.round(0.15 * buffer.sampleRate));
    for (let c = 0; c < Math.min(2, buffer.numberOfChannels); c++) {
      const x = buffer.getChannelData(c).slice();
      if (!x.every(Number.isFinite)) throw new RangeError('Non-finite piano samples');
      data.push(x);
      for (let j = 0; j < n; j++) energy += x[j] * x[j];
    }
    const rms = Math.sqrt(energy / (n * data.length));
    if (!(rms > 1e-5 && Number.isFinite(rms))) throw new RangeError('Missing or silent piano attack');
    // Overlapping ranges would double the sound. Award midpoint ties to the lower root.
    const low = i ? Math.floor((root + sorted[i - 1].root) / 2) + 1 : 0;
    const high = sorted[i + 1] ? Math.floor((root + sorted[i + 1].root) / 2) : 127;
    return {
      data,
      sampleRate: buffer.sampleRate,
      root,
      lokey: Math.max(low, root - maxShift),
      hikey: Math.min(high, root + maxShift),
      gain: Math.min(30, -20 * Math.log10(rms)),
      ampVeltrack: 0,
      ampAttack: 0.004,
      ampRelease: 0.035,
      loopMode: 'no_loop',
    };
  });
}

export class StudyFrame extends Frame {
  constructor(sr, options = {}) {
    super(sr, { ...options, piano: REFINED });
    this.pool = new Sampler(8, sr);
    this.bank = this.pool.load('upright', options.zones || []);
    this.bank.reseed(options.seed ?? 4242);
  }
  reset() {
    super.reset();
    this.pool.reset();
  }
  leave() {
    super.leave();
    for (const v of this.pool.voices) if (!v.dead) v.stop(0.1);
  }
  send(e) {
    if (e.type === 'reset') return this.reset();
    if (e.type === 'leave') return this.leave();
    const takingHold = e.type === 'hold' && !this.get(e.id)?.held;
    super.send(e);
    const w = this.get(e.id);
    const voices = this.pool.voices;
    // Repeated hold ticks must not restart the fade. A pluck is additive.
    if (takingHold || e.type === 'cut' || e.type === 'gone' || e.type === 'loose' || e.type === 'catch') {
      for (let i = 0; i < voices.length; i++) {
        const v = voices[i];
        if (!v.dead && v.wireId === e.id && v.stage !== 5) v.stop(e.type === 'cut' ? 0.012 : 0.035);
      }
    }
    if (e.dry || !w || w.retired || w.broken) return;
    let strength, gain;
    switch (e.type) {
      case 'loose':
        strength = clamp(e.power ?? 0.5);
        gain = 0.27 * (0.135 + 0.865 * strength ** 0.78) * Math.sqrt(4 * w.u * (1 - w.u));
        break;
      case 'twang':
        strength = clamp((e.speed ?? 8) / 16, 0.35, 1);
        gain = 0.054 * strength;
        break;
      case 'catch':
        strength = e.heavy ? 1 : 0.5;
        gain = 0.012 * strength;
        break;
      case 'pluck':
        strength = clamp(e.amp ?? 0.5);
        gain = 0.022 * strength;
        break;
      default:
        return;
    }
    if (!(gain > 0)) return;
    const velocity = Math.max(1, Math.round(127 * strength));
    const count = this.bank.match(w.note, velocity, true);
    const release = e.type === 'loose';
    for (let i = 0; i < count; i++) {
      const v = this.pool.allocate();
      v.start(this.bank.hits[i], w.note, velocity, release ? 2.6 : 0.34, gain);
      v.wireId = w.id;
      v.inst = 'upright';
      v.serial = ++this.pool.serial;
      v.gl *= 1 - w.pan;
      v.gr *= 1 + w.pan;
      v.sus = 0;
      v.decayK = Math.exp(-1 / (this.sr * (release ? 1.7 : 0.12)));
      v.decayN = Math.ceil(this.sr * (release ? 3 : 0.5));
    }
  }
  render(left, right, start = 0, end = left.length) {
    super.render(left, right, start, end);
    this.pool.render(left, right, start, end - start);
    for (let i = start; i < end; i++) {
      left[i] *= 0.52;
      right[i] *= 0.52;
    }
  }
}
