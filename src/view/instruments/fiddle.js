/** What is seen of a cabin besides its photographs. The shape of this is in ./index.js. */
import { Amp } from '../characters/amp.js';
import { combo } from '../characters/amp-model.js';

export const fiddle = {
  looks: {
    bouts: { gloss: 0.9, shade: [0.24, 0.19, 0.2], beam: [1, 0.6, 0.3], metal: [1, 0.72, 0.36], cheer: 2 },
    scroll: { gloss: 1.1, shade: [0.24, 0.3, 0.44], beam: [0.7, 0.8, 1], metal: [0.8, 0.9, 1], cheer: 1.6 },
    case: { gloss: 0, shade: [0.2, 0.26, 0.44], beam: [0.5, 0.75, 1], metal: [0.95, 0.75, 0.4], cheer: 2.4 },
  },
  roles: { cuckoo: { Act: Amp, ready: 1, build: combo, look: { edge: 0.3 } } },
  breakups: {},
  oddments: {},
  lies: {},
  stage: {},
  effects: {},
  ammo: {},
};
