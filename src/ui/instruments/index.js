/** The words each instrument adds.
      place    where in the world it is, for the page of stages
      stages   by stop: a line about it
      ammo     by what a shot's `ammo` is, or who is being thrown (`called`): its name in the corner
      hints    by name: a line of coaching, {braces} as in ../words/index.js
      lessons  when each of those is due and when it is learnt, as LESSONS in ../hud/hints.js, in order of need. Names are unique. */
import { piano } from './piano.js';
import { ukulele } from './ukulele.js';
import { shamisen } from './shamisen.js';
import { hollow } from './hollow.js';
import { fiddle } from './fiddle.js';
import { places } from './places.js';

/** Everywhere but home. */
export const ABROAD = [ukulele, shamisen, hollow, fiddle];
const ALL = [piano, ...ABROAD];
const gather = what => Object.assign({}, places[what], ...ALL.map(one => one[what]));
export const PLACES = ALL.map(one => one.place);
export const STAGES = gather('stages');
export const AMMO = gather('ammo');
export const HINTS = gather('hints');
