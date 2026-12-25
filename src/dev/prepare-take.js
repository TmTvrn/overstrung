/** Shared by the private listening page and OSP1 packer. Input is decoded mono at 48 kHz. */
import { measure } from '../audio/physical/lab/level.js';
import { MANIFEST } from '../audio/synthesis/manifest.js';

export const rate = 48000;
export const targetFor = name => MANIFEST.find(part => part.group === name).make(rate)[0];

function trim(x) {
  if (x.length > 5 * rate) throw Error('Expected at most five seconds of audio');
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  if (!Number.isFinite(peak) || peak < 0.0001) throw Error('Silent or invalid take');

  // Keep 3 ms before the first -34 dB attack and 15 ms after the -60 dB tail.
  const first = x.findIndex(v => Math.abs(v) >= peak * 0.02);
  const last = x.findLastIndex(v => Math.abs(v) >= peak * 0.001);
  const clip = x.subarray(Math.max(0, first - 144), last + 721);
  if (clip.length < 480) throw Error('Less than 10 ms of usable audio');
  for (let i = 0; i < clip.length; i++) clip[i] *= Math.min(1, i / 48, (clip.length - 1 - i) / 384);
  return clip;
}

// Use dual mono measurements, padding only clips shorter than one 400 ms gate.
function loudness(x) {
  const padded = new Float32Array(Math.max(x.length, 19200));
  padded.set(x);
  return measure([padded, padded]).lufs;
}

/** Consumes the input array. Round to OSP1 precision for the preview too. */
export function prepareTake(samples, name) {
  const x = trim(samples);
  const target = loudness(targetFor(name));
  const out = new Float32Array(x.length);
  const envelope = new Float32Array(x.length);
  let gain = 10 ** ((target - loudness(x)) / 20);
  // Catch peaks before quantization with 2 ms attack and 30 ms release.
  const attack = Math.exp(-1 / 96);
  const release = Math.exp(-1 / 1440);
  let peak = 0;
  for (let i = x.length - 1; i >= 0; i--) envelope[i] = peak = Math.max(Math.abs(x[i]), peak * attack);
  peak = 0;
  for (let i = 0; i < x.length; i++) envelope[i] = peak = Math.max(envelope[i], peak * release);
  for (let pass = 0; pass < 12; pass++) {
    for (let i = 0; i < x.length; i++) out[i] = x[i] * Math.min(gain, 0.98 / envelope[i]);
    const actual = loudness(out);
    if (Math.abs(actual - target) < 0.2) {
      for (let i = 0; i < out.length; i++) out[i] = Math.round(out[i] * 32768) / 32768;
      return { samples: out, actual, target };
    }
    gain *= 10 ** ((target - actual) / 20);
  }
  throw Error('Cannot match loudness safely');
}
