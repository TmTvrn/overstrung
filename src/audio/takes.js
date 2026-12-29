/** Recorded takes: a few one-shots that somebody may have recorded, tried out in place of the made ones (docs/recorded-takes.md).
    How many of each the game has room for; fewer will do. */
export const TAKE_LIMITS = Object.freeze({ crack: 2, gears: 2, slab: 1, clunk: 1, snip: 3, blades: 2 });

/** What an engine has been given to play instead of its own, and which take is next. The made sounds are shared and stay as they are. */
export class Takes {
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

/** OSP1: UTF-8 directory followed by raw mono PCM, all numbers little endian.
 * Validate the entire directory before allocating any audio buffers. */
export function decodePack(arrayBuffer, ctx) {
  const data = new DataView(arrayBuffer);
  if (data.byteLength < 8 || data.byteLength >= 1_000_000 || data.getUint32(0) !== 0x4f535031)
    throw new Error('Invalid OSP1 header or pack size');
  const length = data.getUint32(4, true);
  let offset = 8 + length;
  if (offset > data.byteLength) throw new Error('Truncated OSP1 directory');
  const json = new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(arrayBuffer, 8, length));
  const entries = JSON.parse(json);
  if (!Array.isArray(entries) || !entries.length) throw new Error('Expected an OSP1 take list');

  const counts = {};
  let end = offset;
  for (const entry of entries) {
    const { name, frames } = entry ?? {};
    if (typeof name !== 'string' || !Object.hasOwn(TAKE_LIMITS, name)) throw new Error('Unknown OSP1 effect');
    counts[name] = (counts[name] || 0) + 1;
    if (counts[name] > TAKE_LIMITS[name]) throw new Error('Too many OSP1 takes for ' + name);
    if (!Number.isSafeInteger(frames) || frames < 1) throw new Error('Invalid OSP1 frame count');
    end += 2 * frames;
  }
  if (end !== data.byteLength) throw new Error('Incorrect OSP1 PCM length');

  const bank = {};
  for (const { name, frames } of entries) {
    // Web Audio resamples on playback. The tools' paper context only supplies AudioBuffer.
    const buffer = ctx.createBuffer
      ? ctx.createBuffer(1, frames, 48000)
      : new AudioBuffer({ numberOfChannels: 1, length: frames, sampleRate: 48000 });
    const out = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++, offset += 2) out[i] = data.getInt16(offset, true) / 32768;
    (bank[name] ||= []).push(buffer);
  }
  return bank;
}
