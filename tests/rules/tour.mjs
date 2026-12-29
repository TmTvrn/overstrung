/* Five instruments, one box of parts: nobody has used a name that somebody else had already, and every encounter names only what exists. */
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { ENEMIES } from '../../src/sim/enemies/registry.js';
import { createWorld } from '../../src/sim/index.js';
import { INSTRUMENTS, STOP_LENGTH, TOUR } from '../../src/shared/tour.js';
import { ABROAD } from '../../src/ui/instruments/index.js';
import { ukulele as ukuleleSound } from '../../src/audio/instruments/ukulele.js';
import { shamisen as shamisenSound } from '../../src/audio/instruments/shamisen.js';
import { hollow as hollowSound } from '../../src/audio/instruments/hollow.js';
import { fiddle as fiddleSound } from '../../src/audio/instruments/fiddle.js';

// The page finds three.js by a name; here it has to be shown where.
const vendor = new URL('../../vendor/', import.meta.url).href;
const found = name =>
  name === 'three' ? vendor + 'three.module.min.js' : name.replace(/^three\/addons\//, vendor + 'addons/');
registerHooks({ resolve: (name, at, next) => next(found(name), at) });
const { piano: pianoView } = await import('../../src/view/instruments/piano.js');
const { ukulele: ukuleleView } = await import('../../src/view/instruments/ukulele.js');
const { shamisen: shamisenView } = await import('../../src/view/instruments/shamisen.js');
const { hollow: hollowView } = await import('../../src/view/instruments/hollow.js');
const { fiddle: fiddleView } = await import('../../src/view/instruments/fiddle.js');
const { EVENT_EFFECTS } = await import('../../src/view/effects/event-effects.js');

createWorld({}); // fills in the registry
const alone = (what, tables) => {
  const seen = new Set();
  for (const table of tables)
    for (const name of Object.keys(table || {})) {
      assert(!seen.has(name), `two of them have ${what} called ${name}`);
      seen.add(name);
    }
  return seen;
};
const VIEWS = [pianoView, ukuleleView, shamisenView, hollowView, fiddleView];
const roles = alone(
  'somebody',
  VIEWS.map(v => v.roles),
);
for (const part of ['looks', 'breakups', 'deaths', 'plights', 'stage', 'effects', 'ammo', 'oddments'])
  alone(
    part,
    VIEWS.map(v => v[part]),
  );
alone(
  'ammo',
  VIEWS.flatMap(v => [v.ammo, v.oddments]),
);
for (const part of ['hints', 'stages', 'ammo'])
  alone(
    part,
    ABROAD.map(w => w[part]),
  );
const lessons = ABROAD.flatMap(w => w.lessons.map(l => l.name));
assert.equal(new Set(lessons).size, lessons.length, 'a lesson is taught twice');
for (const w of ABROAD) for (const l of w.lessons) assert(w.hints[l.name], `nothing is said for ${l.name}`);
const sounds = [ukuleleSound, shamisenSound, hollowSound, fiddleSound];
for (const part of Object.keys(ukuleleSound))
  if (part !== 'score' && typeof ukuleleSound[part] === 'object' && !Array.isArray(ukuleleSound[part]))
    alone(
      part,
      sounds.map(s => s[part]),
    );
for (const kind of roles) assert(ENEMIES[kind], `${kind} has a face and no rules`);
assert(EVENT_EFFECTS.charmPlayed);
assert.equal(
  TOUR.length,
  INSTRUMENTS.reduce((n, i) => n + i.stops.length, 0),
);
for (const { bosses } of INSTRUMENTS) for (const b of bosses) assert(ENEMIES[b], `nobody is called ${b}`);
console.log(
  `PASS ${TOUR.length * STOP_LENGTH} encounters, ${Object.keys(ENEMIES).length} creatures and no name used twice`,
);
