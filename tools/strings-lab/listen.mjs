/* Two ways of working out the same wires, as loud as each other and with no names on them, for somebody to choose between:
 *   node tools/strings-lab/listen.mjs <folder> [--wave 9] [--seconds 12] [--ways bare,blood] [--pairs 6]
 * The wires of a run of play from that wave, alone. In each pair the first is one way and the second the other, by the toss of a coin;
 * answers.txt says which was which, so don't open it until you have written yours down. both.wav is the two with their names on: the first
 * as it was, then the second. `ways`: js, bare (Blood, nothing added), blood (as the game has it). Needs no browser. */
import fs from 'node:fs';
import path from 'node:path';
import { measure } from '../../src/dev/level.js';
import { placeOf } from '../../src/audio/blood/places.js';
import { areaOf } from '../../src/sim/waves.js';
import { instrumentAt } from '../../src/shared/tour.js';
import { capture } from './replay.js';
import { asked, open, wav } from './trace/render.mjs';

const SR = 48000;
const LOUD = -23; // LUFS, all of them
const to = process.argv[2];
if (!to || to.startsWith('--')) throw Error('Where to? The first word is a folder');
const wave = Number(asked('wave', 9));
const seconds = Number(asked('seconds', 12));
const pairs = Number(asked('pairs', 6));
const ways = asked('ways', 'bare,blood').split(',');

const { timeline } = capture({ seed: 7, skill: 0.85, wave });
const where = [
  { type: 'tone', n: instrumentAt(wave + 1) },
  { type: 'place', n: placeOf(areaOf({}, wave + 1)) },
];
/** From `from` seconds into the play, with two before it that nobody hears, so that it begins among things already ringing. */
async function play(way, from) {
  const frame = await open(way, SR);
  const n = Math.ceil(((seconds + 2) * SR) / 128) * 128;
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  where.forEach(e => frame.send(e));
  const start = Math.round((from * SR) / 128) * 128;
  let next = timeline.findIndex(e => e.frame >= start);
  for (let i = 0; i < n; i += 128) {
    for (; next < timeline.length && timeline[next].frame < start + i + 128; next++)
      for (const e of timeline[next].commands) frame.send(e);
    frame.render(left.subarray(i, i + 128), right.subarray(i, i + 128));
  }
  if (frame.fault) throw Error(`${way} came apart`);
  const ears = [left.slice(2 * SR), right.slice(2 * SR)];
  const by = 10 ** ((LOUD - measure(ears).lufs) / 20);
  const fade = 0.05 * SR;
  for (const ear of ears)
    for (let i = 0; i < ear.length; i++) ear[i] *= by * Math.min(1, i / fade, (ear.length - i) / fade);
  return { left: ears[0], right: ears[1], sr: SR };
}

fs.mkdirSync(to, { recursive: true });
const long = timeline.at(-1).frame / SR;
const answers = [];
for (let k = 0; k < pairs; k++) {
  const from = ((k + 0.5) / pairs) * Math.max(0, Math.min(long - seconds - 2, 120));
  const order = Math.random() < 0.5 ? ways : [...ways].reverse();
  for (const [i, way] of order.entries())
    fs.writeFileSync(path.join(to, `${k + 1}${'ab'[i]}.wav`), wav(await play(way, from)));
  answers.push(`${k + 1}: a is ${order[0]}, b is ${order[1]}`);
  if (k) continue;
  const [a, b] = [await play(ways[0], from), await play(ways[1], from)];
  const join = ear => Float32Array.from([...a[ear], ...new Float32Array(SR / 2), ...b[ear]]);
  fs.writeFileSync(path.join(to, 'both.wav'), wav({ left: join('left'), right: join('right'), sr: SR }));
}
fs.writeFileSync(path.join(to, 'answers.txt'), answers.join('\n') + '\n');
console.log(
  `${pairs} pairs of ${seconds} s from wave ${wave + 1}, ${ways.join(' against ')}, all at ${LOUD} LUFS, in ${to}`,
);
