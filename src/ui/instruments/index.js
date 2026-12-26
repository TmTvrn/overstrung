/** The words each instrument after the piano adds. The piano's own are in ../text.js, and its lessons in ../hud/hints.js.
      place    where in the world it is, for the page of stages
      stages   by stop: a line about it
      ammo     by what a shot's `ammo` is, or who is being thrown (`called`): its name in the corner
      hints    by name: a line of coaching, {braces} as in ../text.js
      lessons  when each of those is due and when it is learnt, as LESSONS in ../hud/hints.js, in order of need. Names are unique. */
import { ukulele } from './ukulele.js';
import { shamisen } from './shamisen.js';
import { hollow } from './hollow.js';
import { fiddle } from './fiddle.js';
import { places } from '../hud/places.js';

export const ABROAD = [ukulele, shamisen, hollow, fiddle];
export const AMMO = Object.assign({}, places.ammo, ...ABROAD.map(one => one.ammo));
