// Japan, in three places. The drum has a room in each corner, and sends you tops, and then something that can't be kept down. The plectrum is one long
// funnel, for wind and umbrellas to blow about in. The theatre has a walkway to be cornered in, lanterns to come down on it, and the Lion.
import { marbles } from '../marbles.js';
import { daruma } from '../enemies/shamisen/daruma.js';
import { fan } from '../enemies/shamisen/fan.js';
import { kasa } from '../enemies/shamisen/kasa.js';
import { lantern } from '../enemies/shamisen/lantern.js';
import { lion } from '../enemies/shamisen/lion.js';
import { top } from '../enemies/shamisen/top.js';

/** Whoever comes first to a new floor stands where its walls would hold it, so the first thing you see there is a door to string. */
const CORNER = { kind: 'top', x: 10.6, z: -4.6 };
const HANDLE = { kind: 'fan', x: -10, z: 0 };
const WALKWAY = { kind: 'lantern', x: -7.5, z: 3.6 };

export const shamisen = {
  champions: { lady: 'fan' },
  enemies: { top, daruma, fan, kasa, lantern, lion },
  waves: [
    // Drum. A top is a marble that wants waking up. The skin itself is there to be shared out, and then somebody falls on it.
    { name: 'Top of the Bill', groups: [[CORNER], ['top', 'thimble', 'thimble']] },
    {
      name: 'Whip Round',
      rail: [2, 0, 0.4],
      groups: [
        ['top', 'top', 'thimble'],
        ['top', 'bobbin', 'bobbin'],
      ],
    },
    { name: 'Skin in the Game', territory: true, groups: marbles(2, 3, 4) },
    { name: 'Seven Falls, Eight Rises', groups: [['daruma']] },

    // Plectrum. Wind blows straight down a narrow place, and stops at a wire.
    { name: 'Fan Mail', groups: [[HANDLE], ['fan', 'thimble'], ['fan', 'bobbin']] },
    {
      name: 'Second Wind',
      rail: [1, 0, 0.25],
      groups: [
        ['fan', 'top', 'thimble'],
        ['fan', 'cushion', 'top'],
      ],
    },
    {
      name: 'Paper Round',
      groups: [
        ['moth', 'top', 'fork'],
        ['fan', 'fan'],
      ],
    },
    { name: 'Rain, Heavy at Times', groups: [['kasa']] },

    // Flower Path. Lights, then everybody at once, then the one they came to see.
    { name: 'House Lights', groups: [[WALKWAY], ['lantern', 'lantern', 'thimble']] },
    {
      name: 'Understudies',
      rail: [2, 0, -0.35],
      groups: [
        ['lantern', 'top', 'top'],
        ['fan', 'lantern'],
        ['lady', 'thimble'],
      ],
    },
    {
      name: 'Dress Rehearsal',
      groups: [
        ['top', 'top', 'top'],
        ['lantern', 'thimble', 'bobbin'],
        ['lantern', 'fan'],
      ],
    },
    { name: 'The Lion', groups: [['lion']] },
  ],
  encore: {
    names: ['Da Capo', 'Crescendo', 'Stretto', 'The Lion'],
    boss: 'lion',
    cost: { thimble: 1, marble: 2, top: 2, bobbin: 2, fan: 3, lantern: 3, cushion: 2 },
  },
};
