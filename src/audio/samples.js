/** The recordings, once per sample rate. A live game starts them in a worker and plays whatever has arrived; the tools ask for
    everything at once. Buffers are shared between contexts, so a second Audio costs nothing. */
import { MANIFEST, WIRE, FELT } from './synthesis/manifest.js';
import { TAKE_LIMITS } from './priority-one.js';

const banks = new Map();

/** A private rotation per player. The synthesized bank is shared and stays intact. */
export class PriorityOne {
  constructor() {
    this.takes = {};
    this.reset();
  }
  install(bank) {
    this.takes = {};
    for (const [name, limit] of Object.entries(TAKE_LIMITS)) {
      const takes = bank?.[name];
      if (Array.isArray(takes) && takes.length && takes.length <= limit) this.takes[name] = takes;
    }
    this.reset();
  }
  reset() {
    this.next = {};
  }
  get(name) {
    const takes = this.takes[name];
    if (!takes) return;
    const i = this.next[name] ?? 0;
    this.next[name] = (i + 1) % takes.length;
    return takes[i];
  }
}

class Bank {
  constructor(sampleRate) {
    this.sampleRate = sampleRate;
    this.sounds = {};
    this.left = MANIFEST.length;
    this.waiting = [];
    this.hopes = {};
    this.begun = null;
  }
  /** One AudioBuffer, or undefined if it isn't made yet. */
  get(group, slot) {
    const found = this.sounds[group];
    return slot === undefined ? found : found?.[slot];
  }
  /** Calls `use(buffer)` as soon as there is one. */
  when(group, use) {
    if (this.sounds[group]) use(this.sounds[group]);
    else (this.hopes[group] ||= []).push(use);
  }
  put(i, channels) {
    const { group, slot } = MANIFEST[i];
    if (this.get(group, slot)) return;
    const buffer = new AudioBuffer({
      numberOfChannels: channels.length,
      length: channels[0].length,
      sampleRate: this.sampleRate,
    });
    channels.forEach((c, n) => buffer.copyToChannel(c, n));
    if (slot === undefined) {
      this.sounds[group] = buffer;
      this.hopes[group]?.forEach(use => use(buffer));
      delete this.hopes[group];
    } else (this.sounds[group] ||= [])[slot] = buffer;
    if (!--this.left) for (const tell of this.waiting.splice(0)) tell();
  }
  /** Everything, now, however long it takes. */
  finish() {
    MANIFEST.forEach((part, i) => {
      if (!this.get(part.group, part.slot)) this.put(i, part.make(this.sampleRate));
    });
  }
  /** Everything, soon. */
  begin() {
    return (this.begun ||= new Promise(done => {
      if (!this.left) return done();
      this.waiting.push(done);
      try {
        const worker = new Worker(new URL('./synthesis/worker.js', import.meta.url), { type: 'module' });
        worker.onmessage = ({ data }) => {
          this.put(data.i, data.channels);
          if (!this.left) worker.terminate();
        };
        worker.onerror = () => {
          worker.terminate();
          this.trickle();
        };
        worker.postMessage(this.sampleRate);
      } catch {
        this.trickle();
      }
    }));
  }
  /** No workers here: do it on the page, one part between pictures. */
  async trickle() {
    for (let i = 0; i < MANIFEST.length; i++) {
      const { group, slot, make } = MANIFEST[i];
      if (this.get(group, slot)) continue;
      this.put(i, make(this.sampleRate));
      await new Promise(r => setTimeout(r, 8));
    }
  }
}

export function sampleBank(sampleRate) {
  if (!banks.has(sampleRate)) banks.set(sampleRate, new Bank(sampleRate));
  return banks.get(sampleRate);
}
/** Call as early as you like: the recordings are begun, and the promise is kept when the last one is in. */
export const prepare = (sampleRate = 48000) => sampleBank(sampleRate).begin();

/** For each midi note, which recorded one stands in for it. */
const stand = notes =>
  Uint8Array.from({ length: 128 }, (_, midi) =>
    notes.reduce((best, m) => (Math.abs(m - midi) < Math.abs(best - midi) ? m : best)),
  );
export const NEAREST = { wire: stand(WIRE), felt: stand(FELT) };
