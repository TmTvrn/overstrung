/** The tremolo bar: a length of chrome with a white tip on it, over the back edge. It goes down on one side and the whole world goes with it. */
import { smooth } from '../../shared/math.js';
import { col } from '../colours.js';
import { stained } from '../build/paint.js';
import { ball, rod, turned } from '../build/shapes.js';

const LONG = 9;
const bar = () => rod(0.2, 0.27, LONG, 16).rotateZ(-Math.PI / 2);
const tip = () => stained([[ball(0.7, 0.34, 0.34, 20), col('#fff3df')]]);
const foot = () =>
  turned(
    [
      [0, -2.4],
      [0.75, -2.4],
      [0.75, -0.5],
      [0.62, -0.1],
      [0.62, 0.3],
      [0.4, 0.55],
      [0, 0.6],
    ],
    28,
  );
const TIPS = 0.052; // radians the picture goes over by

export const trapeze = {
  shapes: {
    bar: { shape: bar, colour: col('#d5dbe2'), metal: 1, rough: 0.14 },
    barFoot: { shape: foot, colour: col('#d5dbe2'), metal: 1, rough: 0.16 },
    barTip: { shape: tip, rough: 0.2 },
  },
  begin(v) {
    v.k = 0;
  },
  pose(v, P, kit) {
    // Before it tips it shivers, and gives the other way a little.
    const tilt = P.mode === 'tell' ? -P.way * (0.16 * smooth(P.k) + 0.025 * P.k * Math.sin(kit.t * 44)) : P.tilt;
    kit.floor(0, 0, tilt);
    kit.lean = tilt * TIPS;
    const way = P.way;
    const a = -tilt * 0.34;
    const x = 0;
    const z = -7.6;
    // Its foot is in the middle of the back edge, and it reaches out over whichever side goes down first.
    kit.put(
      'bar',
      x + way * Math.cos(a) * (LONG / 2),
      2 + Math.sin(a) * way * (LONG / 2),
      z,
      1,
      0,
      way > 0 ? 0 : Math.PI,
      a * way,
    );
    kit.put('barFoot', x, 2, z, 1);
    kit.put('barTip', x + way * Math.cos(a) * LONG, 2 + Math.sin(a) * way * LONG, z, 1, 0, 0, a);
    if (Math.abs(tilt) < 0.25 || kit.dt <= 0) return;
    const r = kit.effects.rand;
    const s = Math.sign(tilt);
    kit.effects.drawn(-s * (2 + r() * 8), (r() * 2 - 1) * 5, s, 0, 3 + 4 * Math.abs(tilt));
  },
  tells({ camera }) {
    camera.rattle(0.12);
  },
  begins({ camera }) {
    camera.rattle(0.3);
  },
  hits({ effects, camera }, e) {
    camera.shove(e.x > 0 ? 0 : Math.PI, 3.4);
    camera.rattle(0.2);
    effects.flash(e.x, 0.8, e.z, 0.9, 0.8, 0.08);
    effects.fan(e.x, 0.7, e.z, e.x > 0 ? Math.PI : 0, 1, 12, 8);
    effects.smoke(e.x, e.z, 4, 2.4, 0.2, 0.4, 0.1);
  },
};
