/* What may lean on what (docs/architecture.md): that no file needs itself in a roundabout way, and that each side of the game leans only where it may.
   node tests/rules/leaning.mjs */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../../src/', import.meta.url));
/** Besides itself. `main.js` joins them all, and may lean on anything. */
const MAY = {
  shared: [],
  sim: ['shared'],
  view: ['shared', 'sim/tuning.js'],
  audio: ['shared', 'sim/tuning.js'],
  ui: ['shared', 'sim/tuning.js'],
  game: ['shared', 'sim', 'view', 'audio', 'ui'],
};

const files = fs
  .readdirSync(SRC, { recursive: true })
  .map(name => name.split(path.sep).join('/'))
  .filter(name => name.endsWith('.js'));
const leans = new Map(files.map(name => [name, needs(name)]));

/** Every file of ours that one names in an import, whether it asks at once or later. */
function needs(name) {
  const code = fs.readFileSync(SRC + name, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
  const at = path.posix.dirname(name);
  const now = [...code.matchAll(/^(?:import|export)\b[^;]*?\bfrom '(\.[^']+)'|^import '(\.[^']+)'/gm)];
  const later = [...code.matchAll(/\bimport\('(\.[^']+)'\)/g)];
  return [...now, ...later].map(m => path.posix.join(at, m[1] || m[2])).filter(to => files.includes(to));
}

/** The picture of a thing may read the size and the shape of that same thing, so that the two can't disagree. */
const pictures = (name, to) =>
  (name.startsWith('view/places/') && to.startsWith('sim/places/')) ||
  (name.startsWith('view/characters/') && to.startsWith('sim/enemies/'));
/** And these read one fact or two that are kept in the rules, where they are used. Think twice before you add to them. */
const READS = [
  'view/characters/index.js > sim/places/bodies.js',
  'view/effects/charms.js > sim/charms.js',
  'view/effects/trap-plan.js > sim/strings/spaces.js',
  'view/effects/trap-plan.js > sim/strings/weapon.js',
  'ui/index.js > sim/etudes/index.js',
  'ui/hud/etude.js > sim/etudes/index.js',
  'ui/menus/etudes.js > sim/etudes/index.js',
];

const astray = [];
for (const [name, all] of leans) {
  const [side, within] = name.split('/');
  if (!within || side === 'dev') continue;
  assert.ok(MAY[side], `${side}/ is new: say in this test what it may lean on`);
  const open = [side, ...MAY[side]];
  for (const to of all) {
    const allowed = open.some(place => to === place || to.startsWith(place + '/'));
    if (!allowed && !pictures(name, to) && !READS.includes(`${name} > ${to}`)) astray.push(`${name} > ${to}`);
  }
}
assert.deepEqual(astray, [], 'each side leans only where it may');
const stale = READS.filter(line => {
  const [name, to] = line.split(' > ');
  return !leans.get(name)?.includes(to);
});
assert.deepEqual(stale, [], 'and no leave is kept that nobody takes');
console.log(`PASS ${files.length} files, each leaning only where it may`);

const done = new Set();
/** The way round from this file back to itself, if there is one. */
function circle(name, way = []) {
  if (way.includes(name)) return [...way.slice(way.indexOf(name)), name].join(' > ');
  if (done.has(name)) return null;
  for (const to of leans.get(name)) {
    const found = circle(to, [...way, name]);
    if (found) return found;
  }
  done.add(name);
  return null;
}
for (const name of files) assert.equal(circle(name), null, 'no file needs itself in a roundabout way');
console.log('PASS and none of them in a circle');
