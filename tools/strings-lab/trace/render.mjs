/** Plays a trace (record.js) through an engine, without a browser, as processor.js would: blocks of 128, each cut where something happens.
 *   node tools/strings-lab/trace/render.mjs out.wav [--trace gestures|busy|worst] [--with js|blood|bare] [--rate 48000] [--quality high|low]
 * An engine is anything with what frame.js has: send(command), render(left, right, start, end), fault. One that says it is `timed` is given
 * the block whole, and how far into it each thing happens: send(command, at). */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const BLOCK = 128;
const SILENCE = { type: 'reset' };

export const place = name => new URL(`./${name}.json`, import.meta.url);
/** By name: what is on disk, or what is only made when it is wanted. */
export const load = async name =>
  name === 'worst' ? (await import('./record.js')).worst() : JSON.parse(fs.readFileSync(place(name), 'utf8'));

/** The one in WebAssembly, whether it opens itself or wants to be handed its module. */
async function wasm(sr, options) {
  const engine = await import('../../../src/audio/blood/frame.js');
  if (engine.open) return engine.open(sr, options);
  const bytes = fs.readFileSync(new URL('../../../src/audio/blood/strings.wasm', import.meta.url));
  return new engine.BloodFrame(await WebAssembly.compile(bytes), sr, options);
}
/** Each opens one: (sampleRate, { quality, seed }) => a frame. To add an engine, add its line. */
export const ENGINES = {
  js: async (sr, options) => new (await import('../../../src/audio/physical/frame.js')).Frame(sr, options),
  blood: wasm,
  bare: (sr, options) => wasm(sr, { ...options, bare: true }), // the same, with nothing that JavaScript's hasn't got
};
export function open(name, sr = 48000, options = {}) {
  if (!Object.hasOwn(ENGINES, name)) throw new Error(`No engine called ${name}. There are ${Object.keys(ENGINES)}`);
  return ENGINES[name](sr, options);
}

/** Where tick t begins. Not at the beginning of a block, unless by luck: that is the worklet's hardest case. */
export const frameOf = (trace, sr, t) => Math.round((t * sr) / trace.rate);

/** { left, right, sr, fault, blocks }, and `blocks` is how many milliseconds each took. */
export function render(trace, frame, sr = 48000) {
  const length = frameOf(trace, sr, trace.ticks);
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  // the worklet hands over a block at a time, and so does this: an engine may not count on seeing the rest
  const l = new Float32Array(BLOCK);
  const r = new Float32Array(BLOCK);
  const blocks = new Float64Array(Math.ceil(length / BLOCK));
  const timeline = trace.events.map(([t, commands]) => ({ frame: frameOf(trace, sr, t), commands }));
  let next = 0;
  let fault = false;
  for (let at = 0, n = 0; at < length; at += BLOCK, n++) {
    const began = performance.now();
    let offset = 0;
    while (next < timeline.length && timeline[next].frame < at + BLOCK) {
      const due = timeline[next].frame - at;
      if (due > offset && !frame.timed) {
        frame.render(l, r, offset, due);
        offset = due;
      }
      const { commands } = timeline[next++];
      for (let i = 0; i < commands.length; i++) frame.send(commands[i], due);
    }
    frame.render(l, r, offset, BLOCK);
    blocks[n] = performance.now() - began;
    fault ||= !!frame.fault;
    const some = Math.min(BLOCK, length - at);
    left.set(some < BLOCK ? l.subarray(0, some) : l, at);
    right.set(some < BLOCK ? r.subarray(0, some) : r, at);
  }
  return { left, right, sr, fault, blocks };
}
/** The same again on the same engine, as a game after a game. */
export function again(trace, frame, sr) {
  frame.send(SILENCE);
  return render(trace, frame, sr);
}

/** Stereo, 32-bit float: what came out and not a rounding of it. */
export function wav({ left, right, sr }) {
  const out = Buffer.alloc(44 + 8 * left.length);
  const size = 8 * left.length;
  out.write('RIFF', 0);
  out.writeUInt32LE(36 + size, 4);
  out.write('WAVEfmt ', 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(3, 20); // float
  out.writeUInt16LE(2, 22);
  out.writeUInt32LE(sr, 24);
  out.writeUInt32LE(8 * sr, 28);
  out.writeUInt16LE(8, 32);
  out.writeUInt16LE(32, 34);
  out.write('data', 36);
  out.writeUInt32LE(size, 40);
  for (let i = 0; i < left.length; i++) {
    out.writeFloatLE(left[i], 44 + 8 * i);
    out.writeFloatLE(right[i], 48 + 8 * i);
  }
  return out;
}
/** Back again, from that or from the 16-bit files in audio/. */
export function readWav(file) {
  const b = fs.readFileSync(file);
  let at = 12;
  let format;
  while (at + 8 <= b.length) {
    const name = b.toString('latin1', at, at + 4);
    const size = b.readUInt32LE(at + 4);
    const from = at + 8;
    if (name === 'fmt ')
      format = { float: b.readUInt16LE(from) === 3, channels: b.readUInt16LE(from + 2), sr: b.readUInt32LE(from + 4) };
    if (name === 'data') {
      const { float, channels, sr } = format;
      const wide = float ? 4 : 2;
      const length = Math.floor(Math.min(size, b.length - from) / (wide * channels));
      const read = (i, c) => {
        const p = from + wide * (i * channels + c);
        return float ? b.readFloatLE(p) : b.readInt16LE(p) / 32768;
      };
      const channel = c => Float32Array.from({ length }, (_, i) => read(i, c));
      return { left: channel(0), right: channel(channels - 1), sr };
    }
    at = from + size + (size & 1);
  }
  throw new Error(`Nothing to hear in ${file}`);
}

/** --name value, and what it is if nobody says. */
export const asked = (name, otherwise) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? otherwise : process.argv[i + 1];
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = process.argv[2];
  if (!/\.wav$/.test(out || '')) throw new Error('Where to? The first word is the file: out.wav');
  const sr = Number(asked('rate', 48000));
  const trace = await load(asked('trace', 'gestures'));
  const sound = render(trace, await open(asked('with', 'js'), sr, { quality: asked('quality', 'high') }), sr);
  fs.writeFileSync(out, wav(sound));
  console.log(out, `${(sound.left.length / sr).toFixed(2)} s`, sound.fault ? 'FAULT' : '');
}
