import { hyp } from '../../shared/math.js';
import { nearestOnString } from '../../sim/strings/wire.js';
import { evade } from './evade.js';

/** A wire, drawn hard, and go where it points. */
function* shootSelf(h, trio) {
  const mark = trio.find(f => !f.dead);
  if (!mark) return;
  yield* h.take(mark.x, mark.z);
  yield* h.draw(0.97, mark);
  yield* h.until(() => h.me.cool <= 0, 1);
  // All three in a line, or as good as.
  const off = () => {
    const c = Math.cos(h.to);
    const n = Math.sin(h.to);
    return Math.max(...trio.map(f => (f.dead ? 0 : Math.abs((f.x - h.me.x) * -n + (f.z - h.me.z) * c))));
  };
  yield* h.until(() => {
    const left = trio.filter(f => !f.dead);
    let x = 0;
    let z = 0;
    for (const f of left) {
      const d = h.far(f) || 1;
      x += (f.x - h.me.x) / d;
      z += (f.z - h.me.z) / d;
    }
    h.to = Math.atan2(z, x);
    return off() < 0.7;
  }, 4);
  yield* h.wait(0.05);
  h.now.dash = true;
  yield;
  h.now.fire = false;
  yield* h.until(() => h.me.mode !== 'dash', 0.5);
}

export const piano = {
  *pizzicato(h) {
    yield* h.wait(0.5);
    yield* h.lay(0.6);
    yield* h.wait(2);
  },
  *staccato(h) {
    yield* h.wait(0.5);
    const clear = (x, z) =>
      Math.min(9, ...h.W.strings.filter(s => s.mode === 'set').map(s => nearestOnString(x, z, s).d));
    const spots = [-6, -4, -2, 0, 2, 4, 6].flatMap(x => [[x, 4.6], [x, 2.6], [x, 0.6]]); // prettier-ignore
    for (;;) {
      const p = h.me;
      const [c] = h.coming(6);
      if (c && c.t < 0.32 && c.t > 0.1 && c.miss < 0.7 && p.mode === 'free' && clear(p.x, p.z) > 2.4) {
        h.at(c.q.x, c.q.z);
        h.stand();
        h.now.fire = true;
        yield* h.wait(0.05);
        h.now.fire = false;
        yield* h.until(() => p.mode === 'free', 1);
        yield* h.wait(0.12);
        continue;
      }
      if (c) h.at(c.q.x, c.q.z);
      const [x, z] = spots.reduce((a, b) => (worth(b) > worth(a) ? b : a));
      if (c && clear(p.x, p.z) > 2.4 && c.miss < 0.7) h.stand();
      else evade(h, x, z);
      yield;
    }
    function worth([x, z]) {
      return Math.min(3, clear(x, z)) * 4 - hyp(x - h.me.x, z - h.me.z);
    }
  },
  *volante(h) {
    yield* h.wait(0.5);
    const all = h.all();
    for (;;) {
      yield* shootSelf(h, all.slice(0, 3));
      if (h.me.x < 0) yield* h.walk(1.2, -3);
      yield* shootSelf(h, all.slice(3));
      yield* h.walk(-8, 3.4);
    }
  },
  *rubato(h) {
    yield* h.wait(0.5);
    for (;;) {
      // Not till one of them has made up its mind.
      yield* h.until(() => {
        evade(h, -6, 0);
        return (
          h.all().some(f => f.mode === 'wind' && f.modeT > 0.25 && h.far(f) > 4) && !h.now.dash && h.me.mode === 'free'
        );
      }, 20);
      h.stand();
      const f = h.all().find(o => o.mode === 'wind');
      if (!f) continue;
      yield* h.take(f.x, f.z);
      const got = yield* h.until(() => {
        h.at(f.x, f.z);
        return h.string?.loads || !h.string;
      }, 3);
      if (!got || !h.string) continue;
      yield* h.until(() => h.one(), 6);
      yield* h.draw(0.95, () => h.nearest());
      yield* h.loose(() => h.nearest());
      yield* h.wait(0.3);
    }
  },
  *legato(h) {
    yield* h.wait(0.3);
    for (let i = 0; i < 4; i++) {
      yield* h.walk(9.4, 1.2);
      yield* h.take(9.4, -6);
      yield* h.until(() => h.string?.loads >= 3, 6);
      const s = h.string;
      if (!s) continue;
      yield* h.until(() => {
        h.push(-1, 0);
        return h.me.x < -3 || !h.string;
      }, 4);
      yield* h.draw(0.9, () => h.one('cushion') || h.one());
      yield* h.loose(() => h.one('cushion') || h.one());
      yield* h.wait(0.3);
    }
  },
  *sforzando(h) {
    yield* h.wait(0.5);
    yield* h.walk(-6.9, -2.2);
    yield* h.lay(-Math.PI / 2);
    yield* h.wait(3);
  },
  *tacet(h) {
    for (;;) {
      evade(h, 0, 2);
      yield;
    }
  },
  *perpetuum(h) {
    const [f] = h.W.enemies;
    for (;;) {
      const p = h.me;
      const off = Math.atan2(p.z - f.z, p.x - f.x) - f.arm;
      if (!f.resting && off / f.armV > 0 && off / f.armV < 0.1 && p.cool <= 0) {
        h.push(f.armV > 0 ? 1 : -1, 0); // to meet it
        h.now.dash = true;
        yield;
        yield* h.until(() => h.me.mode !== 'dash', 0.4);
      } else evade(h, -0.8, 2.4, { dash: false });
      yield;
    }
  },
};
