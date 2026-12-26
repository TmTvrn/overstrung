import { rimAt, toRim } from '../../shared/arena.js';
import { hyp, turn } from '../../shared/math.js';
import { nearestOnSegment } from '../../sim/geometry.js';
import { nearestOnString } from '../../sim/strings/wire.js';
import { evade } from './evade.js';
import { plan, shut } from './plan.js';

/** Holding a wire with something in it: which way to throw it to hit `f` off one wall, and nobody on the way there. */
function round(h, f) {
  const s = h.string;
  const [x, z] = s.bend;
  let best = null;
  for (let i = -34; i <= 34; i++) {
    const a = s.square + i * 0.02;
    const c = Math.cos(a);
    const n = Math.sin(a);
    const d = toRim(x, z, c, n) - 0.27;
    const wx = x + c * d;
    const wz = z + n * d;
    if (h.all().some(o => nearestOnSegment(o.x, o.z, [x, z], [wx, wz]).d < o.r + 0.6 + 0.31 * (s.loads - 1))) continue;
    const e = rimAt(wx, wz);
    const into = c * e.nx + n * e.nz;
    const bx = c - 2 * into * e.nx;
    const bz = n - 2 * into * e.nz;
    const far = Math.min(30, toRim(wx + e.nx * 0.1, wz + e.nz * 0.1, bx, bz));
    const miss = nearestOnSegment(f.x, f.z, [wx, wz], [wx + bx * far, wz + bz * far]).d;
    if (miss < 0.5 && (!best || miss < best.miss)) best = { a, miss };
  }
  return best;
}

/** Stand and hold till there is lead in the wire. */
function* fill(h, from, many = 1, limit = 6) {
  yield* h.until(() => {
    evade(h, h.me.x, h.me.z);
    return from.mode === 'aim' && from.modeT > 0.3 && h.me.mode === 'free';
  }, limit);
  h.stand();
  yield* h.take(from.x, from.z);
  yield* h.until(() => {
    h.at(from.x, from.z);
    return !h.string || h.string.loads >= many;
  }, 2.5);
  return h.string?.loads > 0;
}

export const shamisen = {
  *terzetto(h) {
    yield* h.wait(0.5);
    const mid = { x: 0, z: 0.1 };
    for (let k = 0; k < 3; k++) {
      const a = Math.PI / 2 + (k * 2 * Math.PI) / 3;
      yield* h.walk(mid.x + Math.cos(a) * 3.1, mid.z + Math.sin(a) * 3.1);
      yield* h.lay(a + Math.PI);
    }
    yield* h.wait(1);
  },
  *confuoco(h) {
    yield* h.wait(0.5);
    const middle = h.all('thimble')[0];
    for (;;) {
      const p = h.me;
      const ember = h.W.shots.find(q => q.ammo === 'ember' && q.lies && hyp(q.vx, q.vz) < 1);
      if (!ember) evade(h, 5.4, 4.4);
      else {
        yield* h.walk(ember.x, ember.z + 1.6, 0.3, 2);
        yield* h.take(middle.x, middle.z);
        yield* h.until(() => h.string?.loads, 0.4);
        if (h.string?.loads) {
          yield* h.draw(0.7, middle);
          yield* h.loose(middle);
          yield* h.wait(1);
        } else h.now.fire = false;
      }
      if (p.hp < 1) return;
      yield;
    }
  },
  *dalontano(h) {
    yield* h.wait(0.5);
    const [from, ...marks] = h.all('thimble');
    for (const f of marks)
      while (!f.dead) {
        if (h.me.x > -6) yield* h.walk(-8, 1);
        if (!(yield* fill(h, from))) {
          h.now.fire = false;
          yield;
          continue;
        }
        yield* h.draw(0.95, f);
        yield* h.loose(f);
        yield* h.until(() => f.dead, 1);
      }
  },
  *sottovoce(h) {
    yield* h.wait(0.5);
    const f = h.one('daruma');
    for (;;) {
      yield* h.until(() => {
        evade(h, -7, 5);
        return f.mode === 'aim' && f.modeT > 0.75 && h.far(f) > 6;
      }, 12);
      h.stand();
      // Across his path, and a good way in front of you.
      yield* h.wire(f.x, f.z);
      const x = h.me.x;
      yield* h.until(() => {
        evade(h, x < 0 ? -9 : 9, 5);
        return f.mode === 'down';
      }, 2);
      yield* h.wait(0.2);
    }
  },
  *echo(h) {
    yield* h.wait(0.5);
    const marks = h.all('thimble');
    for (let go = 0; go < 9; go++) {
      const left = marks.filter(f => !f.dead);
      const shell = h.W.shots.filter(q => q.lies).sort((a, b) => Math.abs(b.x) - Math.abs(a.x))[0]; // the outside ones first, or they all come at once
      if (!left.length || !shell) return void (yield* h.wait(4));
      const out = Math.sign(shell.x);
      yield* h.walk(shell.x + out * 0.4, shell.z, 0.12, 2);
      yield* h.take(shell.x - out * 9, shell.z);
      yield* h.until(() => h.string?.loads, 0.4);
      if (!h.string) continue;
      yield* h.draw(0.55);
      let t = 0;
      const mark = () => left.find(f => round(h, f));
      const found = yield* h.until(() => {
        const s = h.string;
        if (!s) return true;
        const f = mark();
        h.stand();
        if (f) {
          h.to = round(h, f).a;
          return Math.abs(turn(Math.atan2(s.dir[1], s.dir[0]), h.to)) < 0.015;
        }
        // Along the wire, one way and then the other, till there is.
        const a = s.square + (t++ % 200 < 100 ? 1 : -1) * (Math.PI / 2);
        h.push(Math.cos(a), Math.sin(a));
        return false;
      }, 6);
      h.stand();
      if (found) yield* h.loose();
      const many = left.length;
      yield* h.until(() => left.filter(f => !f.dead).length < many, 2.5);
      h.now.fire = false;
      yield;
    }
  },
  *rovescio(h) {
    yield* h.wait(0.5);
    const f = h.one('kasa');
    for (;;) {
      // With a wall at their back; and at the last moment, not there.
      evade(h, f.x > -2 ? -10.4 : 11.4, f.mode === 'ride' ? h.me.z + Math.sign(h.me.z - f.z) * 3 : 0, { dash: false });
      yield;
    }
  },
  *sostenuto(h) {
    yield* h.wait(0.5);
    const f = h.nearest();
    yield* h.take(f.x, f.z);
    for (;;) {
      const g = h.all('fan').find(o => o.mode === 'aim' || o.mode === 'blow' || o.mode === 'poise') || h.nearest();
      h.at(g.x, g.z);
      yield;
    }
  },
  *berceuse(h) {
    yield* h.wait(0.5);
    const f = h.one('lion');
    for (;;) {
      if (f.mode === 'nod') {
        const s = h.W.strings.find(o => o.mode === 'set' && h.W.cells.some(c => c.tuned && c.strings.includes(o.id)));
        if (s && h.me.cool <= 0) {
          const n = nearestOnString(h.me.x, h.me.z, s);
          yield* h.dash(n.x - h.me.x, n.z - h.me.z);
        } else if (s) {
          const n = nearestOnString(h.me.x, h.me.z, s);
          if (n.d > 1.5) h.push(n.x - h.me.x, n.z - h.me.z);
          else h.stand();
        }
      } else if (!f.ghost && plan(h, [f], { near: 5 })) yield* shut(h, [f], { near: 5 });
      else evade(h, 2, 3);
      yield;
    }
  },
};
