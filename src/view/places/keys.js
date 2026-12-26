/** A key going down, and coming up a good deal faster. The boards do all of it: see floor.js. */
import { KEY } from '../../shared/arena.js';
import { smooth } from '../../shared/math.js';
import { TAU } from '../../shared/math.js';

const DEEP = -0.95;

export const keys = {
  begin(v) {
    v.key = 0;
    v.since = 9;
  },
  pose(v, P, kit) {
    v.since += kit.dt;
    let y = 0;
    if (P.mode === 'tell') {
      v.key = P.key;
      // It gives a little at once, creaks, and goes on down.
      const k = P.k;
      y =
        DEEP * (0.28 * smooth(Math.min(1, k * 5)) + 0.72 * smooth(Math.max(0, (k - 0.3) / 0.6))) +
        0.02 * Math.sin(kit.t * 47) * k;
      kit.effects.wisp(
        'key',
        kit.dt,
        20 * k,
        P.x + (Math.sin(kit.t * 91) > 0 ? 1 : -1) * (KEY / 2),
        1.5 + 5 * Math.sin(kit.t * 37),
        0.7,
        0.05,
        0.28,
        0.12,
      );
    } else if (v.since < 1.1)
      y = 1.15 * Math.exp(-v.since * 5.2) * Math.cos(v.since * 15) * Math.min(1, v.since * 22 + 0.3);
    kit.floor(v.key * KEY, 0, y, KEY / 2 - 0.03);
  },
  begins(kit, e, W, v) {
    v.since = 0;
    kit.camera.breath.v += 1.1;
    kit.camera.shove(-Math.PI / 2, 5);
    kit.camera.rattle(0.35);
    for (let i = -3; i < 8; i++)
      for (const side of [-1, 1])
        kit.effects.gust(e.x + side * (KEY / 2), i, side > 0 ? 0 : Math.PI, 0.5, 1, 4.5, 0.45, 0.11);
  },
  hits(kit, e) {
    if (!e.many) return;
    kit.lights.flash(e.x, 1, 2, 2.5, 0.25, kit.stage.lights.lamp.color);
    for (let i = 0; i < 10; i++)
      kit.effects.sparks(e.x + Math.cos((i / 10) * TAU) * 2, 2 + Math.sin((i / 10) * TAU) * 3, 2, 6);
  },
};
