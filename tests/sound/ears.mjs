/* Two things at once are both heard: nobody's small habits get in the way of somebody else's. */
import assert from 'node:assert/strict';
import { createSoundCard } from '../kit/sound-card.mjs';
import { AudioEngine } from '../../src/audio/index.js';

const card = createSoundCard();
const a = new AudioEngine(card, card.destination);
let said = [];
const { one } = a.voices;
a.voices.one = (name, options) => (said.push(name), one.call(a.voices, name, options));

const creature = (id, kind, more) => ({ id, kind, x: 0, z: 0, enter: 0, modeT: 1, hp: 9, ...more });
let tick = 0;
/** One tick with these about. Returns the names of the recordings played. */
function hear(enemies, events = []) {
  said = [];
  card.currentTime = ++tick / 60;
  a.hear({
    tick,
    mode: 'play',
    instrument: 0,
    strings: [],
    shots: [],
    enemies,
    events,
    player: { x: 0, z: 0, hp: 3, maxHp: 3, mode: 'free' },
  });
  return said;
}

// The Skates saw through a wire: the blade is heard, and so is the wire.
const skates = creature(1, 'skates', { mode: 'cut', figS: 0 });
assert(hear([skates]).includes('scrape'));
assert(hear([skates], [{ type: 'cut', string: 5, x: 0, z: 0 }]).includes('spang'), 'the wire is cut in silence');
// Two Mothers breathing in at once take their breaths side by side, and not one at every tick.
const mothers = [2, 3].map(id => creature(id, 'mother', { mode: 'breathe', draw: 0.5 }));
let breaths = 0;
for (let i = 0; i < 60; i++) breaths += hear(mothers).filter(name => name === 'air').length;
assert(breaths >= 12 && breaths <= 16, `${breaths} breaths in a second`);

console.log('PASS everybody is heard over everybody else');
