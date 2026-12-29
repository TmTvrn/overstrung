/** The words at home, in the piano. The shape of this is in ./index.js. */
import { at, beaten, champion, closes, heard, some } from './lessons.js';

/** Lead has been wasted on it, or it has been about for a while. */
const stubborn = some('cushion', (f, F) => f.stuck > 0 || F.t - f.born > 6);
const crowned = kind => e => beaten(kind)(e) && e.champion;

export const piano = {
  place: 'A workshop, at night',
  stages: {
    soundboard: 'Catch a marble on a held wire. Trap the Silver Captain.',
    hammers: 'Drive them into a bay and string it shut. Mind the Moths.',
    keys: 'Pen them in between the black keys. Win a shield.',
    pedals: 'Everything has to pass the pinch. Starve the Dust Mother.',
    concert: 'Shelter from the crash. Then face the Metronome.',
  },
  ammo: { gear: 'Gear', bolt: 'Bolt' },
  hints: {
    bell: 'Trap the bell, then dash through its wire',
    starve: 'She eats her young to grow back. Keep a wire between them',
    mother: 'Hold a wire while she breathes in. Trap her',
    moth: 'It is eating your wire. Pluck the wire to shake it off',
    crash: 'Put a wire between you and the crash',
    pins: 'Lead only sticks in it. Trap it',
    captain: 'Catch the sweep. Trap the Captain when it tumbles',
    conductor: 'Dodge the third bolt',
    bunny: 'A shot makes two of it. Trap the whole family',
    gear: 'Catch a gear. Throw it to skip between two targets',
    bolt: 'Catch a bolt. Throw it into a crowd to hit them all',
    key: 'Its key is loose. Trap it',
    jam: 'Catch its arm on a string you are holding',
    haul: 'Now walk back, and pull',
    open: 'It is open. Throw everything',
    flat: 'Down flat. Trap it before it gets up',
    wardrobe: 'It is coming over. String a wire to trip it',
  },
  lessons: [
    { name: 'captain', due: champion('thimble'), done: crowned('thimble') },
    { name: 'conductor', due: champion('fork'), done: crowned('fork') },
    { name: 'bell', due: some('bell'), done: beaten('bell') },
    // What she wants with them matters more than how to beat her, so it is said first.
    { name: 'starve', soon: true, due: F => some('mother')(F) && some('bunny')(F), done: beaten('mother') },
    { name: 'mother', due: some('mother'), done: heard('vault') },
    { name: 'moth', soon: true, due: at('moth', 'chew'), done: beaten('moth') },
    { name: 'crash', due: some('cymbal'), done: beaten('cymbal') },
    { name: 'pins', always: true, due: stubborn, done: beaten('cushion') },
  ],
  /** These wait until you know what your hands are for: this is where everybody begins. */
  later: [
    { name: 'haul', soon: true, due: at('metronome', 'jammed'), done: heard('open') },
    { name: 'open', soon: true, due: at('metronome', 'open'), done: heard('phase') },
    {
      name: 'bunny',
      due: some('bunny'),
      done: (e, F) => closes(e) && F.enemies.some(f => f.kind === 'bunny' && e.enemies.includes(f.id)),
    },
    { name: 'gear', due: some('bobbin'), done: heard('ricochet') },
    { name: 'bolt', due: some('fork'), done: heard('discharge') },
  ],
  last: [
    { name: 'flat', soon: true, always: true, due: some('metronome', f => f.flat), done: heard('won') },
    {
      name: 'wardrobe',
      soon: true,
      due: some('metronome', f => f.phase === 4),
      done: e => e.type === 'slam' && e.oops,
    },
    { name: 'jam', due: at('metronome', 'sweep'), done: heard('jam') },
  ],
};
