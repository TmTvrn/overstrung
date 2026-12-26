/** What each instrument adds to what is heard. What they have in common is in ../reactions, ../sustained.js, ../music.js and ../show.js.
      meets    by kind: (a, x, z)        it is on its way
      lands    by kind: (a, x, z)        it comes down on the floor
      falls    by kind: (a, x, z)        beaten, it drops back into being an object
      struck   by kind: (a, o)           hit; pass `o` on to a.one()
      shrugs   by kind: (a, x, z)        something heavy has bounced off it
      events   by type: (a, e, W)        events only its creatures cause; no name used twice
      lasting  by kind: (a, f, was, dt, seen, W)  every tick. `was` is the mode it was in the tick before; `seen` is kept for it as long as it lives,
               and has how far it `went` since then, and in all since anybody put `gone` back to nothing
      stings   by kind: { from, steps, gap }      what is played as it lands, if it has an entrance: scale notes over `from`, seconds apart
      score    what is played there
        roots  the bass, a bar each, from 26 up
        run    the muted figure that joins as things get worse, eight notes
        tune   a note a beat over eight bars, 0 for a rest; the title plays the piano's slowly, all through, and a fight remembers bits of it
        reel   where there is one, the tune for when things are bad, two notes a beat
        drone  the open strings that go with either
        tempo  beats a minute, for easy, busy and hard, and for a boss that keeps no time of its own
        roll   its drum roll, on whatever it has to hand: the two things struck, how they are pitched, and how they hurry
        carry  what gives out sooner than felt on steel is played so much harder: any soft `note`, the tune under the `bows`, the `last` flourish
      Every note belongs to its scale: `steps` in shared/instruments. */
import { piano } from './piano.js';
import { ukulele } from './ukulele.js';
import { shamisen } from './shamisen.js';
import { hollow } from './hollow.js';
import { fiddle } from './fiddle.js';
import { places } from './places.js';

/** In the order of the tour. */
const ALL = [piano, ukulele, shamisen, hollow, fiddle];
const gather = what => Object.assign({}, ...ALL.map(one => one[what]));
export const MEETS = gather('meets');
export const LANDS = gather('lands');
export const FALLS = gather('falls');
export const STRUCK = gather('struck');
export const SHRUGS = gather('shrugs');
export const EVENTS = { ...gather('events'), ...places.events };
export const LASTING = gather('lasting');
export const STINGS = gather('stings');
export const SCORES = ALL.map(one => one.score);
