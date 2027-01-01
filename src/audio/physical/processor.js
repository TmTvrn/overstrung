/** The wires, on the audio thread. Told what happened as an array of commands, live through its port or, offline, all at once beforehand.
 * It says back 'blood' if it is Blood that works
 * them out and not the JavaScript beside this; and, live, 'ready' once it has rehearsed, 'late' if this machine can't keep up, and 'ended'. */
import { Frame } from './frame.js';
import { BloodFrame } from '../blood/frame.js';
import { GRAND, REFINED } from './wire.js';
import { Rehearsal } from './rehearsal.js';

const LOOK = 2; // seconds between one look at the clock and the next
const LATE = 0.6; // share of its time it may take, all told, before that is too much
const PARTING = 0.5; // seconds to ring out in when it is no longer wanted

class StringProcessor extends AudioWorkletProcessor {
  constructor({ processorOptions: o = {} }) {
    super();
    this.timeline = o.timeline;
    this.next = 0;
    this.live = !!o.live;
    this.frame = this.rehearsal = null; // until it knows which of the two it is
    this.end = Infinity;
    this.spent = 0; // milliseconds of work since the last look,
    this.blocks = 0; // and in how many blocks
    this.port.onmessage = ({ data }) => {
      for (let i = 0; i < data.length; i++) {
        if (data[i].type === 'end') {
          this.end = currentTime + PARTING;
          this.frame?.leave();
        } else if (this.frame && !this.rehearsal) this.frame.send(data[i]);
      }
    };
    if (!o.wasm) this.begin(o);
    // Offline there is no later: the first block is wanted as soon as this returns.
    else if (!o.live) this.begin(o, new WebAssembly.Module(o.wasm));
    else
      WebAssembly.compile(o.wasm).then(
        module => this.begin(o, module),
        () => this.begin(o),
      );
  }
  begin(o, module) {
    if (module) {
      try {
        this.frame = new BloodFrame(module, sampleRate, o);
        this.port.postMessage('blood');
      } catch {
        // another version, or no room for it: the same wires are to be had below
      }
    }
    this.frame ??= new Frame(sampleRate, { ...o, piano: o.first ? GRAND : REFINED });
    this.rehearsal = o.live ? new Rehearsal(this.frame) : null;
  }

  process(inputs, outputs) {
    if (currentTime >= this.end || (this.end < Infinity && (this.rehearsal || !this.frame))) {
      this.port.postMessage('ended');
      return false;
    }
    if (!this.frame) return true;
    if (!this.live) return this.render(outputs[0]);
    const began = Date.now();
    if (!this.rehearsal) this.render(outputs[0]);
    else if (this.rehearsal.step()) {
      this.rehearsal = null;
      this.port.postMessage('ready');
    }
    // The clock only counts whole milliseconds, but over some hundreds of blocks the sum of them is fair.
    this.spent += Date.now() - began;
    if (++this.blocks * outputs[0][0].length >= LOOK * sampleRate) {
      if (this.spent > LATE * LOOK * 1000) this.port.postMessage('late');
      this.spent = this.blocks = 0;
    }
    return true;
  }

  render([left, right]) {
    // Offline contexts can render faster than MessagePort can deliver. Read a preloaded timeline instead.
    let offset = 0;
    if (this.timeline) {
      while (this.next < this.timeline.length) {
        const item = this.timeline[this.next];
        const at = item.frame - currentFrame;
        if (at >= left.length) break;
        // Blood is told where in the block each thing happens. The other has its blocks cut up for it.
        if (at > offset && !this.frame.timed) {
          this.frame.render(left, right, offset, at);
          offset = at;
        }
        const batch = item.commands;
        for (let i = 0; i < batch.length; i++) this.frame.send(batch[i], Math.max(0, at));
        this.next++;
      }
    }
    this.frame.render(left, right, offset);
    if (this.frame.fault) throw new Error('The wires came apart'); // and the host goes back to the recordings
    return true;
  }
}
registerProcessor('physical-strings', StringProcessor);
