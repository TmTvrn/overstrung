import { hyp } from '../../shared/math.js';
import { nearestOnSegment } from '../../sim/geometry.js';
import { nearestOnString } from '../../sim/strings/wire.js';
import { evade } from './evade.js';
import { plan, shut } from './plan.js';

/** To the nearest place on a line that has a little room before it, and then through. */
export function* through(h, a, b) {
  const n = nearestOnSegment(h.me.x, h.me.z, a, b);
  if (n.d > 2) evade(h, n.x, n.z, { dash: false });
  else if (h.me.cool <= 0) return yield* h.dash(n.x - h.me.x, n.z - h.me.z);
  else evade(h, h.me.x, h.me.z, { dash: false });
  yield;
}
/** A held wire, in front of it, drawn just enough to throw. */
export function* answer(h, mark, k = 0.6) {
  yield* h.draw(k, mark);
  yield* h.loose(mark);
}

export const hollow = {
  *unplugged(h) {
    yield* h.wait(0.5);
    const f = h.one('jack');
    for (;;) {
      if (f.mode === 'live') yield* through(h, [f.ax, f.az], [f.bx, f.bz]);
      else {
        evade(h, f.x * 0.3, f.z * 0.3, { dash: false });
        yield;
      }
    }
  },
  *crescendo(h) {
    yield* h.wait(0.5);
    yield* h.take(-9, 0);
    for (;;) {
      h.at(-9, 0);
      if (h.string?.loads >= 12) yield* answer(h, h.nearest());
      yield;
    }
  },
  *obbligato(h) {
    yield* h.wait(0.5);
    const f = h.one('jack');
    for (;;) {
      const live = f.mode === 'live' && h.W.strings.find(s => s.cable && s.mode === 'set');
      let done = false;
      if (live)
        for (const mark of h.all('thimble')) {
          if (!plan(h, [mark], { near: 6 })) continue;
          yield* shut(h, [mark], { near: 6 });
          done = true;
          break;
        }
      // It strings toward wherever you are: so be where the thimble is.
      if (!done) evade(h, f.x < 0 ? 5 : -5, 0.5, { dash: false });
      yield;
    }
  },
  *divisi(h) {
    yield* h.wait(0.5);
    for (;;) {
      const [a, b] = h.all('dice');
      if (!a) return;
      if (b && !a.stuck && !b.stuck) {
        const x = (a.x + b.x) / 2;
        const z = (a.z + b.z) / 2;
        // Along the cord from outside it, or across it from between: the wire has to go down between the two.
        const cord = Math.atan2(b.z - a.z, b.x - a.x);
        if (
          hyp(b.x - a.x, b.z - a.z) > 3.4 &&
          hyp(x - h.me.x, z - h.me.z) < 5 &&
          a.mode !== 'roll' &&
          b.mode !== 'roll'
        ) {
          const off = Math.sign((h.me.x - x) * -Math.sin(cord) + (h.me.z - z) * Math.cos(cord)) || 1;
          const at = [x - Math.sin(cord) * off * 1.6, z + Math.cos(cord) * off * 1.6];
          yield* h.walk(at[0], at[1], 0.3, 0.6);
          if (hyp(at[0] - h.me.x, at[1] - h.me.z) < 0.7) yield* h.lay(cord);
        } else evade(h, x - Math.sin(cord) * 2.6, z + Math.cos(cord) * 2.6);
      } else {
        const mark = [a, b].filter(Boolean).find(f => plan(h, [f], { near: 6 }));
        if (mark) yield* shut(h, [mark], { near: 6 });
        else evade(h, 0, 2);
      }
      yield;
    }
  },
  *ritardando(h) {
    yield* h.wait(0.5);
    const f = h.one('valve');
    yield* h.until(() => {
      evade(h, -5, 0);
      return f.mode === 'aim' && f.modeT > 0.4;
    }, 9);
    h.stand();
    yield* h.take(f.x, f.z);
    yield* h.until(() => h.string?.loads, 3);
    const hot = h.W.shots.find(q => q.ammo === 'hot');
    const mark = { x: 8, z: 0 };
    yield* h.until(() => {
      h.lead(mark);
      return !hot || hot.fuse > 2.6;
    }, 4);
    yield* h.draw(0.6, mark, 0.6);
    yield* h.until(() => hot.fuse > 3.2, 1);
    yield* h.loose();
    yield* h.wait(2);
  },
  *tremolo(h) {
    yield* h.wait(0.5);
    const [from, ...marks] = h.all('thimble');
    for (const mark of marks)
      while (!mark.dead) {
        yield* h.walk(-3, 1, 0.5, 2);
        yield* h.take(from.x, from.z);
        // Lead in it, and then the buzz; it may only be let go while it has both.
        const ready = yield* h.until(() => {
          h.lead(h.string?.loads ? mark : from);
          return !h.string || (h.string.loads > 0 && h.string.buzz > 1);
        }, 9);
        if (ready && h.string) yield* answer(h, mark, 0.5);
        yield* h.wait(0.6);
      }
  },
  *response(h) {
    yield* h.wait(0.5);
    for (;;) {
      const f = h.nearest('thimble');
      yield* h.take(f.x, f.z);
      yield* h.until(() => {
        const o = h.nearest('thimble');
        h.at(o.x, o.z);
        return (
          !h.string ||
          (h.string.loads > 0 && !h.coming(14).length && !h.all().some(t => t.mode === 'spit' || t.mode === 'aim'))
        );
      }, 6);
      yield* answer(h, h.nearest('thimble'), 0.4);
    }
  },
  *feedback(h) {
    yield* h.wait(0.5);
    const f = h.one('amp');
    for (;;) {
      const s = h.W.strings.find(o => o.mode === 'set' && !o.old);
      if (!s) {
        if ((f.mode === 'walk' || f.mode === 'open') && !h.coming(7).length) yield* h.wire(f.x, f.z);
        else evade(h, -Math.sign(f.x) * 6, -1);
      } else if (f.mode === 'wired' && f.lead === s.id && f.modeT > 0.1) yield* through(h, s.a, s.b);
      else {
        const n = nearestOnString(h.me.x, h.me.z, s);
        // Near it, and quiet it before it goes off.
        if (s.howl > 0.8 && f.mode !== 'reach') yield* through(h, s.a, s.b);
        else evade(h, n.x + (h.me.x - n.x) * 1.4, n.z + (h.me.z - n.z) * 1.4, { dash: false });
      }
      yield;
    }
  },
};
