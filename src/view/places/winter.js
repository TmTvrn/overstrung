/** What is in the air of a cabin in the snow: flakes that fall past outside the rim, and everybody's breath. The three floors of the fiddle share it. */
import { PUFF } from '../effects/sprites.js';
import { col } from '../colours.js';
import { ball } from '../build/shapes.js';

const FLAKES = 130;
const BREATH = col('#dbeaff');
export const flake = { shape: () => ball(1, 1, 1, 6), each: FLAKES, colour: col('#f4f9ff'), rough: 0.9 };

const part = n => n - Math.floor(n);
/** Down and a little across, each its own way, and round again: nothing is kept. `inside`: how near the middle it may come, as half sizes. */
export function snow(kit, { from, to, x: wide = 21, tall = 9, wind = 0.6, share = 1 }) {
  const { t } = kit;
  for (let i = 0; i < FLAKES * share; i++) {
    const a = part(i * 0.61803);
    const b = part(i * 0.7548776);
    const c = part(i * 0.5698402);
    const pace = 0.9 + 0.9 * c;
    const fell = part(b + (t * pace) / tall);
    const y = tall * (1 - fell);
    const z = from + (to - from) * c;
    const drift = part(a + (t * wind * pace) / (wide * 2));
    const x = (drift * 2 - 1) * wide + 0.4 * Math.sin(t * 1.3 + i);
    // It melts out of sight at the bottom, and comes from nowhere at the top.
    const k = Math.min(1, fell * 8, (1 - fell) * 8);
    kit.put('flake', x, y - 0.6, z + 0.3 * Math.cos(t * 1.1 + i * 2), (0.035 + 0.05 * a) * k);
  }
}
/** Yours when you have been running, and now and then one of theirs. */
export function breath(v, kit, W, each = 1.5) {
  if (kit.dt <= 0) return;
  v.puff = (v.puff ?? 1) - kit.dt * (1 + 0.12 * Math.hypot(W.player.vx, W.player.vz));
  if (v.puff > 0 || W.mode !== 'play') return;
  v.puff = each;
  const { effects } = kit;
  const p = W.player;
  const dx = Math.cos(p.aim);
  const dz = Math.sin(p.aim);
  for (let i = 0; i < 3; i++)
    effects.air.throw(
      PUFF,
      effects.clock.value + i * 0.07,
      1.1 + i * 0.15,
      p.x + dx * 0.5,
      1.35,
      p.z + dz * 0.5,
      dx * (1.5 + i * 0.4) + p.vx * 0.3,
      0.5,
      dz * (1.5 + i * 0.4) + p.vz * 0.3,
      BREATH,
      1,
      0.13 + i * 0.05,
      0.16,
      effects.rand(),
    );
}
