/** What each night adds to what is seen: a file each, and here they are gathered, so that anybody can turn up anywhere.
      looks      by stop, or by stop and '-finale' for the same place by another light: what a photograph can't hold.
                   gloss: how much of a mirror the floor is, against lacquer. shade: what is left of the picture where somebody's shadow falls,
                   which is the colour of everything but the lamp. beam: the lamp's light hanging in the dust. metal: what is let into ground you
                   win. cheer: how much brighter what shines there gets for a good play. hop: 0 where what stands about lies over the floor as
                   well, and would bend
      roles      by kind, who plays it:
                   Act: its class. look: see characterMaterial. build: makes its model, if it hasn't one of its name from Blender.
                   ready: how many to have before the curtain, enough that none is ever made in play. alone: its wreck makes way for the next.
                   off: it is a part of that one's model. eye: where on it the eye is
      breakups   by kind, how it comes apart:
                   out, up: how hard. spill: what falls from inside, [part, how many, scale], and from how high (from, tall).
                   ready: how many heaps to have, if not one. Or glass: a colour, and it shatters
      lies       by kind: seconds a wreck is left lying, if it could be taken for the living
      deaths     by kind: (effects, e), what flies off it, where that isn't splinters
      plights    by the name of the time that is on it (f.iced): (W, f, effects), draws what has happened to whoever it is
      oddments   things of one piece it throws, by q.ammo: { shape(), colour, metal, rough, size, spins, lies }
      ammo       by q.ammo: (q, x, z, fresh, effects, W), draws a shot that is more than that
      stage      by type of event: (stage, e, W), lights and camera, as ../event-reactions.js
      effects    by type of event: (effects, e, W), sparks and dust, as ../effects/event-effects.js
      gels       the colours of the lights at the party when the night is won
      confetti   and what comes down: { tones, metal, rough, long, wide, falls }. `long` against `wide` makes it a petal or a slip of paper;
                   `falls` in units a second
    Events: only those its own creatures cause. No name is used twice. */
import { piano } from './piano.js';
import { ukulele } from './ukulele.js';
import { shamisen } from './shamisen.js';
import { hollow } from './hollow.js';
import { fiddle } from './fiddle.js';
import { places } from './places.js';

const NIGHTS = [piano, ukulele, shamisen, hollow, fiddle];
const gather = what => Object.assign({}, ...[...NIGHTS, places].map(one => one[what]));
export const LOOKS = gather('looks');
export const ROLES = gather('roles');
export const BREAKUPS = gather('breakups');
export const LIES = gather('lies');
export const DEATHS = gather('deaths');
export const PLIGHTS = Object.entries(gather('plights'));
export const ODDMENTS = gather('oddments');
export const AMMO = gather('ammo');
export const STAGE = gather('stage');
export const EFFECTS = gather('effects');
// By instrument, as W.instrument has it.
export const GELS = NIGHTS.map(night => night.gels);
export const CONFETTI = NIGHTS.map(night => night.confetti || piano.confetti);
