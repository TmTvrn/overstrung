/** The sea. The sheet of water is floor.js's; what it throws up along its front is here. */
import { edgeAt, SHEET } from '../../sim/places/koa.js';
import { onFloor } from '../../shared/arena.js';
import { col } from '../colours.js';
import { PUFF } from '../effects/sprites.js';

const SPRAY = col('#e8fbff');
export const koa = {
  begin(v) {
    v.peek = 0;
  },
  pose(v, P, kit) {
    // Before it comes it draws breath: a first lick of foam over the edge, that goes back.
    let front = P.front;
    if (P.mode === 'tell')
      front = SHEET.from + 4.4 * Math.sin(Math.min(1, P.k * 1.05) * Math.PI) ** 2 * (0.5 + 0.5 * P.k);
    kit.floor(P.x, front, P.wet, P.mark, Math.sign(P.flow || 0), SHEET.wide);
    if (P.mode === 'quiet') return;
    const { effects } = kit;
    const r = effects.rand;
    const quick = Math.abs(P.flow) / 7;
    for (let n = P.mode === 'tell' ? 1 : Math.ceil(4 * quick); n--; ) {
      if (kit.dt <= 0) break;
      const x = P.x + (r() * 2 - 1) * SHEET.wide * 1.05;
      const z = (P.mode === 'tell' ? front - 2.6 * Math.abs((x - P.x) / SHEET.wide) ** 2.4 : edgeAt(P, x)) - r() * 0.3;
      if (!onFloor(x, z)) continue;
      effects.air.throw(
        PUFF,
        effects.clock.value,
        0.45 + r() * 0.3,
        x,
        0.1,
        z,
        r() - 0.5,
        1 + r() * 2.4 * quick,
        P.flow * 0.5,
        SPRAY,
        1,
        0.16 + r() * 0.2,
        0.32,
        r(),
      );
    }
  },
  begins({ camera }) {
    camera.shove(Math.PI / 2, 2.5);
  },
  hits({ effects }, e) {
    const r = effects.rand;
    for (let i = 0; i < 10; i++) {
      const a = r() * 6.28;
      effects.air.throw(
        PUFF,
        effects.clock.value,
        0.4 + r() * 0.4,
        e.x,
        0.3,
        e.z,
        Math.cos(a) * 3.4,
        2 + r() * 3,
        Math.sin(a) * 3.4,
        SPRAY,
        1,
        0.2 + r() * 0.24,
        0.42,
        r(),
      );
    }
  },
};
