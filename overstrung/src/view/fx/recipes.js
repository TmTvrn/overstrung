/** What each thing that happens looks like, in the order the eye takes it in: the flash of contact, what flies off, the dust, and what is left to settle.
 *  Small things stay small. Five moments are allowed to be big: a parry, a full throw, a chord, the metronome opening, and its end. */
import { clamp } from '../../shared/math.js';
import { BRASS, COPPER, GLASS } from './tones.js';

const find = (list, id) => list.find(s => s.id === id);

export const RECIPES = {
  fire(fx, e) {
    fx.gust(e.x, e.z, e.aim + Math.PI / 2, 0.5, 2, 2.2, 0.3, 0.07);
    fx.gust(e.x, e.z, e.aim - Math.PI / 2, 0.5, 2, 2.2, 0.3, 0.07);
  },
  bite(fx, e) {
    const inward = Math.atan2(-Math.sign(e.z) * 0.4, -Math.sign(e.x) * 0.4);
    fx.flash(e.x, 0.95, e.z, 0.7, 0.6, 0.07);
    fx.fan(e.x, 0.8, e.z, inward, 1.5, 10, 7);
    fx.smoke(e.x, e.z, 2, 0.8, 0.4, 0.3, 0.08);
  },
  cut(fx, e, W) {
    const s = find(W.strings, e.string);
    fx.flash(e.x, 0.8, e.z, 1, 0.9, 0.08);
    fx.sparks(e.x, e.z, 14, 8);
    if (!s) return;
    // The two halves leave along the wire, and so does everything that was between them.
    const along = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
    for (const dir of [along, along + Math.PI]) {
      fx.fan(e.x, 0.75, e.z, dir, 0.3, 7, 13);
      fx.flecks(e.x, 0.75, e.z, 6, 5, dir, 0.6, COPPER);
    }
    fx.shed(s, 26, 1.6);
  },
  catch(fx, e) {
    fx.sparks(e.x, e.z, e.heavy ? 12 : 3, e.heavy ? 6 : 2.6);
    if (e.heavy) {
      fx.flash(e.x, 0.9, e.z, 1.1, 0.6);
      fx.smoke(e.x, e.z, 5, 2.4, 0.1, 0.45, 0.09);
    }
  },
  loose(fx, e, W) {
    const back = e.dir + Math.PI,
      s = find(W.strings, e.string),
      p = e.power;
    if (p < 0.3) return;
    fx.gust(e.x, e.z, back, 1.2, 4, 3 * p, 0.5, 0.09);
    if (s) fx.shed(s, 30 * p, 1 + p * 2.4);
    if (e.count) fx.fan(e.x, 0.75, e.z, e.dir, 0.45, 5 + e.count * 2, 9 + p * 6);
    if (p < 0.85) return;
    // All of it: the wire cracks straight, and the air it shoved lifts the dust in two wings beside the shot.
    fx.flash(e.x, 0.8, e.z, 1.5, 0.8, 0.1);
    for (let i = 0; i < 5; i++) {
      fx.wait = 0.025 + i * 0.028;
      const far = 1.2 + i * 1.5,
        x = e.x + Math.cos(e.dir) * far,
        z = e.z + Math.sin(e.dir) * far;
      fx.gust(x, z, e.dir + 1.1, 0.25, 1, 3.4 - i * 0.3, 0.42, 0.07);
      fx.gust(x, z, e.dir - 1.1, 0.25, 1, 3.4 - i * 0.3, 0.42, 0.07);
    }
  },
  twang(fx, e, W) {
    const s = find(W.strings, e.string),
      q = W.shots.reduce(
        (a, b) => (Math.hypot(b.x - e.x, b.z - e.z) < (a ? Math.hypot(a.x - e.x, a.z - e.z) : 1) ? b : a),
        null,
      ),
      dir = q ? Math.atan2(q.vz, q.vx) : 0;
    fx.flash(e.x, 0.75, e.z, e.parry ? 1.7 : 0.7, e.parry ? 1.3 : 0.6, e.parry ? 0.12 : 0.07);
    if (!e.parry) {
      fx.fan(e.x, 0.75, e.z, dir, 0.9, 7, 8);
      fx.flecks(e.x, 0.75, e.z, 3 + (s?.wear > 0.5 ? 4 : 0), 3, dir + Math.PI, 0.8, COPPER);
      return;
    }
    // Struck at the last instant: a grinder's fan the way it was sent, a fainter one along the wire, and the whole length of it jumps clean of its dust.
    fx.fan(e.x, 0.75, e.z, dir, 0.32, 20, 24, 0.34);
    fx.fan(e.x, 0.75, e.z, dir, 1.3, 9, 9);
    fx.gust(e.x, e.z, dir, 0.9, 4, 4.5, 0.42, 0.1);
    if (!s) return;
    const along = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
    fx.fan(e.x, 0.72, e.z, along, 0.08, 5, 17, 0.26);
    fx.fan(e.x, 0.72, e.z, along + Math.PI, 0.08, 5, 17, 0.26);
    if (s.mode !== 'fly') fx.shed(s, 34, 2.6);
  },
  pluck(fx, e, W) {
    const s = find(W.strings, e.string);
    if (s && e.amp > 0.25) fx.shed(s, 14 * e.amp, 1);
  },
  chord(fx, e, W) {
    // The grains that leap are the figure's own (fx/figures.js). The wires that sang it are shaken clean as well.
    const c = W.cells[e.cell];
    if (!c) return;
    for (const id of c.strings) {
      const s = find(W.strings, id);
      if (s) fx.shed(s, 22, 2);
    }
    for (let i = 0; i < c.poly.length; i++) {
      const [x, z] = c.poly[i];
      fx.wait = 0.05 + i * 0.03;
      fx.smoke(x * 0.96, z * 0.96, 1, 0.9, 0.1, 0.5, 0.07);
    }
  },
  dash(fx, e) {
    fx.gust(e.x, e.z, e.dir + Math.PI, 0.7, e.arrow ? 9 : 6, e.arrow ? 5 : 3.4, 0.48, 0.09);
  },
  step(fx, e) {
    fx.smoke(e.x, e.z, 1, 0.5, 0.05, 0.2, 0.045);
  },
  spit(fx, e) {
    const x = e.x + Math.cos(e.dir) * 1.2,
      z = e.z + Math.sin(e.dir) * 1.2;
    fx.flash(x, 0.85, z, 0.55, 0.45, 0.06);
    fx.fan(x, 0.8, z, e.dir, 0.5, 4, 7, 0.2);
    fx.gust(x, z, e.dir, 0.6, 2, 2, 0.25, 0.08);
  },
  snip(fx, e) {
    fx.flash(e.x, 0.8, e.z, 0.8, 0.8, 0.07);
    fx.sparks(e.x, e.z, 10, 6);
  },
  bump(fx, e) {
    const n = clamp(e.speed / 14);
    if (Math.abs(e.x) < 10.6 && Math.abs(e.z) < 5.6) {
      // Something heavy came down, or two of them ran into each other. A nudge raises nothing.
      if (e.speed < 3) return;
      fx.smoke(e.x, e.z, 2 + n * (e.heavy ? 7 : 4), e.speed * 0.32, 0.08, 0.45, 0.1);
      if (e.heavy && e.speed > 6) fx.splinters(e.x, e.z, 3, 3);
      return;
    }
    const inward = Math.atan2(-Math.sign(e.z) * 0.3, -Math.sign(e.x) * 0.3);
    fx.fan(e.x, 0.75, e.z, inward, 1.5, 3 + n * 9, 4 + n * 6);
    if (n > 0.8) {
      fx.flash(e.x, 0.8, e.z, 0.6, 0.5, 0.06);
      fx.splinters(e.x, e.z, 3, 3);
    }
    if (e.heavy) fx.smoke(e.x * 0.97, e.z * 0.95, 3, 1.4, 0.3, 0.4, 0.09);
  },
  hit(fx, e) {
    if (e.by === 'chord') {
      // Shaken, not struck: it rattles, and dust drops off it.
      fx.sparks(e.x, e.z, 5, 3.4, 0, 0, 1.4);
      fx.smoke(e.x, e.z, 3, 1.4, 0.3, 0.4, 0.08);
      return;
    }
    const x = e.x - Math.cos(e.dir) * 0.6,
      z = e.z - Math.sin(e.dir) * 0.6;
    fx.flash(x, 1, z, 0.8 + e.dmg * 0.18, 0.75, 0.08);
    fx.sparks(x, z, 6 + e.dmg * 3, 8, 0, 0, 1);
    fx.fan(x, 1, z, e.dir, 0.6, 4 + e.dmg * 2, 12);
    fx.gust(e.x, e.z, e.dir, 0.8, 3, 2.4, 0.35, 0.08);
  },
  die(fx, e, W) {
    if (e.kind === 'metronome') return end(fx, e);
    const dx = Math.cos(e.dir),
      dz = Math.sin(e.dir);
    fx.flash(e.x, 1, e.z, 1.4, 0.9, 0.1);
    fx.sparks(e.x, e.z, 16, 9, dx, dz, 1);
    if (e.kind === 'marble') {
      fx.flecks(e.x, 1, e.z, 46, 9, e.dir, 2.2, GLASS, -1);
      fx.flecks(e.x, 0.9, e.z, 18, 4, 0, Math.PI, GLASS, -1);
    } else fx.splinters(e.x, e.z, 8, 6, dx, dz);
    if (e.kind === 'scissors') fx.fan(e.x, 1.4, e.z, e.dir, 1.2, 16, 14, 0.4);
    fx.wait = 0.05;
    fx.smoke(e.x, e.z, 8, 3.6, 0.3, 0.65, 0.12);
    // The last one of a wave falls into a quieter room, so let its dust hang.
    if (W.enemies.length <= 1) fx.smoke(e.x, e.z, 4, 1.2, 0.6, 0.9, 0.09);
  },
  hurt(fx, e) {
    fx.flash(e.x, 1, e.z, 1.3, 0.8, 0.1);
    fx.sparks(e.x, e.z, 14, 7);
    fx.flecks(e.x, 1, e.z, 12, 5, 0, Math.PI, COPPER);
    fx.smoke(e.x, e.z, 6, 3, 0.3, 0.5, 0.1);
  },
  mend(fx, e) {
    fx.sparks(e.x, e.z, 6, 3);
    fx.flecks(e.x, 0.6, e.z, 6, 3, 0, Math.PI, BRASS);
  },
  jam(fx, e) {
    if (e.x === undefined) return;
    fx.flash(e.x, 0.8, e.z, 1.2, 0.8, 0.1);
    fx.sparks(e.x, e.z, 16, 8);
    fx.smoke(e.x, e.z, 3, 2, 0.2, 0.4, 0.09);
  },
  /** The case bursts: brass filings spray out of the works, the door throws a skirt of dust along the boards, and what was packed in there keeps trickling. */
  open(fx, e) {
    const x = e.x,
      z = e.z + 2,
      out = Math.PI / 2;
    fx.flash(x, 2, z, 2.6, 1, 0.16);
    fx.fan(x, 2.4, z, out, 0.9, 34, 15, 0.55);
    fx.flecks(x, 2.2, z, 26, 8, out, 1, BRASS);
    fx.splinters(x, z, 14, 7, 0, 1);
    fx.gust(x, z, out, 1.35, 12, 6, 0.65, 0.12);
    for (let i = 1; i < 7; i++) {
      fx.wait = i * 0.11;
      fx.flecks(x + (i % 3) - 1, 2.6, z - 0.2, 5, 2.6, out, 1.2, BRASS);
      fx.fan(x, 2.4, z - 0.2, out, 1.1, 3, 6, 0.4);
    }
  },
  phase(fx, e, W) {
    const f = find(W.enemies, e.enemy);
    if (!f) return;
    fx.smoke(f.x, f.z + 1, 8, 4, 0.2, 0.7, 0.11);
    fx.splinters(f.x, f.z + 1, 12, 6, 0, 1);
  },
};

