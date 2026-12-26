import { marbles } from '../marbles.js';

const plain = name => ({ name, groups: [['thimble', 'thimble']] });
export const shamisen = {
  champions: {},
  enemies: {}, // kinds of its own, by name: see enemies/registry.js
  // twelve: four to a stop
  waves: [
    ...[1, 2, 3, 4, 5].map(n => plain('Wave ' + n)),
    { name: 'Divide', territory: true, groups: marbles(2, 3) },
    ...[7, 8, 9, 10, 11].map(n => plain('Wave ' + n)),
    plain('Boss'),
  ],
  encore: { names: ['Da Capo', 'Crescendo', 'Stretto', 'Finale'], boss: 'metronome', cost: { thimble: 1, marble: 2 } },
};
