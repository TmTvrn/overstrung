/** Nylon, and what gathers in it. The pile stands on end wherever it is, and then there is a small stroke of lightning. */
import { damp, smooth } from '../../shared/math.js';
import { HEIGHT, onFloor } from '../../shared/arena.js';
import { col } from '../colours.js';
import { STREAK, GLEAM } from '../effects/sprites.js';
import { stained } from '../build/paint.js';
import { rod } from '../build/shapes.js';

const HAIRS = 230;
const WIDE = 2.3;
const hair = () => stained([[rod(0.075, 0.012, 1, 5).translate(0, 0.5, 0), col('#ffffff')]]);
const ARC = col('#9fb4ff').multiplyScalar(1.5);
const HOT = col('#ffffff').multiplyScalar(2);

export const shag = {
  shapes: {
    hairA: { shape: hair, each: HAIRS, colour: col('#d8337c'), rough: 0.55 },
    hairB: { shape: hair, each: HAIRS, colour: col('#ff9a3a'), rough: 0.55 },
  },
  begin(v) {
    v.k = 0;
    v.since = 9;
    v.x = v.z = v.toX = v.toZ = 0;
  },
  pose(v, P, kit) {
    const { effects, dt } = kit;
    v.since += dt;
    v.k = damp(v.k, P.mode === 'tell' ? smooth(P.k) : 0, P.mode === 'tell' ? 12 : 16, dt);
    if (P.mode === 'tell') {
      v.x = P.x;
      v.z = P.z;
    }
    const after = Math.max(0, 1 - v.since * 2.4);
    kit.floor(v.x, v.z, v.k, WIDE, after);
    kit.also(v.toX, v.toZ);
    if (v.k > 0.02)
      for (let i = 0; i < HAIRS; i++) {
        // Round and round from the middle, as seeds sit in a sunflower.
        const r = WIDE * Math.sqrt((i + 0.5) / HAIRS);
        const a = i * 2.39996;
        const x = v.x + Math.cos(a) * r;
        const z = v.z + Math.sin(a) * r;
        if (!onFloor(x, z)) continue;
        const near = 1 - (r / WIDE) ** 2;
        const quiver = 0.16 * v.k * Math.sin(kit.t * 60 + i * 1.7);
        const tall = v.k * (0.35 + 1.15 * near) * (0.75 + 0.25 * Math.sin(i * 7.7));
        const lean = 0.42 * (r / WIDE);
        kit.stretch(
          i % 3 ? 'hairA' : 'hairB',
          x,
          0,
          z,
          1,
          tall,
          1,
          Math.sin(a) * lean + quiver,
          0,
          -Math.cos(a) * lean + quiver,
          'XYZ',
        );
      }
    if (P.mode === 'tell' && dt > 0 && effects.rand() < 0.15 + 0.5 * P.k) spit(effects, v, P.k);
    if (v.since < 0.22) bolt(kit, v, 1 - v.since / 0.22);
  },
  tells(kit, e) {
    kit.lights.flash(e.x, 1, e.z, 1.5, 0.5, ARC);
  },
  hits({ effects, camera, lights }, e, W, v) {
    v.since = 0;
    v.toX = e.x;
    v.toZ = e.z;
    v.x = e.fromX;
    v.z = e.fromZ;
    lights.flash(e.x, 1.4, e.z, 7, 0.35, ARC);
    camera.rattle(0.45);
    effects.flash(e.x, 0.9, e.z, 1.7, 1, 0.12);
    effects.sparks(e.x, e.z, 24, 11);
    effects.smoke(e.fromX, e.fromZ, 5, 2, 0.2, 0.5, 0.1);
  },
};
/** A little one, from hair to hair. */
function spit(effects, v, k) {
  const r = effects.rand;
  const a = r() * 6.28;
  const d = r() * WIDE * 0.8;
  const x = v.x + Math.cos(a) * d;
  const z = v.z + Math.sin(a) * d;
  effects.air.throw(
    STREAK,
    effects.clock.value,
    0.07,
    x,
    0.4 + r(),
    z,
    r() - 0.5,
    r() - 0.5,
    r() - 0.5,
    HOT,
    1.2 * k,
    0.05,
    0,
    0,
  );
  effects.air.throw(GLEAM, effects.clock.value, 0.1, x, 0.7, z, 0, 0, 0, ARC, 1, 0.5, 0.9 * k, 0);
}
/** From where it gathered to where it went, never twice by the same way. */
function bolt({ effects }, v, k) {
  const r = effects.rand;
  const dx = v.toX - v.x;
  const dz = v.toZ - v.z;
  const long = Math.hypot(dx, dz);
  const n = Math.max(4, Math.ceil(long / 0.5));
  for (let way = 0; way < 2; way++) {
    let [x, y, z] = [v.x, 0.9, v.z];
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      const off = i === n ? 0 : 0.42;
      const nx = v.x + dx * u + (r() - 0.5) * 2 * off;
      const ny = HEIGHT + 0.5 * Math.sin(u * Math.PI) + (r() - 0.5) * off;
      const nz = v.z + dz * u + (r() - 0.5) * 2 * off;
      effects.air.put(
        STREAK,
        nx,
        ny,
        nz,
        nx - x,
        ny - y,
        nz - z,
        way ? ARC : HOT,
        (way ? 1 : 2) * k,
        way ? 0.16 : 0.07,
        0,
      );
      [x, y, z] = [nx, ny, nz];
    }
  }
}
