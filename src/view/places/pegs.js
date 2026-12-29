/** The four chrome posts, over the ones in the photograph, so that they can turn. */
import { PEGS } from '../../sim/places/pegs.js';
import { smooth } from '../../shared/math.js';
import * as THREE from 'three';
import { col } from '../colours.js';

const COPPER = col('#ffb070');
const FADE = 0.8; // seconds for the shine on it to come home

export const pegs = {
  begin(v) {
    v.since = 9;
    v.a = 0;
  },
  pose(v, P, kit) {
    v.since += kit.dt;
    const [x, z] = PEGS[P.peg];
    let show = 1;
    if (P.mode === 'tell') {
      // It strains against itself before it gives, and glints as it does.
      v.a = -P.way * 0.2 * smooth(P.k) + 0.03 * Math.sin(kit.t * 70) * P.k;
      kit.effects.howl(AT.set(x + 0.7, 2.75, z - 0.4), 0.3, P.k * (0.7 + 0.3 * Math.sin(kit.t * 30)), COPPER);
    } else if (P.mode === 'on') {
      v.a = P.way * (Math.PI * 1.06 * smooth(Math.min(1, P.k * 1.1)) - 0.2 * (1 - Math.min(1, P.k * 4)));
      v.since = 0;
    } else {
      show = Math.max(0, 1 - v.since / FADE);
      v.a = P.way * Math.PI * (1 + 0.06 * Math.exp(-v.since * 9) * Math.cos(v.since * 30));
    }
    kit.floor(x, z, v.a, show, P.mode === 'tell' ? P.k : P.mode === 'on' ? 1 - P.k : 0, P.way);
    if (P.mode !== 'quiet')
      kit.effects.wisp(
        'peg',
        kit.dt,
        18,
        x + Math.sin(kit.t * 43) * 1.8,
        z + Math.cos(kit.t * 29) * 1.8,
        0.8,
        0.3,
        0.3,
        0.12,
      );
  },
  tells({ camera }) {
    camera.rattle(0.1);
  },
  begins({ camera, effects, lights }, e) {
    camera.shove(0, 3);
    camera.rattle(0.3);
    effects.sparks(e.x, e.z + 1, 16, 8, 0, 0, 2);
    lights.flash(e.x, 0.7, e.z - Math.sign(e.z) * 3, 3, 0.4, COPPER); // from below its top, whose real slot hasn't turned and would show
  },
  hits({ effects, lights }, e, W) {
    lights.flash(e.x, 0.7, e.z, 2.4, 0.3, COPPER);
    const s = W.strings.find(o => o.id === e.string);
    if (s) effects.shed(s, 34, 3);
  },
};
const AT = new THREE.Vector3();
