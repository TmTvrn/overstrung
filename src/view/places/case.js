/** The case at night: the lid's shadow, the snow that comes off it, and then the northern lights, which floor.js draws. */
import { damp, smooth } from '../../shared/math.js';
import { col } from '../colours.js';
import { auroraAt, dropAt } from '../../sim/places/case.js';
import { GLEAM, PUFF } from '../effects/sprites.js';
import { breath, flake, snow } from './winter.js';
import { ball } from '../build/shapes.js';

const SNOW = col('#cfdcf2');
const GREEN = col('#4dffb0');
const LUMPS = 34;
const AIR = { from: -13, to: 11, x: 22, wind: 0.9 };

export const velvet = {
  shapes: { flake, lump: { shape: () => ball(1, 0.8, 0.9, 10), each: LUMPS, colour: col('#e6eefb'), rough: 0.95 } },
  begin(v) {
    v.dark = v.snow = v.nod = v.z = 0;
    v.t = 9;
    v.way = 1;
  },
  pose(v, P, kit, W) {
    const { effects, dt } = kit;
    const on = P.mode === 'on';
    v.t = on ? P.t : v.t + dt;
    if (on) v.way = P.way;
    // It nods twice, further the second time, before it goes.
    const k = P.mode === 'tell' ? P.k : 0;
    const nod = k < 0.5 ? 0.55 * Math.sin(k * 2 * Math.PI) ** 2 + 0.35 * k * 2 : 0.35 + 0.65 * smooth((k - 0.5) / 0.4);
    v.nod = damp(v.nod, P.mode === 'tell' ? nod : 0, P.mode === 'tell' ? 20 : 5, dt);
    v.dark = damp(v.dark, on && P.t > 0.15 && P.long - P.t > 0.5 ? 1 : 0, on ? 4.5 : 3, dt);
    v.snow = on ? Math.min(1, P.t * 9) * (1 - 0.75 * smooth((P.t - 1.5) / 4.5)) : damp(v.snow, 0, 1.6, dt);
    if (on) v.z = P.z;
    kit.floor(v.t, v.z, v.dark, on ? P.lit : 0, v.snow, v.nod);
    kit.also(v.way);
    kit.night = 0.52 * v.dark;
    snow(kit, AIR);
    breath(v, kit, W, 2);
    if (on && P.t < 0.6) tumble(kit, P.t);
    if (dt <= 0) return;
    const r = effects.rand;
    if (P.mode === 'tell' && r() < 0.2 + 0.7 * k) {
      const x = (r() * 2 - 1) * 10;
      puff(effects, x, 2.6, -6.8 + r(), 0, 1.4, 0.12);
    }
    if (on && P.lit > 0.3)
      for (let i = 0; i < 2; i++) {
        const x = (r() * 2 - 1) * 12;
        const z = auroraAt(P, x) + (r() - 0.5) * 2;
        effects.air.throw(GLEAM, effects.clock.value, 0.6, x, 0.2 + r() * 2.4, z, 0, 0.6, 0, GREEN, 1, 0.05, 1.1, r());
      }
  },
  tells({ camera }) {
    camera.shove(-Math.PI / 2, 1);
  },
  begins({ camera, effects }) {
    camera.shove(Math.PI / 2, 4);
    camera.rattle(0.5);
    const r = effects.rand;
    for (let i = 0; i < 46; i++) {
      const x = (r() * 2 - 1) * 11.5;
      puff(effects, x, 0.2, dropAt(x) - r() * 3, (r() - 0.5) * 3, 4 + r() * 4, 0.35 + r() * 0.4);
    }
  },
  hits({ effects, lights }, e) {
    if (e.bolt) {
      lights.flash(e.x, 1, e.z, 2.4, 0.25, GREEN);
      effects.flash(e.x, 0.8, e.z, 0.8, 0.8, 0.1);
    } else if (e.string) lights.flash(e.x, 1, e.z, 4, 0.7, GREEN);
    else effects.flash(e.x, 0.9, e.z, 1.3, 0.9, 0.12);
  },
};
/** Off the lid and down, all along it. */
function tumble(kit, t) {
  for (let i = 0; i < LUMPS; i++) {
    const a = (i * 0.61803) % 1;
    const b = (i * 0.7548776) % 1;
    const at = t - b * 0.12;
    if (at < 0) continue;
    const x = (a * 2 - 1) * 11.4;
    const y = Math.max(0.12, 3.2 - 30 * at * at);
    const z = -7.4 + (dropAt(x) + 6.4) * Math.min(1, at * 2.6) * (0.35 + 0.65 * b);
    const size = (0.24 + 0.4 * ((i * 0.38) % 1)) * Math.min(1, (0.6 - t) * 5);
    kit.put('lump', x, y, z, size, i + at * 6, i * 2, 0);
  }
}
function puff(effects, x, y, z, vx, vz, size) {
  const r = effects.rand;
  const life = 0.6 + r() * 0.7;
  effects.air.throw(PUFF, effects.clock.value, life, x, y, z, vx, 0.6 + r() * 1.5, vz, SNOW, 1, size, 0.4, r());
}
