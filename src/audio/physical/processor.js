import { StudyFrame } from './study.js';
import { Frame } from './frame.js';

class StringProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const Engine = options.processorOptions?.study ? StudyFrame : Frame;
    this.frame = new Engine(sampleRate, options.processorOptions);
    this.timeline = options.processorOptions?.timeline;
    this.next = 0;
    this.port.onmessage = ({ data }) => {
      for (let i = 0; i < data.length; i++) this.frame.send(data[i]);
    };
  }

  process(inputs, outputs) {
    const left = outputs[0][0],
      right = outputs[0][1];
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
    return true;
  }
}
registerProcessor('physical-strings', StringProcessor);
