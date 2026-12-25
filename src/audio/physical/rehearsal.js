/** A few seconds of playing that nobody hears. The first notes any program plays are its slowest, while the browser is still learning
 * it, and those would be the ones to stumble. So every gesture is gone through first, a quarter of a block at a time, and then forgotten. */
const LONG = 640; // blocks: not quite two seconds
const SLICE = 32; // samples worked out in each
const NOTES = [38, 50, 65, 81]; // wound and plain, long and short
const GESTURES = [
  'open',
  'bite',
  'twang',
  'hold',
  'hold',
  'catch',
  'hold',
  'loose',
  'pluck',
  'loose',
  'cut',
  'open',
  'loose',
  'strum',
  'sing',
  'gone',
];
const APART = 3; // how many gestures each wire is behind the last, so that every kind is heard over every other

export class Rehearsal {
  constructor(frame) {
    this.frame = frame;
    this.left = new Float32Array(SLICE);
    this.right = new Float32Array(SLICE);
    this.block = 0;
  }
  /** One block's worth. True when it is over, with the frame as it was before it began. */
  step() {
    const { frame, block } = this;
    if (block % 2 === 0) this.play((block / 2) % NOTES.length, Math.floor(block / 2 / NOTES.length));
    frame.render(this.left, this.right, 0, SLICE);
    if (++this.block < LONG) return false;
    frame.reset();
    return true;
  }
  /** The next thing that happens to one of the wires. Each round of gestures is a new wire's whole life. */
  play(which, turn) {
    const step = turn + which * APART;
    const round = Math.floor(step / GESTURES.length);
    this.frame.send({
      type: GESTURES[step % GESTURES.length],
      id: -1 - which - NOTES.length * round,
      key: step,
      wear: (turn % 3) / 3,
      note: NOTES[which],
      pan: (which - 1.5) / 3,
      u: 0.2 + 0.05 * (turn % 12),
      draw: (turn % 5) / 5,
      power: 1 - (turn % 3) / 3,
      speed: 4 + (turn % 12),
      amp: 0.5,
      heavy: turn % 2 === 0,
      count: 1,
    });
  }
}