/** The mainspring lets go. A flash and everything brass goes up at once; the case comes down in splinters and a ring of dust rolls out over the whole floor;
 *  then, for a couple of seconds, bright filings fall through the lamplight on to a quiet room. */
function end(fx, e) {
  const r = fx.rand;
  fx.flash(e.x, 2.2, e.z, 4.2, 1.2, 0.26);
  fx.sparks(e.x, e.z, 60, 12, 0, 0.6, 2);
  fx.fan(e.x, 2.4, e.z, Math.PI / 2, 1.5, 40, 20, 0.6);
  fx.flecks(e.x, 2.4, e.z, 50, 11, Math.PI / 2, 2.4, BRASS);
  fx.splinters(e.x, e.z, 55, 9, 0, 0.8);
  fx.wait = 0.06;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    fx.gust(e.x + Math.cos(a) * 1.6, e.z + Math.sin(a) * 1.6, a, 0.1, 1, 9, 0.95, 0.12);
  }
  fx.wait = 0.22;
  fx.sparks(e.x, e.z, 26, 8, 0, 0.4, 1.4);
  fx.smoke(e.x, e.z, 10, 3, 1, 1.2, 0.1);
  for (let i = 0; i < 16; i++) {
    fx.wait = 0.35 + i * 0.12;
    fx.flecks(e.x + (r() - 0.5) * 9, 7 + r() * 3, e.z + 1 + r() * 6, 4, 1.6, 0, Math.PI, BRASS);
  }
}
