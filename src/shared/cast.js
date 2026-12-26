/** Everybody, in the order they take their bow, a line of them at a time. Whoever is only a part of somebody else (a key, a husk, a bird in a clock) isn't here. */
export const LINES = [
  { instrument: 0, who: ['thimble', 'marble', 'bobbin', 'bunny'] },
  { instrument: 0, who: ['moth', 'cushion', 'fork', 'bell'] },
  { instrument: 0, who: ['scissors', 'mother', 'cymbal'] },
  { instrument: 0, who: ['metronome'] },
  { instrument: 1, who: ['gecko', 'coconut', 'hermit', 'jelly'] },
  { instrument: 1, who: ['puffer', 'conch', 'octopus'] },
  { instrument: 2, who: ['top', 'lantern', 'fan'] },
  { instrument: 2, who: ['daruma', 'lion', 'kasa'] },
  { instrument: 3, who: ['valve', 'fuzz', 'jack'] },
  { instrument: 3, who: ['dice', 'dice', 'wah'] },
  { instrument: 3, who: ['amp'] },
  { instrument: 4, who: ['nutcracker', 'mitten', 'icicle', 'snowman'] },
  { instrument: 4, who: ['globe', 'skates'] },
  { instrument: 4, who: ['cuckoo'] },
];
export const PARTS = ['key', 'husk', 'bird'];

/** Who is about behind the title, by stop: two who get on. */
export const PLAYMATES = {
  soundboard: ['thimble', 'marble'],
  hammers: ['bobbin', 'moth'],
  keys: ['fork', 'cushion'],
  pedals: ['bunny', 'moth'],
  concert: ['cymbal', 'thimble'],
  koa: ['gecko', 'coconut'],
  pegs: ['hermit', 'gecko'],
  soundhole: ['jelly', 'hermit'],
  drum: ['top', 'thimble'],
  plectrum: ['fan', 'top'],
  path: ['lantern', 'top'],
  cutaway: ['valve', 'thimble'],
  trapeze: ['jack', 'valve'],
  shag: ['fuzz', 'valve'],
  bouts: ['nutcracker', 'mitten'],
  scroll: ['icicle', 'mitten'],
  case: ['snowman', 'nutcracker'],
};
