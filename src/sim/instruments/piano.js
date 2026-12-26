// Five stops inside the piano. Each brings one new thing in alone, lets you learn it, then mixes it with what you know.
// What they teach together is the trap: the thimbles show it, the marble tries it, the pincushion needs it, the scissors cut it.
import { marbles } from '../marbles.js';

const FIRST = { kind: 'thimble', x: -9, z: -3.5, dazed: 8 }; // seconds before it will spit

/** Whoever comes first to a new floor stands where its walls would hold it, so the first thing you see there is a door to string. */
const BAY = { kind: 'bobbin', x: -6.9, z: -4.6 };
const PEN = { kind: 'fork', x: 2.6, z: -4.7 };
const ROOM = { kind: 'bunny', x: -9.5, z: -3.5 };
const WING = { kind: 'cymbal', x: 10.6, z: -3 };

export const piano = {
  champions: { captain: 'thimble', conductor: 'fork', shears: 'scissors' },
  waves: [
    // Soundboard. The first straight lane gives way to a diagonal bank.
    { name: 'Thimbles', groups: [[FIRST], ['thimble'], ['thimble', 'thimble']] },
    { name: 'The Marble', groups: [['marble'], ['marble', 'thimble']] },
    {
      name: 'Pinball Alley',
      rail: [2, 0, -0.45],
      groups: [
        ['marble', 'marble'],
        ['marble', 'thimble'],
      ],
    },
    { name: 'Silver Captain', groups: [['captain']] },

    // Hammers. Learn to return gears, keep a moth off your wire, then pin a target that cannot be shot.
    { name: 'Bobbin', groups: [[BAY], ['bobbin', 'thimble']] },
    {
      name: 'Gear Train',
      rail: [-3, 0, 0.35],
      groups: [
        ['bobbin', 'bobbin'],
        ['moth', 'thimble'],
        ['moth', 'bobbin'],
      ],
    },
    { name: 'The Pincushion', groups: [['cushion'], ['cushion', 'bobbin']] },
    { name: 'The Desk Bell', groups: [['bell']] },

    // Keys. The split clears your old strings, so plan the opening cut.
    { name: 'Tuning Fork', groups: [[PEN], ['fork', 'bobbin'], ['fork', 'fork']] },
    { name: 'Split the Keys', territory: true, groups: marbles(2, 3, 4) },
    {
      name: 'Crossfire',
      rail: [0, 0, 0.6],
      groups: [
        ['fork', 'bobbin', 'thimble'],
        ['fork', 'fork', 'moth'],
      ],
    },
    { name: 'The Conductor', groups: [['conductor'], ['fork', 'marble']] },

    // Pedals. Chase a family into one corner. Blades, which can open the very pocket you just closed. Then the mother of them all.
    {
      name: 'Roundup',
      rail: [3, 0, -0.25],
      groups: [[ROOM], ['bunny', 'cushion'], ['cushion', 'marble', 'marble']],
    },
    { name: 'Scissors', groups: [['scissors'], ['scissors', 'bunny']] },
    { name: 'Bell & Blades', groups: [['shears', 'bell']] },
    { name: 'Dust Mother', groups: [['mother']] },

    // Concert. Three rounds of glass, two champions, a crash to shelter from, one last chance to reload.
    { name: 'Curtain Call', territory: true, groups: marbles(3, 4, 5) },
    { name: 'Duet', groups: [['captain', 'conductor']] },
    {
      name: 'Last Stand',
      groups: [[WING], ['cymbal', 'moth', 'bobbin'], ['shears', 'cushion']],
    },
    { name: 'The Metronome', groups: [['metronome']] },
  ],
  encore: {
    names: ['Da Capo', 'Crescendo', 'Stretto', 'The Metronome'],
    boss: 'metronome',
    cost: { thimble: 1, marble: 2, cushion: 2, bobbin: 2, fork: 2, bunny: 2, moth: 2, cymbal: 3, scissors: 3, bell: 4 },
  },
};
