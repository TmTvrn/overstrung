/** A follow spot, worked by somebody up in the dark who has lost whoever it was meant for. */
import { damp } from '../../shared/math.js';
import { col } from '../colours.js';
import { GLEAM } from '../effects/sprites.js';

const LIME = col('#ffe2b4');
export const concert = {
  begin(v) {
    v.star = 0;
  },
  pose(v, P, kit, W) {
    v.star = damp(v.star, P.star ? 1 : 0, 9, kit.dt);
    kit.floor(P.x, P.z, P.lit, P.r * (1 + 0.05 * v.star) * (P.mode === 'tell' ? 1.35 - 0.35 * P.k : 1), v.star);
    if (P.lit < 0.05) return;
    // Dust in the beam, all the way up toward where it comes from.
    const { air } = kit.effects;
    for (let i = 0; i < 9; i++) {
      const k = (i + 0.5) / 9;
      air.put(
        GLEAM,
        P.x + 1.2 * k * k * 5,
        0.4 + k * 9,
        P.z - 5 * k,
        0,
        0,
        0,
        LIME,
        0.016 * P.lit * (1 - k * 0.6),
        P.r * (1.15 - 0.5 * k),
        1,
      );
    }
    if (P.star && W.mode === 'play') kit.effects.wisp('star', kit.dt, 5, P.x, P.z, 1.6, 0.3, 0.12, 0.5);
  },
  hits({ effects, lights, camera }, e, W) {
    const p = W.player;
    lights.flash(p.x, 2, p.z, 3.5, 0.4, LIME);
    camera.breath.v += 0.5;
    effects.sparks(p.x, p.z, 10, 6);
  },
};
