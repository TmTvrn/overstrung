/** What each instrument after the piano adds to what is seen. The piano's own is where it always was, in the files named here.
      looks      by stop: as LOOK in ../areas.js
      roles      by kind: who plays it, as ROLES in ../characters/index.js
      breakups   by kind: how it comes apart, as BREAKUPS in ../characters/debris.js
      lies       by kind: seconds its wreck is left lying, as LIES there
      oddments   things it throws, by q.ammo: { shape(), colour, metal, rough, size, spins, lies }, as in ../effects/projectiles.js
      stage      by type of event: (stage, e, W), lights and camera, as ../event-reactions.js
      effects    by type of event: (effects, e, W), sparks and dust, as ../effects/event-effects.js
      ammo       by q.ammo: (q, x, z, fresh, effects, W), draws a shot that is more than one thing, as ../effects/projectiles.js
    Only for events its own creatures cause: no name is used twice. */
import { ukulele } from './ukulele.js';
import { shamisen } from './shamisen.js';
import { hollow } from './hollow.js';
import { fiddle } from './fiddle.js';
import { places } from './places.js';

const ALL = [ukulele, shamisen, hollow, fiddle, places];
const gather = what => Object.assign({}, ...ALL.map(one => one[what]));
export const LOOKS = gather('looks');
export const ROLES = gather('roles');
export const BREAKUPS = gather('breakups');
export const LIES = gather('lies');
export const ODDMENTS = gather('oddments');
export const STAGE = gather('stage');
export const EFFECTS = gather('effects');
export const AMMO = gather('ammo');
