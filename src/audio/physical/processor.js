/** The wires, on the audio thread. Told what happened as an array of commands, live through its port or, offline, all at once beforehand.
 * Live it also says three things back: 'ready' once it has rehearsed, 'late' if this machine can't keep up with it, and 'ended'. */
import { Frame } from './frame.js';
import { GRAND, REFINED } from './wire.js';
import { Rehearsal } from './rehearsal.js';

const LOOK = 2; // seconds between one look at the clock and the next
const LATE = 0.6; // share of its time it may take, all told, before that is too much
const PARTING = 0.5; // seconds to ring out in when it is no longer wanted

class StringProcessor extends AudioWorkletProcessor {
  constructor({ processorOptions: o = {} }) {
    super();
    this.frame = new Frame(sampleRate, { ...o, piano: o.first ? GRAND : REFINED });
    this.timeline = o.timeline;
    this.next = 0;
    this.live = !!o.live;
    this.rehearsal = o.live ? new Rehearsal(this.frame) : null;
    this.end = Infinity;
    this.spent = 0; // milliseconds of work since the last look,
    this.blocks = 0; // and in how many blocks
    this.port.onmessage = ({ data }) => {
      for (let i = 0; i < data.length; i++) {
        if (data[i].type === 'end') {
          this.end = currentTime + PARTING;
          this.frame.leave();
        } else if (!this.rehearsal) this.frame.send(data[i]);
      }
    };
  }

  process(inputs, outputs) {
    if (currentTime >= this.end || (this.rehearsal && this.end < Infinity)) {
      this.port.postMessage('ended');
      return false;
    }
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
        if (at > offset) {
          this.frame.render(left, right, offset, at);
          offset = at;
        }
        const batch = item.commands;
        for (let i = 0; i < batch.length; i++) this.frame.send(batch[i]);
        this.next++;
      }
    }
    this.frame.render(left, right, offset);
    if (this.frame.fault) throw new Error('The wires came apart'); // and the host goes back to the recordings
    return true;
  }
}
registerProcessor('physical-strings', StringProcessor);
