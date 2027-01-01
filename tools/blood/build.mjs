/** Turns blood/strings into src/audio/blood/strings.wasm. The game never needs this: what it makes is kept in the repository.
 *    node tools/blood/build.mjs            make it, and note down what it was made from
 *    node tools/blood/build.mjs --check    make it again somewhere else, and say whether it comes out the same
 *    node tools/blood/build.mjs --fetch    first put the pinned compiler in ~/.cache/overstrung, if it isn't there
 * The compiler is the one in toolchain.json and no other: `blood` on the PATH, or $BLOOD_BIN. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PIN = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/blood/toolchain.json'), 'utf8'));
const SOURCES = path.join(ROOT, 'blood/strings');
const OUT = path.join(ROOT, 'src/audio/blood/strings.wasm');
const NOTE = path.join(ROOT, 'src/audio/blood/strings.json');
const CACHE = path.join(os.homedir(), '.cache/overstrung', PIN.compiler.split(' ')[1]);
const ask = word => process.argv.includes(`--${word}`);
const sum = bytes => createHash('sha256').update(bytes).digest('hex');

/** All of the sources as one number, so that the test can tell when they have been changed and not built. */
export function fingerprint() {
  const files = fs.readdirSync(SOURCES).filter(f => f.endsWith('.blood'));
  const all = files.sort().map(f => `${f}\n${fs.readFileSync(path.join(SOURCES, f), 'utf8').replaceAll('\r\n', '\n')}`);
  return sum(all.join('\n'));
}

async function fetchCompiler() {
  if (fs.existsSync(path.join(CACHE, 'blood'))) return;
  const host = { 'linux-x64': 'linux-x86_64', 'linux-arm64': 'linux-arm64', 'darwin-arm64': 'macos-arm64' }[
    `${process.platform}-${process.arch}`
  ];
  const name = `blood-${PIN.compiler.split(' ')[1]}-${host}.tar.gz`;
  if (!PIN.sha256[name]) throw Error(`There is no pinned compiler for ${process.platform} ${process.arch}`);
  const answer = await fetch(`${PIN.source.replace('/tag/', '/download/')}/${name}`);
  if (!answer.ok) throw Error(`${name}: ${answer.status}`);
  const bytes = Buffer.from(await answer.arrayBuffer());
  if (sum(bytes) !== PIN.sha256[name]) throw Error(`${name} is not the one that was pinned`);
  const at = `${CACHE}.part`;
  fs.rmSync(at, { recursive: true, force: true });
  fs.mkdirSync(at, { recursive: true });
  execFileSync('tar', ['xzf', '-', '-C', at], { input: bytes });
  fs.renameSync(at, CACHE);
}

function compiler() {
  const tried = [
    process.env.BLOOD_BIN,
    path.join(CACHE, 'blood'),
    ...process.env.PATH.split(':').map(d => `${d}/blood`),
  ];
  for (const bin of tried) {
    if (!bin || !fs.existsSync(bin)) continue;
    const version = execFileSync(bin, ['--version'], { encoding: 'utf8' }).trim();
    if (version === PIN.compiler) return fs.realpathSync(bin);
  }
  throw Error(`Wanted: ${PIN.compiler}. Try --fetch, or put it on the PATH`);
}

function build() {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'overstrung-blood-'));
  try {
    const out = path.join(work, 'strings.wasm');
    const to = ['--target', 'wasm32-unknown-unknown', '--emit', 'cdylib', '--release'];
    execFileSync(compiler(), ['--db', path.join(work, 'store'), 'build', 'strings', ...to, '-o', out], {
      cwd: SOURCES,
      env: { ...process.env, BLOOD_OFFLINE: '1' },
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    return fs.readFileSync(out);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (ask('fetch')) await fetchCompiler();
  const wasm = build();
  const note = { compiler: PIN.compiler, sources: fingerprint(), bytes: wasm.length, sha256: sum(wasm) };
  if (ask('check')) {
    const kept = JSON.parse(fs.readFileSync(NOTE, 'utf8'));
    const same = kept.sha256 === note.sha256 && sum(fs.readFileSync(OUT)) === note.sha256;
    console.log(
      same ? `The same, byte for byte: ${note.sha256}` : `NOT the same\nkept  ${kept.sha256}\nbuilt ${note.sha256}`,
    );
    process.exitCode = same ? 0 : 1;
  } else {
    fs.writeFileSync(OUT, wasm);
    fs.writeFileSync(NOTE, `${JSON.stringify(note, null, 2)}\n`);
    console.log(`${path.relative(ROOT, OUT)}: ${wasm.length} bytes, ${note.sha256}`);
  }
}
