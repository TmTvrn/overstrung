/** Somebody breathing, a long way under. The boards rise as it breathes in and sink as it lets go, and there is dust in the wind of it. */
import { damp } from '../../shared/math.js';
import { TAU } from '../../shared/math.js';
import { FLOOR } from '../../shared/arena.js';

export const soundhole = {
  begin(v) {
    v.h = v.dark = 0;
    v.pop = 9;
  },
  pose(v, P, kit) {
    const { effects, dt } = kit;
    v.pop += dt;
    const { wind } = P;
    const want =
      P.mode === 'tell'
        ? 1.9 * P.k ** 1.5 + 0.06 * Math.sin(P.t * 22) * P.k
        : wind > 0
          ? -0.35
          : wind < 0
            ? -1.5 - 0.1 * Math.sin(kit.t * 38)
            : 0;
    v.h = damp(v.h, want, wind > 0 ? 9 : 5, dt);
    v.dark = damp(v.dark, wind < 0 ? 0.92 : 0, wind < 0 ? 3 : 14, dt);
    const pop = v.pop < 0.9 ? 1.7 * Math.exp(-v.pop * 6) * Math.cos(v.pop * 19) : 0;
    kit.floor(0, 0, v.h + pop, v.dark, wind);
    if (!wind || dt <= 0) return;
    const r = effects.rand;
    for (let i = 0; i < 2; i++) {
      const a = r() * TAU;
      const ux = Math.cos(a);
      const uz = Math.sin(a);
      const from = wind > 0 ? 1.2 + r() * 2 : 6 + r() * (FLOOR.half - 7);
      if (r() < Math.abs(wind))
        effects.drawn(ux * from, uz * from * 0.75, ux * wind, uz * wind, wind > 0 ? 6 : from - 1);
    }
  },
  begins({ camera }) {
    camera.breath.v += 1.4;
  },
  hits({ effects, camera, lights }, e, W, v) {
    v.pop = 0;
    camera.breath.v -= 1.6;
    camera.rattle(0.4);
    effects.smoke(0, 0, 14, 7, 0.2, 0.6, 0.14);
    if (e.many) lights.flash(0, 1.4, 0, 4, 0.4, lights.lamp.color);
  },
};
