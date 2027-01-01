/** The wires again, worked out in WebAssembly: what physical/frame.js is, with the same way in and out, and some eight times as quick. The
    sums are in blood/strings; docs/strings/blood.md says how they become strings.wasm. This owns the one block of memory they are done in. */
import { TONES } from '../physical/tones.js';
import { PLACES } from './places.js';
import { LANES, ends, write } from './events.js';

const VERSION = 2;
const BLOCK = 4096; // the most samples it is ever asked for at once,
const ROWS = 128; // and the most that can happen in them
const NUMBERS = ['ring', 'dull', 'tilt', 'bend', 'comb', 'buzz', 'body', 'size', 'skin', 'drive', 'level'];
const PIANO = {
  ring: 1,
  dull: 0,
  tilt: 1e300,
  bend: 1,
  comb: 0,
  buzz: 0,
  body: 0.55,
  size: 1,
  skin: 1,
  drive: 1,
  level: 1,
};

export class BloodFrame {
  /** `module`: strings.wasm, compiled. Throws if it isn't the one this was written for: then there are the others.
      `bare`: exactly as in JavaScript, with nothing that has been added since. That is for the tests and the lab. */
  constructor(module, sr, { quality = 'high', seed = 4242, bare = false } = {}) {
    if (WebAssembly.Module.imports(module).length) throw new Error('strings.wasm wants something from outside');
    const wasm = (this.wasm = new WebAssembly.Instance(module).exports);
    wasm.__wasm_call_ctors?.();
    if (wasm.os_version() !== VERSION) throw new Error('strings.wasm is another version');
    const size = wasm.os_size();
    const room = bytes => {
      const at = wasm.blood_alloc(bytes, 16) >>> 0;
      if (!at) throw new Error('no room for the wires');
      return at;
    };
    this.state = room(size);
    new Uint8Array(wasm.memory.buffer, this.state, size).fill(0);
    this.size = { rows: ROWS * LANES, tones: TONES.length * NUMBERS.length, places: PLACES.length };
    this.at = {
      rows: room(this.size.rows * 8),
      tones: room(this.size.tones * 8),
      left: room(BLOCK * 4),
      right: room(BLOCK * 4),
      places: room(PLACES.length * 8),
    };
    this.waiting = 0; // rows written and not yet played
    this.lost = 0; // things asked for that there was no room for
    this.fault = false;
    this.timed = true; // send() wants to know where in the block
    this.look();
    if (wasm.os_init(this.state, sr, quality === 'low' ? 1 : 0, bare ? 1 : 0, seed) !== 0)
      throw new Error('not at this sample rate');
    TONES.forEach((tone, i) =>
      NUMBERS.forEach((key, k) => (this.tones[i * NUMBERS.length + k] = (tone || PIANO)[key])),
    );
    if (wasm.os_tones(this.state, this.at.tones, this.size.tones) !== 0)
      throw new Error('the instruments were refused');
    this.places.set(PLACES);
    if (wasm.os_places(this.state, this.at.places, this.size.places) !== 0) throw new Error('the places were refused');
  }
  /** Its memory, seen from here. Nothing in it asks for more once it is going, so this is done once; but if it ever did, the old views would be
      empty, and render() looks again. */
  look() {
    const { buffer } = this.wasm.memory;
    this.rows = new Float64Array(buffer, this.at.rows, this.size.rows);
    this.tones = new Float64Array(buffer, this.at.tones, this.size.tones);
    this.places = new Float64Array(buffer, this.at.places, this.size.places);
    this.left = new Float32Array(buffer, this.at.left, BLOCK);
    this.right = new Float32Array(buffer, this.at.right, BLOCK);
  }

  /** Something happens, `at` samples into the next block. They are kept in order, and all handed over at once. */
  send(e, at = 0) {
    if (this.waiting === ROWS && !this.squeeze(e)) return;
    if (write(this.rows, this.waiting, e, at)) this.waiting++;
  }
  /** Too much at once. What ends a sound goes in over what begins one. */
  squeeze(e) {
    this.lost++;
    if (!ends(e)) return false;
    for (let i = this.waiting - 1; i >= 0; i--) {
      if ([0, 1, 7, 8, 9, 11, 12, 13, 14, 15].includes(this.rows[i * LANES])) continue;
      this.rows.copyWithin(i * LANES, (i + 1) * LANES, this.waiting * LANES);
      this.waiting--;
      return true;
    }
    return false;
  }
  reset() {
    this.waiting = 0;
    this.send({ type: 'reset' });
  }
  leave() {
    this.send({ type: 'leave' });
  }

  render(left, right, start = 0, end = left.length) {
    const { wasm, at } = this;
    const n = Math.min(end - start, BLOCK);
    if (this.left.length === 0) this.look();
    const was = wasm.os_render(this.state, at.rows, this.waiting * LANES, at.left, n, at.right, n);
    this.waiting = 0;
    if (was !== 0) this.fault = true;
    if (this.left.length === 0) this.look();
    for (let i = 0; i < n; i++) {
      left[start + i] = this.left[i];
      right[start + i] = this.right[i];
    }
  }
  /** For the tools: see os_stat. */
  stat(which) {
    return this.wasm.os_stat(this.state, which);
  }
}
