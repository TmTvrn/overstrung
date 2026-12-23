/** Sparks, dust and splinters for each event, until fx.on makes its own. Delete this file, and `marks` in stage.js, when it does. */
import { clamp } from './util.js';

const inward = v => -Math.sign(v);

export function marks(fx, e) {
  const dx = Math.cos(e.dir || 0),
    dz = Math.sin(e.dir || 0);
  switch (e.type) {
    case 'fire':
      fx.smoke(e.x, e.z, 3, 1.4, 0.1, 0.35, 0.07);
      break;
    case 'bite':
      fx.sparks(e.x, e.z, 11, 6, inward(e.x) * 0.4, inward(e.z) * 0.4);
      fx.smoke(e.x, e.z, 2, 0.8, 0.4, 0.3, 0.08);
      break;
    case 'cut':
      fx.sparks(e.x, e.z, 16, 8);
      break;
    case 'catch':
      fx.sparks(e.x, e.z, e.heavy ? 12 : 3, e.heavy ? 6 : 2.6);
      break;
    case 'loose':
      if (e.power <= 0.3) break;
      fx.smoke(e.x, e.z, 5, 3 * e.power, 0.1, 0.5, 0.09);
      if (e.count) fx.sparks(e.x, e.z, 5 + e.count * 2, 7, dx, dz);
      break;
    case 'twang':
      fx.sparks(e.x, e.z, e.parry ? 20 : 7, e.parry ? 9 : 6);
      break;
    case 'dash':
      fx.smoke(e.x, e.z, 7, 3, 0.1, 0.5, 0.09);
      break;
    case 'step':
      fx.smoke(e.x, e.z, 1, 0.5, 0.05, 0.2, 0.045);
      break;
    case 'spit':
      fx.smoke(e.x + dx * 1.2, e.z + dz * 1.2, 3, 1.2, 0.8, 0.25, 0.1);
      fx.sparks(e.x + dx * 1.2, e.z + dz * 1.2, 4, 4, dx, dz, 0.8);
      break;
    case 'snip':
      fx.sparks(e.x, e.z, 9, 6);
      break;
    case 'bump': {
      if (Math.abs(e.x) < 10.6 && Math.abs(e.z) < 5.6) {
        fx.smoke(e.x, e.z, e.heavy ? 9 : 6, e.speed * 0.32, 0.08, 0.45, 0.1);
        if (e.heavy) fx.splinters(e.x, e.z, 3, 3);
        break;
      }
      const n = clamp(e.speed / 14);
      fx.sparks(e.x, e.z, (3 + n * 9) | 0, 3 + n * 5, inward(e.x) * 0.3, inward(e.z) * 0.3);
      if (n > 0.8) fx.splinters(e.x, e.z, 3, 3);
      break;
    }
    case 'hit':
      fx.sparks(e.x, e.z, 8 + e.dmg * 4, 8, dx, dz, 1);
      fx.smoke(e.x, e.z, 3, 2, 0.5, 0.35, 0.08);
      break;
    case 'die': {
      const big = e.kind === 'metronome';
      fx.smoke(e.x, e.z, big ? 26 : 9, big ? 6 : 3.6, 0.3, big ? 1.2 : 0.65, 0.12);
      fx.splinters(e.x, e.z, big ? 60 : 10, big ? 9 : 6, dx, dz);
      fx.sparks(e.x, e.z, big ? 50 : 16, 9, dx, dz, 1);
      break;
    }
    case 'hurt':
      fx.sparks(e.x, e.z, 14, 7);
      fx.smoke(e.x, e.z, 6, 3, 0.3, 0.5, 0.1);
      break;
    case 'mend':
      fx.sparks(e.x, e.z, 6, 3);
      break;
    case 'open':
      fx.smoke(e.x, e.z + 2, 14, 4, 1, 0.7, 0.12);
      fx.splinters(e.x, e.z + 2, 16, 7, 0, 1);
      fx.sparks(e.x, e.z + 2, 26, 9, 0, 1, 2);
      break;
  }
}
