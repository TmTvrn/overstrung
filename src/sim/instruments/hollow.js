// Three stops at a guitar in a van, and the last night of the tour. The horn, the two arms and the bays of the rug do the teaching:
// a valve in the horn is one string from being out, a plug in the arm has nowhere to run its lead, and a toad sits in a bay by choice.
// What the first two nights taught about standing wire, this one takes back: glass breaks it, a jack lays its own, a toad makes it buzz,
// and the Amp at the end of it all feeds on it.
import { marbles } from '../marbles.js';
import { valve } from '../enemies/hollow/valve.js';
import { dice } from '../enemies/hollow/dice.js';
import { jack } from '../enemies/hollow/jack.js';
import { wah } from '../enemies/hollow/wah.js';
import { fuzz } from '../enemies/hollow/fuzz.js';
import { amp } from '../enemies/hollow/amp.js';

const HORN = { kind: 'valve', x: 11, z: 2 };
const LEFT = { kind: 'dice', x: -4, z: -2 };
const RIGHT = { kind: 'dice', x: 1.5, z: -2 };
const ARM = { kind: 'jack', x: -9.6, z: 4 };
const MOUTH = { kind: 'wah', x: 9, z: -2 };
const PETAL = { kind: 'fuzz', x: 11, z: 0 };
const STAGE = { kind: 'amp', x: 0, z: -4 };

export const hollow = {
  champions: { splitter: 'jack' },
  enemies: { valve, dice, jack, wah, fuzz, amp },
  waves: [
    // Cutaway. Something hot, first by itself, then in a crowd, where one going off can take the rest with it.
    { name: 'Warming Up', groups: [[HORN], ['valve', 'thimble'], ['valve', 'valve']] },
    {
      name: 'Chain Reaction',
      groups: [
        ['valve', 'valve', 'thimble'],
        ['valve', 'valve', 'valve', 'thimble'],
        ['valve', 'valve', 'bobbin', 'thimble'],
      ],
    },
    {
      name: 'The Glovebox',
      groups: [
        ['valve', 'bobbin'],
        ['cushion', 'valve', 'thimble'],
        ['bobbin', 'valve', 'valve'],
      ],
    },
    { name: 'Snake Eyes', groups: [[LEFT, RIGHT]] },

    // Trapeze. A wall that isn't yours. Then the floor in halves, then two of them at once, then a wind to string against.
    { name: 'Plugged In', groups: [[ARM], ['jack', 'thimble'], ['jack', 'valve']] },
    { name: 'Tailgate Party', territory: true, groups: marbles(2, 3, 4) },
    {
      name: 'Extension Cords',
      groups: [['jack', 'jack'], ['jack', 'fork', 'valve'], ['jack', 'jack', 'thimble'], ['splitter']],
    },
    { name: 'Waa and Wow', groups: [[MOUTH, 'valve', 'thimble']] },

    // Shag. Something lives in the rug. After it, everybody at once, and after them the one they were all plugged into.
    {
      name: 'Something in the Rug',
      groups: [[PETAL], ['fuzz', 'valve', 'thimble'], ['fuzz', 'fuzz', 'bobbin'], ['fuzz', 'cushion']],
    },
    {
      name: 'Fuzz Box',
      groups: [
        ['fuzz', 'jack', 'thimble'],
        ['fuzz', 'fork', 'valve'],
        ['jack', 'fuzz', 'marble', 'thimble'],
      ],
    },
    {
      name: 'Last Exit',
      groups: [
        ['jack', 'valve', 'valve', 'bobbin'],
        ['fuzz', 'fuzz', 'fork', 'valve'],
        ['jack', 'fuzz', 'valve', 'valve', 'thimble'],
      ],
    },
    { name: 'The Amp', groups: [[STAGE]] },
  ],
  encore: {
    names: ['Second Set', 'By Request', 'Louder', 'The Amp'],
    boss: 'amp',
    cost: { thimble: 1, marble: 2, valve: 2, cushion: 2, jack: 3, fuzz: 3, bobbin: 2 },
  },
};
