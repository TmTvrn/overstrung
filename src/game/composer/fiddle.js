import { hyp } from '../../shared/math.js';
import { nearestOnString, stringOf } from '../../sim/strings/wire.js';
import { evade } from './evade.js';
import { answer, through } from './hollow.js';
import { plan, shut } from './plan.js';

const wireOf = h => h.W.strings.find(s => s.mode === 'set' && !s.old);
/** Lies there, and may be picked up. */
const lying = (h, ammo) =>
  h.W.shots.filter(q => q.ammo === ammo && q.lies && !q.held && !q.dead).sort((a, b) => h.far(a) - h.far(b))[0];
/** A wire over it, and it is in the wire. */
function* fetch(h, q) {
  yield* h.until(() => {
    evade(h, q.x, q.z, { dash: false });
    return q.dead || h.far(q) < 1.2;
  }, 5);
  h.stand();
  if (q.dead) return false;
  yield* h.take(q.x, q.z);
  return yield* h.until(() => !h.string || h.string.loads > 0, 0.8);
}

export const fiddle = {
  *spiccato(h) {
    yield* h.wait(0.3);
    yield* h.lay(-Math.PI / 2);
    for (;;) {
      const s = wireOf(h);
      if (!s) yield* h.lay(-Math.PI / 2);
      else {
        // On it, and not moving an inch.
        const n = nearestOnString(h.me.x, h.me.z, s);
        if (n.d > 0.12) yield* h.walk(n.x, n.z, 0.08, 0.3);
      }
      yield;
    }
  },
  *freddo(h) {
    yield* h.wait(0.5);
    for (;;) {
      const mark = h.nearest('thimble');
      const cold = lying(h, 'ice');
      if (!mark || !cold) return;
      if (!(yield* fetch(h, cold))) continue;
      yield* answer(h, h.nearest('thimble'), 0.8);
      yield* h.until(() => h.all('thimble').some(f => f.iced > h.W.t), 0.9);
      const still = h.all('thimble').find(f => f.iced > h.W.t);
      if (!still) continue;
      // Out in the middle of the floor one wire is too few: half the room first, and then him.
      if (!plan(h, [still], { near: 5 })) {
        const half = plan(h, [still], { near: 2.5, most: 220 });
        if (half) {
          yield* h.walk(half.x, half.z, 0.3, 0.4);
          yield* h.lay(half.a);
        }
      }
      yield* shut(h, [still], { near: 6 });
      yield;
    }
  },
  *marcato(h) {
    yield* h.wait(0.5);
    for (;;) {
      if (!h.one('nutcracker')) return;
      const bitten = h.all('nutcracker').find(f => f.mode === 'bite');
      const s = bitten ? stringOf(h.W, bitten.prey) : wireOf(h);
      if (bitten && s) yield* through(h, s.a, s.b);
      else if (!s) {
        const f = h.nearest('nutcracker');
        if (h.far(f) < 5.5 && !h.coming(5).length) yield* h.wire(f.x, f.z);
        else evade(h, f.x - 3.5, f.z, { dash: false });
      } else {
        // On the far side of it from them, so that it is in the way.
        const n = nearestOnString(h.me.x, h.me.z, s);
        const f = h.nearest('nutcracker');
        const side = Math.sign((f.x - n.x) * (h.me.x - n.x) + (f.z - n.z) * (h.me.z - n.z)) || 1;
        const a = Math.atan2(h.me.z - n.z, h.me.x - n.x) + (side > 0 ? Math.PI : 0);
        evade(h, n.x + Math.cos(a) * 1.7, n.z + Math.sin(a) * 1.7, { dash: false });
      }
      yield;
    }
  },
  *duetto(h) {
    yield* h.wait(0.5);
    for (;;) {
      const [a, b] = h.all('mitten');
      if (!b) return;
      if (a.mode === 'aim' && a.wind < 0.6) {
        yield* h.wire(a.x, a.z);
        // They have made up their minds where you are at the very last. Then along the wire, and away.
        yield* h.until(() => a.mode !== 'aim' || a.wind > 0.86, 1);
        const along = Math.atan2(b.z - a.z, b.x - a.x) + Math.PI / 2;
        const inward = Math.sign(-h.me.x * Math.cos(along) - h.me.z * Math.sin(along)) || 1;
        yield* h.dash(Math.cos(along) * inward, Math.sin(along) * inward);
      } else evade(h, -2, 0, { dash: false });
      yield;
    }
  },
  *sottovetro(h) {
    yield* h.wait(0.5);
    const f = h.one('globe');
    for (;;) {
      if (f.jar) {
        yield* h.wait(0.08);
        yield* h.dash(h.me.x > 0 ? -1 : 1, 0);
      } else if (f.lid === 'up') h.stand();
      else evade(h, -7, 1, { dash: false });
      yield;
    }
  },
  *capo(h) {
    yield* h.wait(0.5);
    // Close enough to be at his head before he is.
    const near = 5.5;
    for (;;) {
      const mark = h.all('snowman').find(f => f.head);
      const head = lying(h, 'head');
      if (!mark) return;
      if (head && h.far(head) < 9) {
        if ((yield* fetch(h, head)) && h.string && mark.head) yield* answer(h, mark, 0.4);
      } else if (mark.mode === 'aim' && mark.wind > 0.15 && h.far(mark) < 8) {
        yield* h.take(mark.x, mark.z);
        yield* h.until(() => {
          h.at(mark.x, mark.z);
          return !h.string || h.string.loads > 1;
        }, 2.2);
        if (h.string) yield* answer(h, mark, 0.4);
      } else {
        const d = h.far(mark) || 1;
        evade(h, mark.x + ((h.me.x - mark.x) / d) * near, mark.z + ((h.me.z - mark.z) / d) * near);
      }
      yield;
    }
  },
  *arabesque(h) {
    yield* h.wait(0.5);
    const f = h.one('skates');
    for (;;) {
      if (f.mode === 'aim' && f.wind > 0.5 && f.shown > 0.5) {
        yield* h.take(f.figX, f.figZ);
        yield* h.until(() => {
          if (f.mode === 'cut' && h.far(f) < 3.4) h.push(h.me.x - f.x, h.me.z - f.z);
          else h.stand();
          return f.mode === 'spill' || f.mode === 'glide';
        }, 4);
        h.stand();
        h.now.fire = false;
        yield* h.wait(0.2);
      } else evade(h, -7, 2, { dash: false });
      yield;
    }
  },
  *mezzanotte(h) {
    const f = h.W.enemies[0];
    for (;;) {
      const x = f.x + Math.cos(f.arm) * 4.4;
      const z = f.z + Math.sin(f.arm) * 4.4;
      const d = hyp(x - h.me.x, z - h.me.z);
      if (d < 0.1) h.stand();
      else {
        const k = Math.min(1, d / 0.6);
        h.now.mx = ((x - h.me.x) / d) * k;
        h.now.mz = ((z - h.me.z) / d) * k;
      }
      yield;
    }
  },
};
