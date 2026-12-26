/** Two holes, drawing. The dark in them turns, and there is a warm light a long way in. */
import { HOLES } from '../../sim/places/cutaway.js';
import { col } from '../colours.js';

const WARM = col('#ff8a30');
export const cutaway = {
  begin(v) {
    v.at = 0;
    v.since = 9;
  },
  pose(v, P, kit) {
    v.since += kit.dt;
    kit.floor(HOLES[0][0], HOLES[0][1], P.open, v.at, Math.max(0, 1 - v.since * 2.2));
    kit.also(HOLES[1][0], HOLES[1][1]);
    if (P.open < 0.1 || kit.dt <= 0) return;
    const { effects } = kit;
    const r = effects.rand;
    for (const [x, z] of HOLES) {
      if (r() > P.open * 0.3) continue;
      const a = r() * 6.28;
      const ux = Math.cos(a);
      const uz = Math.sin(a) * 0.7;
      effects.drawn(x + ux * 4, z + uz * 4 * (Math.sign(uz) === Math.sign(z) ? 0.4 : 1), -ux, -uz, 2.6);
    }
  },
  tells({ camera }) {
    camera.rattle(0.08);
  },
  hits(kit, e, W, v) {
    const { effects, lights, camera } = kit;
    v.at = e.z > 0 ? 1 : 0;
    v.since = 0;
    lights.flash(e.x, 1, e.z, e.shot ? 2.4 : 3.4, 0.3, WARM);
    if (e.fromX !== undefined) effects.gust(e.fromX, e.fromZ, Math.PI / 2, Math.PI, 4, 3, 0.35, 0.1);
    effects.fan(e.x, 0.6, e.z, e.z > 0 ? -Math.PI / 2 : Math.PI / 2, 0.8, e.shot ? 8 : 16, 9);
    effects.smoke(e.x, e.z, e.shot ? 2 : 7, 3, 0.1, 0.45, 0.1);
    if (!e.shot) camera.shove(Math.PI / 2, 2.5);
  },
};
