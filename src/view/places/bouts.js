/** The bow. Its hair is floor.js's, lying across the boards; the stick over it, and the rosin it throws, are here. */
import { clamp, smooth } from '../../shared/math.js';
import { onFloor } from '../../shared/arena.js';
import { HAIR, STROKE } from '../../sim/places/bouts.js';
import { PUFF } from '../effects/sprites.js';
import { stained } from '../build/paint.js';
import { ball, cut, rod } from '../build/shapes.js';
import { col } from '../colours.js';

const LONG = 25; // units, from the frog to the tip
const ROSIN = col('#fff0cf');
const stick = () => {
  const parts = [];
  // Bent in toward the hair in the middle, as a bow is.
  for (let i = 0; i < 12; i++) {
    const at = k => 0.62 + 1.0 * (k * 2 - 1) ** 2 + (k > 0.94 ? (0.94 - k) * 4 : 0);
    const a = i / 12;
    const b = (i + 1) / 12;
    const rise = at(b) - at(a);
    const long = Math.hypot(LONG / 12, rise);
    parts.push([
      rod(0.17 - 0.05 * a, 0.17 - 0.05 * b, long * 1.03, 10)
        .rotateX(Math.PI / 2 - Math.atan2(rise, LONG / 12))
        .translate(0, (at(a) + at(b)) / 2, (i + 0.5 - 6) * (LONG / 12)),
      col(i % 2 ? '#7a2c10' : '#84330f'),
    ]);
  }
  const block = (line, thick, c, z) =>
    parts.push([
      cut(line, thick, 0.05)
        .rotateY(-Math.PI / 2)
        .translate(0, 0, z),
      col(c),
    ]);
  const frog = [
    [0, 0.05],
    [2.1, 0.05],
    [2.1, 1.45],
    [0.5, 1.35],
    [0, 0.7],
  ];
  block(frog, 0.75, '#1b1216', -LONG / 2 - 0.4);
  parts.push([ball(0.05, 0.24, 0.24, 14).translate(0.4, 0.75, -LONG / 2 + 0.6), col('#e9f2ee')]);
  parts.push([
    rod(0.2, 0.2, 0.7, 12)
      .rotateX(Math.PI / 2)
      .translate(0, 1.6, -LONG / 2 - 0.7),
    col('#d9b26a'),
  ]);
  const tip = [
    [0, 0.05],
    [0.7, 0.05],
    [0.35, 1.5],
    [0, 1.4],
  ];
  block(tip, 0.5, '#84330f', LONG / 2 - 0.4);
  return stained(parts);
};

export const bouts = {
  shapes: { bow: { shape: stick, rough: 0.3 } },
  begin(v) {
    v.drawn = 0;
    v.gone = 9;
    v.x = 0;
    v.way = 1;
  },
  pose(v, P, kit) {
    const { effects, dt } = kit;
    v.gone += dt;
    if (P.mode !== 'quiet') {
      v.gone = 0;
      v.x = P.x;
      v.way = P.way;
    }
    // It comes in over everybody's heads, hangs, and is set down; afterwards it is lifted off again.
    let down = 1;
    if (P.mode === 'tell') down = 0.55 * smooth(P.k * 1.7) + 0.45 * smooth((P.k - 0.72) / 0.28);
    else if (P.mode === 'quiet') down = 1 - smooth(v.gone / 0.45);
    if (P.mode === 'tell') v.drawn = -v.way * TRAVEL;
    else if (P.mode === 'on') {
      const back = P.t >= STROKE;
      const k = clamp((P.t - (back ? STROKE : 0)) / STROKE);
      v.drawn = v.way * (back ? -1 : 1) * -Math.cos(k * Math.PI) * TRAVEL;
    }
    const hard = Math.abs(P.flow || 0) / 9.5;
    kit.floor(v.x, 0, down, v.drawn, HAIR, hard);
    if (down <= 0.002) return;
    const up = (1 - down) * 7;
    const tilt = P.mode === 'on' ? 0.03 * Math.sin(kit.t * 31) * hard : 0;
    kit.put('bow', v.x + 0.35, 0.95 + up, v.drawn - up * 0.4, 1, (1 - down) * 0.2, 0, 0.26 + tilt);
    if (dt <= 0 || P.mode === 'quiet') return;
    const r = effects.rand;
    // Rosin: a little falls from it while it hangs there, and a cloud while it is drawn.
    for (let n = P.mode === 'tell' ? (r() < 0.4 ? 1 : 0) : Math.round(3 * hard); n--; ) {
      const z = (r() * 2 - 1) * 7;
      const x = v.x + (r() * 2 - 1) * HAIR;
      if (!onFloor(x, z)) continue;
      effects.air.throw(
        PUFF,
        effects.clock.value,
        0.5 + r() * 0.5,
        x,
        P.mode === 'tell' ? 1.2 + up * 0.5 : 0.2,
        z,
        (x - v.x) * 2.2,
        P.mode === 'tell' ? -1 : 0.8,
        (P.flow || 0) * 0.35,
        ROSIN,
        1,
        0.1 + r() * 0.16,
        0.3,
        r(),
      );
    }
  },
  begins({ camera }) {
    camera.rattle(0.25);
  },
  hits({ effects, camera, lights }, e) {
    if (e.string) {
      effects.sparks(e.x, e.z, 8, 6);
      lights.flash(e.x, 0.8, e.z, 1.8, 0.3, ROSIN);
      return;
    }
    camera.shove(Math.PI / 2, 1.6);
    effects.flash(e.x, 0.8, e.z, 0.9, 0.8, 0.1);
    effects.sparks(e.x, e.z, 10, 8);
  },
};
const TRAVEL = 3.8; // units either side of the middle, as it is drawn
