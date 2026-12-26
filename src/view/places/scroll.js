/** Black ice. Water, frost and the shine on both are floor.js's. Here: what drips, what is scraped up, and the weather at the window. */
import { damp, smooth } from '../../shared/math.js';
import { onFloor } from '../../shared/arena.js';
import { col } from '../colours.js';
import { GLEAM, PUFF } from '../effects/sprites.js';
import { breath, flake, snow } from './winter.js';

const ICE = col('#d6f0ff');
const OUTSIDE = { from: -15, to: -9.6, wind: 1.1, tall: 7 };

export const scroll = {
  shapes: { flake },
  begin(v) {
    v.wet = v.left = v.edge = v.ice = 0;
    v.x = v.z = 0;
  },
  pose(v, P, kit, W) {
    const { effects, dt } = kit;
    const on = P.mode === 'on';
    v.wet = damp(v.wet, P.mode === 'tell' ? smooth(P.k * 1.4) : 0, on ? 5 : 2.4, dt);
    v.left = on ? 1 : damp(v.left, 0, 2.2, dt);
    if (P.mode !== 'quiet') [v.x, v.z] = [P.x, P.z];
    if (on) v.ice = P.ice;
    // Rather than stop all at once it wears thin for a second before it goes, so that you can get your feet under you.
    const thin = on && P.long - P.t < 0.9 ? 0.55 + 0.45 * Math.cos((P.long - P.t) * 21) ** 2 : 1;
    v.edge = damp(v.edge, on ? 1 : 0.3, on ? 1.6 : 0.8, dt);
    kit.floor(v.x, v.z, v.wet, v.ice, v.left > 0.01 ? v.left * thin : 0);
    kit.also(v.edge);
    snow(kit, OUTSIDE);
    breath(v, kit, W, on ? 0.9 : 2);
    if (dt <= 0) return;
    const r = effects.rand;
    if (P.mode === 'tell' && r() < 0.35) {
      const x = (r() * 2 - 1) * 11;
      const z = (r() * 2 - 1) * 6;
      if (onFloor(x, z))
        effects.air.throw(GLEAM, effects.clock.value, 0.35, x, 0.05, z, 0, 0, 0, ICE, 1, 0.16, 0.5, r());
    }
    if (!on) return;
    // The front of it smokes with cold, and whoever slides scrapes some up.
    if (P.ice < 24)
      for (let i = 0; i < 5; i++) {
        const a = r() * Math.PI;
        spray(effects, P.x + Math.cos(a) * P.ice, P.z + Math.sin(a) * P.ice, Math.cos(a) * 3, Math.sin(a) * 3, 0.3);
      }
    const p = W.player;
    const fast = Math.hypot(p.vx, p.vz);
    if (fast > 4 && p.mode === 'free' && r() < 0.5) spray(effects, p.x, p.z, -p.vx * 0.3, -p.vz * 0.3, 0.16);
    for (const f of W.enemies) {
      if (!f.slip || r() > 0.25) continue;
      const v2 = Math.hypot(f.slip.vx, f.slip.vz);
      if (v2 > 3.5) spray(effects, f.x, f.z, -f.slip.vx * 0.3, -f.slip.vz * 0.3, 0.16);
    }
  },
  begins({ camera, lights }, e) {
    camera.rattle(0.3);
    lights.flash(e.x, 2, e.z + 2, 5, 0.6, ICE);
  },
  hits({ effects, camera }, e) {
    camera.rattle(0.25);
    effects.flash(e.x, 0.8, e.z, 1.1, 0.9, 0.1);
    for (let i = 0; i < 10; i++) {
      const a = effects.rand() * 6.28;
      spray(effects, e.x, e.z, Math.cos(a) * 4, Math.sin(a) * 4, 0.26);
    }
  },
};
function spray(effects, x, z, vx, vz, size) {
  if (!onFloor(x, z)) return;
  const r = effects.rand;
  effects.air.throw(
    PUFF,
    effects.clock.value,
    0.35 + r() * 0.35,
    x,
    0.12,
    z,
    vx + r() - 0.5,
    0.6 + r() * 1.4,
    vz + r() - 0.5,
    ICE,
    1,
    size * (0.6 + r() * 0.8),
    0.3,
    r(),
  );
}
