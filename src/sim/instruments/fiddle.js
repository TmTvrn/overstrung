// Three stops at a fiddle in a snowed-in cabin, the last of the tour. Until its own creatures have come in out of the cold, whoever is about from the
// other nights stands in for them.
import { marbles } from '../marbles.js';
import { amp } from '../enemies/amp.js';

export const fiddle = {
  champions: {},
  enemies: { cuckoo: amp },
  waves: [
    // Bouts
    { name: 'Snowed In', groups: [['thimble'], ['thimble', 'bobbin'], ['top', 'thimble']] },
    {
      name: 'By the Stove',
      groups: [
        ['cushion', 'thimble'],
        ['bobbin', 'top'],
        ['fork', 'thimble', 'bobbin'],
      ],
    },
    {
      name: 'Kindling',
      groups: [
        ['valve', 'thimble'],
        ['valve', 'bobbin', 'thimble'],
        ['fork', 'top'],
      ],
    },
    { name: 'Shake Well', groups: [[{ kind: 'puffer', x: 0, z: -1 }]] },

    // Scroll
    { name: 'Thin Ice', groups: [['marble'], ['fan', 'thimble'], ['marble', 'fork']] },
    { name: 'Curling', territory: true, groups: marbles(2, 3, 4) },
    {
      name: 'Dusk',
      groups: [
        ['lantern', 'thimble'],
        ['top', 'fork'],
        ['lantern', 'bobbin', 'thimble'],
      ],
    },
    { name: 'Figure of Eight', groups: [[{ kind: 'kasa', x: -4, z: -4 }]] },

    // Case
    { name: 'First Tracks', groups: [['hermit'], ['hermit', 'thimble'], ['top', 'bobbin', 'thimble']] },
    {
      name: 'Long Night',
      groups: [
        ['jack', 'thimble'],
        ['fan', 'fork'],
        ['top', 'valve', 'thimble'],
      ],
    },
    {
      name: 'Northern Lights',
      groups: [
        ['fuzz', 'thimble'],
        ['jack', 'valve', 'bobbin'],
        ['fan', 'top', 'fork', 'thimble'],
      ],
    },
    { name: 'On the Hour', groups: [[{ kind: 'amp', x: -3, z: -3 }]] },
  ],
  encore: {
    names: ['Drifts', 'Deep Drifts', 'Whiteout', 'On the Hour'],
    boss: 'amp',
    cost: { thimble: 1, marble: 2, top: 2, valve: 2, fan: 3, fork: 3, bobbin: 2 },
  },
};
