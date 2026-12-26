import { insidePolygon } from '../../sim/geometry.js';
import { evade } from './evade.js';
import { shut } from './plan.js';

const ringing = 0.45; // a wire swinging wider than this throws off whoever is on it

const BAYS = [-9.4, 0, 9.4].flatMap(x => [-5.4, 5.4].map(z => ({ x, z, r: 1.2 })));
/** Is there a trap standing open round here? */
const ready = (h, { x, z }) => h.W.cells.some(c => c.area < 55 && c.strings.length && insidePolygon(x, z, c.poly));

export const ukulele = {
  *diminuendo(h) {
    yield* h.wait(0.5);
    yield* h.lay(0);
    yield* h.wait(40);
  },
  *tutti(h) {
    yield* h.wait(0.5);
    const c = h.one('coconut');
    yield* h.until(() => {
      h.at(c.x, c.z);
      return c.mode === 'aim' && c.modeT > 0.4;
    });
    yield* h.take(c.x, c.z);
    yield* h.until(() => h.string?.loads, 3);
    const middle = () => {
      const all = h.all('thimble');
      return { x: all[4].x, z: all[4].z };
    };
    yield* h.draw(0.95, middle);
    yield* h.loose(middle);
    yield* h.wait(4);
  },
  *glissando(h) {
    yield* h.wait(0.5);
    yield* h.lay(0);
    for (;;) {
      const s = h.W.strings.find(o => o.mode === 'set');
      const on = h.all('gecko').find(f => f.road > 0);
      const down = h.all('gecko').find(f => f.stun > 0.9);
      if (down) yield* shut(h, [down], { near: 10 });
      else if (on && s && s.amp < ringing && h.me.cool <= 0) {
        const side = h.me.x < on.x ? 1 : -1;
        yield* h.dash(side, 0);
      } else if (!s) yield* h.lay(0);
      else evade(h, s.a[0] - 1.8, 1);
      yield;
    }
  },
  *sordino(h) {
    // Three wires, each across a bowl; then all three, as fast as hands can.
    const all = h.W.enemies.slice();
    const parts = [
      [-5, 3.8, all[0]],
      [0, 1.8, all[1]],
      [5, -0.2, all[2]],
    ];
    for (const [x, z] of parts.toReversed()) {
      yield* h.walk(x, z);
      yield* h.lay(-Math.PI / 2);
    }
    for (const [x, z, f] of parts) {
      yield* h.walk(x, z, 0.4);
      yield* h.take(f.x, f.z);
      yield* h.until(() => h.string?.loads, 1);
      yield* h.draw(0.4, f);
      yield* h.loose(f);
    }
    yield* h.wait(2);
  },
  *accelerando(h) {
    yield* h.wait(0.45);
    while (h.all().length)
      for (const f of h.all().sort((a, b) => h.far(a) - h.far(b))) {
        if (yield* shut(h, [f], { near: 21 })) break;
        yield* h.walk(f.x * 0.3, f.z * 0.3, 0.3, 0.6);
        yield;
      }
  },
  *conbrio(h) {
    yield* h.wait(0.5);
    yield* h.walk(1.4, 3);
    yield* h.lay(0);
    yield* h.walk(-6.4, 1);
    const [f] = h.all('thimble');
    yield* h.take(0, 1);
    yield* h.until(() => h.string?.loads === 3, 1);
    yield* h.draw(0.9, f);
    yield* h.until(() => h.W.strings.some(s => s.live > h.W.t), 9);
    yield* h.loose(f);
    yield* h.wait(2);
  },
  *acappella(h) {
    yield* h.wait(0.5);
    const f = h.nearest();
    yield* h.take(f.x, f.z);
    yield* h.until(() => {
      const g = h.all('hermit').find(o => o.mode === 'aim' || o.mode === 'slide') || h.nearest();
      h.at(g.x, g.z);
      return false;
    }, 30);
  },
  *subito(h) {
    yield* h.wait(0.5);
    for (;;) {
      const o = h.W.enemies.find(f => f.kind === 'octopus');
      if (!o) return;
      const deep = { x: o.x, z: o.edge * 5.4, r: 0.4 };
      if (o.mode === 'peep' && !ready(h, deep)) {
        if (yield* shut(h, [deep], { near: 14, empty: true, clear: BAYS.filter(b => b.x !== o.x || b.z * o.edge < 0) }))
          continue;
      }
      evade(h, 0, 0);
      yield;
    }
  },
};
