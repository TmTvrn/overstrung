/** What each instrument after the piano adds to what is seen. The piano's own is where it always was, in the files named here.
      looks      by stop: as LOOK in ../areas.js
      roles      by kind: who plays it, as ROLES in ../characters/index.js
      breakups   by kind: how it comes apart, as BREAKUPS in ../characters/debris.js
      lies       by kind: seconds its wreck is left lying, as LIES there
      stage      by type of event: (stage, e, W), lights and camera, as ../event-reactions.js
      effects    by type of event: (effects, e, W), sparks and dust, as ../effects/event-effects.js
      ammo       by name: (shot, x, z, fresh 0..1, effects), how one that isn't plain lead is drawn, as `special` in ../effects/projectiles.js
    Only for events its own creatures cause: no name is used twice. */
import { ukulele } from './ukulele.js';
import { shamisen } from './shamisen.js';
import { hollow } from './hollow.js';

const ALL = [ukulele, shamisen, hollow];
const gather = what => Object.assign({}, ...ALL.map(one => one[what]));
export const LOOKS = gather('looks');
export const ROLES = gather('roles');
export const BREAKUPS = gather('breakups');
export const LIES = gather('lies');
export const STAGE = gather('stage');
export const EFFECTS = gather('effects');
export const AMMO = gather('ammo');
