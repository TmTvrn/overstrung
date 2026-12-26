// Three stops at a fiddle in a snowed-in cabin, and the last night of the tour. The waist of it, the hook of its scroll and the stalls of its case
// do the teaching. What was always sure until now isn't: a soldier bites your wire, a mitten throws back what you throw, and ice takes your feet.
// But a rattled soldier, a mitten that has missed and a man without his head have all been put there for you.
import { marbles } from '../marbles.js';
import { nutcracker } from '../enemies/fiddle/nutcracker.js';
import { mitten } from '../enemies/fiddle/mitten.js';
import { icicle } from '../enemies/fiddle/icicle.js';
import { snowman } from '../enemies/fiddle/snowman.js';
import { globe } from '../enemies/fiddle/globe.js';
import { skates } from '../enemies/fiddle/skates.js';
import { cuckoo } from '../enemies/fiddle/cuckoo.js';
import { bird } from '../enemies/fiddle/bird.js';

const NECK = { kind: 'nutcracker', x: 10, z: -1 };
const PAIR = { kind: 'mitten', x: -7, z: -1 };
const DOME = { kind: 'globe', x: 7.5, z: -1 };
const SILL = { kind: 'icicle', x: 1, z: 4.5 };
const BLADES = { kind: 'skates', x: 4, z: 4.5 };
const LAWN = { kind: 'snowman', x: 3, z: -2.5 };
const WALL = { kind: 'cuckoo', x: 0, z: -3 };

export const fiddle = {
  champions: { major: 'nutcracker', bigsnow: 'snowman' },
  enemies: { nutcracker, mitten, icicle, snowman, globe, skates, cuckoo, bird },
  waves: [
    // Bouts. The soldiers, who are after your wire, and then the mittens, who are after you.
    { name: 'Snowed In', groups: [[NECK], ['nutcracker', 'thimble'], ['nutcracker', 'nutcracker']] },
    { name: 'By the Stove', groups: [[PAIR], ['mitten', 'thimble'], ['mitten', 'nutcracker', 'thimble']] },
    {
      name: 'The Drum Major',
      groups: [
        ['nutcracker', 'bobbin'],
        ['mitten', 'nutcracker'],
        ['major', 'nutcracker'],
      ],
    },
    { name: 'Shake Well', groups: [[DOME]] },

    // Scroll. The draught gets in, and the floor goes from under everybody.
    { name: 'Thin Ice', groups: [[SILL], ['icicle', 'thimble'], ['icicle', 'nutcracker']] },
    { name: 'Curling', territory: true, groups: marbles(2, 2, 3) },
    {
      name: 'Cold Snap',
      groups: [
        ['icicle', 'mitten'],
        ['icicle', 'icicle', 'thimble'],
        ['nutcracker', 'icicle', 'bobbin'],
      ],
    },
    { name: 'Figure of Eight', groups: [[BLADES]] },

    // Case. Out in the snow, where somebody has been building. After them everybody, and after everybody the clock.
    { name: 'First Tracks', groups: [[LAWN], ['snowman', 'thimble'], ['snowman', 'mitten']] },
    {
      name: 'Long Night',
      groups: [
        ['snowman', 'nutcracker'],
        ['icicle', 'mitten', 'thimble'],
        ['bigsnow', 'thimble'],
      ],
    },
    {
      name: 'Northern Lights',
      groups: [
        ['nutcracker', 'nutcracker', 'icicle'],
        ['snowman', 'mitten'],
        ['nutcracker', 'snowman', 'icicle', 'thimble'],
      ],
    },
    { name: 'On the Hour', groups: [[WALL]] },
  ],
  encore: {
    names: ['Drifts', 'Deep Drifts', 'Whiteout', 'On the Hour'],
    boss: 'cuckoo',
    cost: { thimble: 1, marble: 2, icicle: 2, nutcracker: 3, mitten: 3, snowman: 3, bobbin: 2 },
  },
};
