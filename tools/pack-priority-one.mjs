// node tools/pack-priority-one.mjs /private/game.osp /private/crack-1-3.wav ...
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { prepareTake, rate } from '../src/dev/prepare-take.js';
import { TAKE_LIMITS } from '../src/audio/priority-one.js';

const root = realpathSync(new URL('../', import.meta.url));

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
  return Float32Array.from({ length: raw.length / 4 }, (_, i) => raw.readFloatLE(i * 4));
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
    const { samples, actual, target } = prepareTake(decode(path), name);
    console.log(`${name}  ${samples.length} frames  ${actual.toFixed(1)} LUFS (target ${target.toFixed(1)})`);
    entries.push({ name, frames: samples.length });
    const pcm = Buffer.alloc(2 * samples.length);
    for (let i = 0; i < samples.length; i++) pcm.writeInt16LE(samples[i] * 32768, 2 * i);
    return pcm;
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
