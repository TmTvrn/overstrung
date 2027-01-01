/* The same few seconds of playing, through every engine there is for the wires: node tests/sound/trace.mjs
   What is played is in tools/strings-lab/trace: a slow draw, a hold, a slide, three things caught, a throw, the wire taken again while it
   rings, a shot batted off it, a trap closing, and the scissors. Nobody listens to it here. It is measured. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { report } from '../kit/report.mjs';
import { jump, partsOf, residual } from '../../tools/strings-lab/trace/compare.mjs';
import { again, load, open, render } from '../../tools/strings-lab/trace/render.mjs';

/** What the instrument sounded like when this was written down. Meant to change it? Then put the new one here, and listen first. It
 * changes too when the trace is written again. */
const AS_IT_WAS = '19edfc72fe71d861';
/** How far under the sound the difference between two engines may lie, in dB. An error of one part in 10^9 in every sine leaves about
 * -70 in the worst gesture, and doing the sines in single precision leaves -17 in the cut. */
const AGREE = -120;
/** The furthest from one sample to the next, and about half as much again as it is now. Steel parting is meant to be steep: 0.105. */
const STEEP = {
  ...{ creep: 0.01, hold: 0.01, slide: 0.01, catch: 0.035, release: 0.06, again: 0.04, bat: 0.06, strings: 0.015 },
  ...{ chord: 0.05, cut: 0.16, leave: 0.005, before: 0.16, busy: 0.16 },
};
const SILENT = 1e-4; // at the very end, -80 dB

const { ok, end } = report();
const gestures = await load('gestures');
const busy = await load('busy');

/** To a millionth, so that the last bit of somebody else's sine is nothing to it. */
function hash({ left, right }) {
  const all = new Int32Array(left.length + right.length);
  left.forEach((x, i) => (all[i] = Math.round(x * 1e6)));
  right.forEach((x, i) => (all[left.length + i] = Math.round(x * 1e6)));
  return createHash('sha256').update(all).digest('hex').slice(0, 16);
}
const sane = ({ left, right, fault }) => !fault && left.every(Number.isFinite) && right.every(Number.isFinite);
/** What can be asked of an engine by itself. */
function sound(name, trace, heard) {
  ok(`${name}, ${trace.name} at ${heard.sr}: nothing came apart`, sane(heard));
  const steps = partsOf(trace, heard.sr).map(([part, from, to]) => [part, jump(heard, from, to)]);
  const steep = steps.filter(([part, { most }]) => most > STEEP[part]);
  const said = steep.map(([part, { most, at }]) => `${part} ${most.toFixed(3)} at ${at.toFixed(4)} s`);
  ok(`${name}, ${trace.name} at ${heard.sr}: and nothing clicks`, !steep.length, said.join(', '));
  if (trace === gestures) {
    const from = Math.round(heard.left.length - 0.2 * heard.sr);
    const left = Math.max(
      ...[heard.left, heard.right].map(x => x.subarray(from).reduce((m, v) => Math.max(m, Math.abs(v)), 0)),
    );
    ok(`${name}, ${trace.name} at ${heard.sr}: and it is quiet when it is over`, left < SILENT, left.toExponential(1));
  }
  return heard;
}

// 1. The one that is written down is the one that the rules make.
{
  const record = fileURLToPath(new URL('../../tools/strings-lab/trace/record.js', import.meta.url));
  let said = '';
  try {
    said = execFileSync(process.execPath, [record, '--check', 'gestures'], { encoding: 'utf8' });
  } catch (error) {
    said = `${error.stdout}${error.stderr}If the rules, or what is sung, were meant to change, run tools/strings-lab/trace/record.js and see AS_IT_WAS`;
  }
  ok('the trace is what the rules make of it', /the same bytes/.test(said) && !/CHANGED/.test(said), said.trim());
}

// 2. The engine in JavaScript, which the others are held to.
const frame = await open('js');
const first = sound('js', gestures, render(gestures, frame));
const was = hash(first);
ok('js: the same again, on the same frame', hash(again(gestures, frame, 48000)) === was);
ok('js: and as it was', was === AS_IT_WAS, was);
sound('js', gestures, render(gestures, await open('js', 44100), 44100));
const crowd = sound('js', busy, render(busy, await open('js')));

// 3. The one in WebAssembly, where there is one: bare, it is the same instrument, and as the game plays it, it is at least a sane one.
if (fs.existsSync(new URL('../../src/audio/blood/strings.wasm', import.meta.url))) {
  const other = await open('bare');
  const heard = sound('blood, bare', gestures, render(gestures, other));
  for (const [part, from, to] of partsOf(gestures, 48000)) {
    const left = residual(first, heard, from, to);
    ok(`blood, bare, agrees with js: ${part}`, left < AGREE, `${left.toFixed(0)} dB`);
  }
  ok('blood, bare: the same again, on the same frame', hash(again(gestures, other, 48000)) === hash(heard));
  const left = residual(crowd, sound('blood, bare', busy, render(busy, await open('bare'))));
  ok('blood, bare, agrees with js when it is busy', left < AGREE, `${left.toFixed(0)} dB`);
  sound('blood', gestures, render(gestures, await open('blood')));
  sound('blood', gestures, render(gestures, await open('blood', 44100), 44100));
  sound('blood', busy, render(busy, await open('blood')));
} else console.log('--   no strings.wasm, so there is nothing to hold up against it');

end();
