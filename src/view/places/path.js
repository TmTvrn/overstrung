/** The two lifts: a lid that goes down between planks, and four paper lanterns that light round the one that is waiting. */
import { damp, smooth } from '../../shared/math.js';
import { LIFTS } from '../../sim/places/path.js';
import { GLEAM } from '../effects/sprites.js';
import { stained } from '../build/paint.js';
import { ball, rod, turned } from '../build/shapes.js';
import { col } from '../colours.js';

const HALF = 1.72; // half as wide as the lid is drawn
const CORNER = 2.25;
const LOW = 4.6; // how far down it goes
const lantern = () =>
  stained([
    [
      turned(
        [
          [0.2, 0.16],
          [0.42, 0.34],
          [0.5, 0.62],
          [0.42, 0.9],
          [0.2, 1.08],
        ],
        18,
      ),
      col('#ffd9a0'),
    ],
    [rod(0.24, 0.24, 0.14, 14).translate(0, 0.12, 0), col('#2a1014')],
    [rod(0.24, 0.24, 0.14, 14).translate(0, 1.12, 0), col('#2a1014')],
    ...[0.42, 0.62, 0.82].map(y => [
      ball(y === 0.62 ? 0.507 : 0.463, 0.018, y === 0.62 ? 0.507 : 0.463, 20).translate(0, y, 0),
      col('#b9713c'),
    ]),
  ]);
const FLAME = col('#ff9a3c');

export const path = {
  shapes: { lantern: { shape: lantern, each: 4, rough: 0.7 } },
  begin(v) {
    v.low = v.lit = 0;
    v.out = LIFTS.map(() => 0);
  },
  pose(v, P, kit) {
    const { dt, effects } = kit;
    const armed = P.mode === 'tell' || P.part === 'armed' || P.part === 'creaks';
    const down = P.part === 'down' && P.mode === 'on';
    const rising = down && P.since > P.stays - 0.75;
    const want = P.part === 'creaks' ? 0.22 + 0.07 * Math.sin(kit.t * 50) : down && !rising ? LOW : 0;
    v.low = damp(v.low, want, down && !rising ? 11 : 9, dt);
    v.lit = damp(v.lit, armed ? 0.75 + 0.25 * Math.sin(kit.t * 7) : down ? 0.55 : 0, 6, dt);
    const [x, z] = LIFTS[P.lift];
    const [ox, oz] = LIFTS[1 - P.lift];
    kit.floor(x, z, v.low, v.lit, HALF);
    kit.also(ox, oz);
    // They come up out of the boards one by one, and go back the same way.
    const show = P.mode === 'tell' ? P.k * 3.2 : P.mode === 'on' && !(down && P.since > P.stays - 0.3) ? 9 : 0;
    v.show = damp(v.show || 0, show, show ? 20 : 7, dt);
    for (let i = 0; i < 4; i++) {
      const up = smooth(Math.min(1, Math.max(0, v.show - i * 0.45) * 2));
      if (up < 0.02) continue;
      const sx = i === 0 || i === 3 ? -1 : 1;
      const sz = i < 2 ? -1 : 1;
      const lx = x + sx * CORNER;
      const lz = z + sz * CORNER;
      const sway = 0.06 * Math.sin(kit.t * 2.1 + i * 1.9);
      kit.stretch('lantern', lx, -0.9 * (1 - up), lz, 0.8 * up + 0.05, 0.8 * up + 0.05, 0.8 * up + 0.05, sway, 0, sway);
      const glow = v.lit * up * (0.88 + 0.12 * Math.sin(kit.t * 11 + i * 3));
      effects.air.put(GLEAM, lx, 0.6, lz, 0, 0, 0, FLAME, 0.75 * glow, 0.62, 1);
      effects.air.put(GLEAM, lx, 0.6, lz, 0, 0, 0, FLAME, 0.17 * glow, 1.7, 1);
      effects.shade(lx, lz, 0.5 * up);
    }
  },
  hits({ effects, camera, lights }, e) {
    if (e.creak) {
      camera.rattle(0.12);
      effects.smoke(e.x, e.z, 4, 1.4, 0.05, 0.35, 0.09);
      return;
    }
    camera.shove(Math.PI / 2, 4);
    camera.rattle(0.28);
    for (let i = 0; i < 8; i++)
      effects.smoke(e.x + Math.cos(i * 0.785) * HALF, e.z + Math.sin(i * 0.785) * HALF, 1, 1.8, 0.1, 0.5, 0.12);
    if (!e.up) return;
    lights.flash(e.x, 1.4, e.z, 5, 0.6, FLAME);
    effects.sparks(e.x, e.z, 26, 9);
  },
};
