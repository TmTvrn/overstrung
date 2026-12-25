// node tools/pack-priority-one.mjs /private/game.osp /private/crack-1-3.wav ...
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { measure } from '../src/audio/physical/lab/level.js';
import { MANIFEST } from '../src/audio/synthesis/manifest.js';
import { TAKE_LIMITS } from '../src/audio/priority-one.js';

const root = realpathSync(new URL('../', import.meta.url));
const rate = 48000;

function outside(path) {
  const rel = relative(root, resolve(path));
  if (rel !== '..' && !rel.startsWith('..' + sep)) throw Error('Keep takes and packs outside the repository');
  return path;
}

function decode(path) {
  const stat = statSync(path);
  if (!stat.isFile() || stat.size > 8000000) throw Error('Expected a small WAV file');
  const input = readFileSync(path);
  if (input.toString('latin1', 0, 4) !== 'RIFF' || input.readUInt32LE(4) !== input.length - 8)
    throw Error('Invalid or incomplete WAV');
  const raw = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-xerror', '-f', 'wav', '-i', 'pipe:0', '-ac', '1', '-ar', String(rate), '-f', 'f32le', 'pipe:1'],
    { input, maxBuffer: 4 * rate * 5, timeout: 10000 },
  );
  const x = Float32Array.from({ length: raw.length / 4 }, (_, i) => raw.readFloatLE(i * 4));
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

function level(x, name) {
  const [reference] = MANIFEST.find(part => part.group === name).make(rate);
  const target = loudness(reference);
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
      console.log(`${name}  ${x.length} frames  ${actual.toFixed(1)} LUFS (target ${target.toFixed(1)})`);
      const pcm = Buffer.alloc(2 * x.length);
      for (let i = 0; i < x.length; i++) pcm.writeInt16LE(Math.round(out[i] * 32768), 2 * i);
      return pcm;
    }
    gain *= 10 ** ((target - actual) / 20);
  }
  throw Error('Cannot match loudness safely');
}

function pack(output, ...files) {
  if (!files.length || !output.endsWith('.osp'))
    throw Error('Usage: node tools/pack-priority-one.mjs output.osp name-round-take.wav ...');
  const destination = outside(join(realpathSync(dirname(outside(output))), basename(output)));
  const entries = [];
  const seen = new Set();
  const chunks = files.map(file => {
    const filename = basename(file);
    const name = /^([a-z]+)-[12]-[1-9]\d*\.wav$/.exec(filename)?.[1];
    if (!Object.hasOwn(TAKE_LIMITS, name) || entries.filter(e => e.name === name).length >= TAKE_LIMITS[name])
      throw Error(`Invalid or excess P1 take: ${filename}`);
    const path = outside(realpathSync(outside(file)));
    if (seen.has(filename) || seen.has(path)) throw Error(`Duplicate take: ${filename}`);
    seen.add(filename);
    seen.add(path);
    const clip = decode(path);
    entries.push({ name, frames: clip.length });
    return level(clip, name);
  });
  const index = Buffer.from(JSON.stringify(entries));
  const header = Buffer.alloc(8);
  header.write('OSP1');
  header.writeUInt32LE(index.length, 4);
  const data = Buffer.concat([header, index, ...chunks]);
  if (data.length >= 1000000) throw Error(`Pack is ${data.length} bytes, must be under 1 MB`);
  writeFileSync(destination, data, { flag: 'wx', mode: 0o600 });
  console.log(`Wrote ${data.length} bytes to ${destination}`);
}

try {
  pack(...process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
