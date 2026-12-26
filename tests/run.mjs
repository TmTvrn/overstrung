/** Runs the tests, several at a time. With no names, all of them.
 *  node tests/run.mjs [replay|rules|creatures|sound|page|a file's name ...]
 * What opens a browser goes one at a time, after the rest: two at once would each be playing at half speed. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GROUPS = ['replay', 'rules', 'creatures', 'sound', 'page'];
const all = GROUPS.flatMap(group =>
  fs
    .readdirSync(path.join(HERE, group))
    .filter(file => file.endsWith('.mjs'))
    .map(file => ({ group, name: `${group}/${file.slice(0, -4)}`, file: path.join(HERE, group, file) })),
);
const asked = process.argv.slice(2);
const wanted = all.filter(
  t => !asked.length || asked.some(a => a === t.group || a === t.name || a === t.name.split('/')[1]),
);
const strangers = asked.filter(a => !all.some(t => a === t.group || a === t.name || a === t.name.split('/')[1]));
if (strangers.length || !wanted.length) {
  console.error(
    `No test called ${strangers.join(', ')}. There are ${GROUPS.join(', ')}, and: ${all.map(t => t.name).join(' ')}`,
  );
  process.exit(1);
}

const failed = [];
function run(test) {
  const start = Date.now();
  const child = spawn(process.execPath, [test.file], { stdio: ['ignore', 'pipe', 'pipe'] });
  let said = '';
  child.stdout.on('data', d => (said += d));
  child.stderr.on('data', d => (said += d));
  return new Promise(done =>
    child.on('close', code => {
      if (code) failed.push(test.name);
      console.log(`${code ? 'FAIL' : 'ok  '} ${test.name.padEnd(26)} ${((Date.now() - start) / 1000).toFixed(1)} s`);
      if (code) console.log(said.trimEnd());
      done();
    }),
  );
}
async function each(tests, atOnce) {
  const queue = [...tests];
  await Promise.all(
    Array.from({ length: atOnce }, async () => {
      while (queue.length) await run(queue.shift());
    }),
  );
}
await each(
  wanted.filter(t => t.group !== 'page'),
  Math.max(1, Math.min(4, os.availableParallelism() - 1)),
);
await each(
  wanted.filter(t => t.group === 'page'),
  1,
);
console.log(failed.length ? `\nFAILED: ${failed.join(', ')}` : `\nAll ${wanted.length} passed`);
process.exitCode = failed.length ? 1 : 0;
