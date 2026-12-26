/** The castor. While it is still outside it is heard and felt: dust jumps off the rim where it is going by, and there is a glint of it coming. */
import { depthInside } from '../../shared/arena.js';
import { smooth } from '../../shared/math.js';
import { DOWN } from '../camera.js';
import { col } from '../colours.js';
import { stained } from '../build/paint.js';
import { ball, hoop } from '../build/shapes.js';

export const castorShape = () =>
  stained([
    [ball(0.97, 0.97, 0.97, 32), col('#c3c8d0')],
    [hoop(0.93, 0.115), col('#e2a94c')],
    [hoop(0.93, 0.115).rotateY(DOWN), col('#e2a94c')],
    // four dents it got on the stairs
    ...[
      [1, 1, 1],
      [-1, 1, -1],
      [1, -1, -1],
      [-1, -1, 1],
    ].map(([x, y, z]) => [ball(0.2, 0.2, 0.2, 24).translate(x * 0.485, y * 0.485, z * 0.485), col('#3b3a40')]),
  ]);

export const soundboard = {
  shapes: { castorOut: { shape: castorShape, metal: 0.85, rough: 0.24 } },
  pose(v, P, kit) {
    if (P.mode !== 'tell') return;
    const { effects } = kit;
    // Along behind the rim, from further back, and in at the end of it over the edge.
    const k = P.k;
    const far = 1 - smooth(Math.min(1, k * 1.08));
    const side = Math.sign(P.x);
    const x = P.x + side * (2.1 - 2.1 * smooth(Math.max(0, k - 0.8) * 5));
    const z = P.z - far * 7;
    const y =
      0.75 + 0.9 * Math.sin(Math.min(1, Math.max(0, k - 0.72) / 0.28) * Math.PI) + 0.05 * Math.abs(Math.sin(k * 60));
    kit.put('castorOut', x, y, z, 0.62, z / 0.62, 0, -x / 0.62, 'XYZ');
    effects.wisp('castor', kit.dt, 16 + 26 * k, P.x - side * 0.25, z, 1.1, 0.25, 0.32, 0.1);
    if (depthInside(P.x, P.z) > 0) effects.shade(P.x - side * 0.2, P.z, 0.4 + 0.6 * k);
  },
  tells({ camera }) {
    camera.rattle(0.16);
  },
  begins({ effects, camera }, e) {
    effects.smoke(e.x, e.z, 6, 2.4, 0.1, 0.45, 0.1);
    camera.shove(DOWN, 2);
    camera.rattle(0.2);
  },
  hits({ effects, camera, lights }, e) {
    effects.flash(e.x, 0.8, e.z, e.kick ? 1.3 : 0.9, 0.8, 0.09);
    effects.fan(e.x, 0.6, e.z, e.dir, 0.7, e.kick ? 16 : 9, 11);
    effects.gust(e.x, e.z, e.dir + Math.PI, 0.6, 5, 4, 0.4, 0.09);
    camera.shove(e.dir, e.kick ? 5 : 3);
    if (e.kick) lights.flash(e.x, 1, e.z, 3, 0.2, col('#ffb060'));
  },
  ends({ effects }, e) {
    effects.smoke(e.x, e.z, 3, 1.2, 0.1, 0.4, 0.08);
  },
};
