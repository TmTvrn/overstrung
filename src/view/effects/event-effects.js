/** What each thing that happens looks like, in the order the eye takes it in: the flash of contact, what flies off, the dust, and what is left to settle.
 *  Small things stay small. Five moments are allowed to be big: a parry, a full throw, a chord, the metronome opening, and its end. */
import { GLEAM, STREAK } from './sprites.js';
import { depthInside, rimAt } from '../../shared/arena.js';
import { clamp } from '../../shared/math.js';
import { isBoss } from '../../shared/tour.js';
import { EFFECTS } from '../instruments/index.js';
import { CHARM_EFFECTS } from './charms.js';
import { FITTING_EFFECTS } from './fittings.js';
import { BRASS, COPPER, GLASS } from './colours.js';

const find = (list, id) => list.find(s => s.id === id);

export const EVENT_EFFECTS = {
  ...EFFECTS,
  ...CHARM_EFFECTS,
  ...FITTING_EFFECTS,
  fire(effects, e) {
    effects.gust(e.x, e.z, e.aim + Math.PI / 2, 0.5, 2, 2.2, 0.3, 0.07);
    effects.gust(e.x, e.z, e.aim - Math.PI / 2, 0.5, 2, 2.2, 0.3, 0.07);
  },
  bite(effects, e) {
    const { nx, nz } = rimAt(e.x, e.z);
    const inward = Math.atan2(nz, nx);
    effects.flash(e.x, 0.95, e.z, 0.7, 0.6, 0.07);
    effects.fan(e.x, 0.8, e.z, inward, 1.5, 10, 7);
    effects.smoke(e.x, e.z, 2, 0.8, 0.4, 0.3, 0.08);
  },
  cut(effects, e, W) {
    const s = find(W.strings, e.string);
    effects.flash(e.x, 0.8, e.z, 1, 0.9, 0.08);
    effects.sparks(e.x, e.z, 14, 8);
    if (!s) return;
    // The two halves leave along the wire, and so does everything that was between them.
    const along = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
    for (const dir of [along, along + Math.PI]) {
      effects.fan(e.x, 0.75, e.z, dir, 0.3, 7, 13);
      effects.flecks(e.x, 0.75, e.z, 6, 5, dir, 0.6, COPPER);
    }
    effects.shed(s, 26, 1.6);
  },
  catch(effects, e, W) {
    effects.sparks(e.x, e.z, e.heavy ? 12 : 5, e.heavy ? 6 : 2.6);
    const s = !e.heavy && find(W.strings, e.string);
    if (s) effects.shed(s, 6, 0.6);
    if (e.heavy) {
      effects.flash(e.x, 0.9, e.z, 1.1, 0.6);
      effects.smoke(e.x, e.z, 5, 2.4, 0.1, 0.45, 0.09);
    }
  },
  overdrive(effects, e) {
    for (const side of [-1, 1]) effects.fan(e.x, 0.78, e.z, e.dir + side * 0.48, 0.12, 9, 17, 0.21);
  },
  ricochet(effects, e) {
    effects.fan(e.x, 0.8, e.z, e.dir, 0.5, 7, 11, 0.16);
    effects.flecks(e.x, 0.7, e.z, 4, 4, e.dir + Math.PI, 0.8, BRASS);
  },
  discharge(effects, e) {
    const now = effects.clock.value;
    effects.air.throw(GLEAM, now, 0.16, e.x, 0.95, e.z, 0, 0, 0, GLASS[0], 1, 1.1, 0.42, 0);
    // Trace only the actual victims, with two crooked joints between each pair.
    for (const [x, z] of e.arcs) {
      const dx = x - e.x,
        dz = z - e.z;
      let ax = e.x,
        az = e.z;
      for (let i = 1; i <= 3; i++) {
        const bend = i === 3 ? 0 : i === 1 ? 0.1 : -0.1;
        const bx = e.x + (dx * i) / 3 - dz * bend,
          bz = e.z + (dz * i) / 3 + dx * bend;
        // A streak tapers at its tail. Pair them to keep the arc continuous across the bends.
        effects.air.throw(STREAK, now, 0.12, bx, 1, bz, bx - ax, 0, bz - az, GLASS[0], 1.2, 0.052, 0, 0);
        effects.air.throw(STREAK, now, 0.12, ax, 1, az, ax - bx, 0, az - bz, GLASS[0], 1.2, 0.052, 0, 0);
        ax = bx;
        az = bz;
      }
    }
  },
  loose(effects, e, W) {
    const back = e.dir + Math.PI,
      s = find(W.strings, e.string),
      p = e.power;
    if (p < 0.3) return;
    effects.gust(e.x, e.z, back, 1.2, 4, 3 * p, 0.5, 0.09);
    if (s) effects.shed(s, 30 * p, 1 + p * 2.4);
    if (e.count) effects.fan(e.x, 0.75, e.z, e.dir, 0.45, 5 + e.count * 2, 9 + p * 6);
    if (p < 0.85) return;
    // All of it: the wire cracks straight, and the air it shoved lifts the dust in two wings beside the shot.
    effects.flash(e.x, 0.8, e.z, 1.5, 0.8, 0.1);
    for (let i = 0; i < 5; i++) {
      effects.wait = 0.025 + i * 0.028;
      const far = 1.2 + i * 1.5,
        x = e.x + Math.cos(e.dir) * far,
        z = e.z + Math.sin(e.dir) * far;
      effects.gust(x, z, e.dir + 1.1, 0.25, 1, 3.4 - i * 0.3, 0.42, 0.07);
      effects.gust(x, z, e.dir - 1.1, 0.25, 1, 3.4 - i * 0.3, 0.42, 0.07);
    }
  },
  twang(effects, e, W) {
    const s = find(W.strings, e.string),
      q = W.shots.reduce(
        (a, b) => (Math.hypot(b.x - e.x, b.z - e.z) < (a ? Math.hypot(a.x - e.x, a.z - e.z) : 1) ? b : a),
        null,
      ),
      dir = q ? Math.atan2(q.vz, q.vx) : 0;
    effects.flash(e.x, 0.75, e.z, e.parry ? 1.7 : 0.7, e.parry ? 1.3 : 0.6, e.parry ? 0.12 : 0.07);
    if (!e.parry) {
      effects.fan(e.x, 0.75, e.z, dir, 0.9, 7, 8);
      effects.flecks(e.x, 0.75, e.z, 3 + (s?.wear > 0.5 ? 4 : 0), 3, dir + Math.PI, 0.8, COPPER);
      return;
    }
    // Struck at the last instant: a grinder's fan the way it was sent, a fainter one along the wire, and the whole length of it jumps clean of its dust.
    effects.fan(e.x, 0.75, e.z, dir, 0.32, 20, 24, 0.34);
    effects.fan(e.x, 0.75, e.z, dir, 1.3, 9, 9);
    effects.gust(e.x, e.z, dir, 0.9, 4, 4.5, 0.42, 0.1);
    if (!s) return;
    const along = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
    effects.fan(e.x, 0.72, e.z, along, 0.08, 5, 17, 0.26);
    effects.fan(e.x, 0.72, e.z, along + Math.PI, 0.08, 5, 17, 0.26);
    if (s.mode !== 'fly') effects.shed(s, 34, 2.6);
  },
  pluck(effects, e, W) {
    const s = find(W.strings, e.string);
    if (s && e.amp > 0.25) effects.shed(s, 14 * e.amp, 1);
  },
  chord(effects, e, W) {
    // The grains that leap are the figure's own (dust-figures.js). The wires that sang it are shaken clean as well.
    const c = W.cells[e.cell];
    if (!c) return;
    const n = e.cause === 'dash' ? 0 : e.enemies.length;
    if (n || e.cause !== 'dash')
      effects.figures.close(c.poly, effects.air, effects.clock.value, (effects.detail ?? 1) * (0.7 + 0.3 * n));
    if (n > 1) burst(effects, c.poly, n);
    for (const id of c.strings) {
      const s = find(W.strings, id);
      if (s) effects.shed(s, 22, 2);
    }
    for (let i = 0; i < c.poly.length; i++) {
      const [x, z] = c.poly[i];
      effects.wait = 0.05 + i * 0.03;
      effects.smoke(x * 0.96, z * 0.96, 1, 0.9, 0.1, 0.5, 0.07);
    }
  },
  dash(effects, e) {
    effects.gust(e.x, e.z, e.dir + Math.PI, 0.7, e.arrow ? 9 : 6, e.arrow ? 5 : 3.4, 0.48, 0.09);
  },
  step(effects, e) {
    effects.smoke(e.x, e.z, 1, 0.5, 0.05, 0.2, 0.045);
  },
  spit(effects, e) {
    const x = e.x + Math.cos(e.dir) * 1.2,
      z = e.z + Math.sin(e.dir) * 1.2;
    effects.flash(x, 0.85, z, 0.55, 0.45, 0.06);
    effects.fan(x, 0.8, z, e.dir, 0.5, 4, 7, 0.2);
    effects.gust(x, z, e.dir, 0.6, 2, 2, 0.25, 0.08);
  },
  crash(effects, e) {
    effects.flash(e.x, 0.9, e.z, 1.6, 1, 0.12);
    effects.sparks(e.x, e.z, 16, 8);
    for (let i = 0; i < 10; i++) {
      const a = i * 0.628;
      effects.smoke(e.x + Math.cos(a) * 1.5, e.z + Math.sin(a) * 1.5, 1, 2.4, 0.1, 0.5, 0.08);
    }
  },
  snip(effects, e) {
    effects.flash(e.x, 0.8, e.z, 0.8, 0.8, 0.07);
    effects.sparks(e.x, e.z, 10, 6);
  },
  bump(effects, e) {
    const n = clamp(e.speed / 14);
    if (depthInside(e.x, e.z) > 1.4) {
      // Something heavy came down, or two of them ran into each other. A nudge raises nothing.
      if (e.speed < 3) return;
      effects.smoke(e.x, e.z, 2 + n * (e.heavy ? 7 : 4), e.speed * 0.32, 0.08, 0.45, 0.1);
      if (e.heavy && e.speed > 6) effects.splinters(e.x, e.z, 3, 3);
      return;
    }
    const inward = Math.atan2(-Math.sign(e.z) * 0.3, -Math.sign(e.x) * 0.3);
    effects.fan(e.x, 0.75, e.z, inward, 1.5, 3 + n * 9, 4 + n * 6);
    if (n > 0.8) {
      effects.flash(e.x, 0.8, e.z, 0.6, 0.5, 0.06);
      effects.splinters(e.x, e.z, 3, 3);
    }
    if (e.heavy) effects.smoke(e.x * 0.97, e.z * 0.95, 3, 1.4, 0.3, 0.4, 0.09);
  },
  hatch(effects, e) {
    effects.flash(e.x, 1.2, e.z, 1.7, 0.9, 0.12);
    effects.sparks(e.x, e.z, 22, 9, 0, 0, 1.6);
    effects.smoke(e.x, e.z, 6, 2.6, 0.4, 0.6, 0.1);
  },
  service(effects, e) {
    for (let i = 0; i < 12; i++) effects.gust(e.x, e.z, (i / 12) * Math.PI * 2, 0.2, 1, 7, 0.5, 0.08);
    effects.sparks(e.x, e.z, 14, 8, 0, 0, 1.4);
  },
  boing(effects, e) {
    effects.smoke(e.x, e.z, 7, 3, 0.1, 0.5, 0.1);
  },
  hit(effects, e) {
    if (e.by === 'chord') {
      // Shaken, not struck: it rattles, and dust drops off it.
      effects.sparks(e.x, e.z, 5, 3.4, 0, 0, 1.4);
      effects.smoke(e.x, e.z, 3, 1.4, 0.3, 0.4, 0.08);
      return;
    }
    const x = e.x - Math.cos(e.dir) * 0.6,
      z = e.z - Math.sin(e.dir) * 0.6;
    effects.flash(x, 1, z, 0.8 + e.dmg * 0.18, 0.75, 0.08);
    effects.sparks(x, z, 6 + e.dmg * 3, 8, 0, 0, 1);
    effects.fan(x, 1, z, e.dir, 0.6, 4 + e.dmg * 2, 12);
    effects.gust(e.x, e.z, e.dir, 0.8, 3, 2.4, 0.35, 0.08);
  },
  die(effects, e, W) {
    if (isBoss(e.kind)) return end(effects, e);
    const dx = Math.cos(e.dir),
      dz = Math.sin(e.dir);
    effects.flash(e.x, 1, e.z, 1.4, 0.9, 0.1);
    effects.sparks(e.x, e.z, 16, 9, dx, dz, 1);
    if (e.kind === 'marble') {
      effects.flecks(e.x, 1, e.z, 46, 9, e.dir, 2.2, GLASS, -1);
      effects.flecks(e.x, 0.9, e.z, 18, 4, 0, Math.PI, GLASS, -1);
    } else effects.splinters(e.x, e.z, 8, 6, dx, dz);
    if (e.kind === 'scissors') effects.fan(e.x, 1.4, e.z, e.dir, 1.2, 16, 14, 0.4);
    effects.wait = 0.05;
    effects.smoke(e.x, e.z, 8, 3.6, 0.3, 0.65, 0.12);
    // The last one of a wave falls into a quieter room, so let its dust hang.
    if (W.enemies.length <= 1) effects.smoke(e.x, e.z, 4, 1.2, 0.6, 0.9, 0.09);
  },
  hurt(effects, e) {
    effects.flash(e.x, 1, e.z, 1.3, 0.8, 0.1);
    effects.sparks(e.x, e.z, 14, 7);
    effects.flecks(e.x, 1, e.z, 12, 5, 0, Math.PI, COPPER);
    effects.smoke(e.x, e.z, 6, 3, 0.3, 0.5, 0.1);
  },
  shield(effects, e) {
    effects.flash(e.x, 1, e.z, 1.5, 0.8, 0.1);
    effects.flecks(e.x, 1, e.z, 24, 7, 0, Math.PI, BRASS);
  },
  mend(effects, e) {
    effects.sparks(e.x, e.z, 6, 3);
    effects.flecks(e.x, 0.6, e.z, 6, 3, 0, Math.PI, BRASS);
  },
  jam(effects, e) {
    if (e.x === undefined) return;
    effects.flash(e.x, 0.8, e.z, 1.2, 0.8, 0.1);
    effects.sparks(e.x, e.z, 16, 8);
    effects.smoke(e.x, e.z, 3, 2, 0.2, 0.4, 0.09);
  },
  /** The case bursts: brass filings spray out of the works, the door throws a skirt of dust along the boards, and what was packed in there keeps trickling. */
  open(effects, e) {
    const x = e.x,
      z = e.z + 2,
      out = Math.PI / 2;
    effects.flash(x, 2, z, 2.6, 1, 0.16);
    effects.fan(x, 2.4, z, out, 0.9, 34, 15, 0.55);
    effects.flecks(x, 2.2, z, 26, 8, out, 1, BRASS);
    effects.splinters(x, z, 14, 7, 0, 1);
    effects.gust(x, z, out, 1.35, 12, 6, 0.65, 0.12);
    for (let i = 1; i < 7; i++) {
      effects.wait = i * 0.11;
      effects.flecks(x + (i % 3) - 1, 2.6, z - 0.2, 5, 2.6, out, 1.2, BRASS);
      effects.fan(x, 2.4, z - 0.2, out, 1.1, 3, 6, 0.4);
    }
  },
  slam(effects, e) {
    const long = e.feet ? 0 : 6.6,
      c = Math.cos(e.dir),
      s = Math.sin(e.dir);
    effects.splinters(e.x, e.z, e.feet ? 6 : 18, 7, 0, 0);
    for (let i = 0; i <= 6; i++) {
      const at = (i / 6 - 0.5) * long,
        x = e.x + c * at,
        z = e.z + s * at;
      // out from under it, to both sides
      for (const side of [-1, 1]) {
        effects.gust(x - s * side * 1.6, z + c * side * 1.6, e.dir + (side * Math.PI) / 2, 0.5, 2, 6.5, 0.7, 0.12);
        if (e.feet) break;
      }
      effects.smoke(x, z, 2, 4.2, 0.15, 0.7, 0.12);
    }
  },
  topple(effects, e) {
    effects.smoke(e.x, e.z, 5, 2, 0.1, 0.5, 0.09);
  },
  phase(effects, e, W) {
    const f = find(W.enemies, e.enemy);
    if (!f) return;
    effects.smoke(f.x, f.z + 1, 8, 4, 0.2, 0.7, 0.11);
    effects.splinters(f.x, f.z + 1, 12, 6, 0, 1);
  },
};

/** More than one at a stroke: the dust the trap shook loose rolls out over the floor, in as many rings as there were of them. */
function burst(effects, poly, n) {
  let x = 0,
    z = 0;
  for (const p of poly) {
    x += p[0] / poly.length;
    z += p[1] / poly.length;
  }
  const rings = Math.min(5, n);
  effects.flash(x, 1.2, z, 1 + rings * 0.55, 0.9, 0.14 + 0.03 * rings);
  for (let ring = 0; ring < rings; ring++) {
    effects.wait = ring * 0.085;
    const many = 10 + ring * 3;
    for (let i = 0; i < many; i++) {
      const a = ((i + ring * 0.5) / many) * Math.PI * 2;
      effects.gust(x + Math.cos(a) * 1.5, z + Math.sin(a) * 1.5, a, 0.12, 1, 4.5 + ring * 1.6, 0.6, 0.09);
    }
    effects.sparks(x, z, 6 + ring * 4, 7 + ring * 1.5, 0, 0, 1 + ring * 0.3);
    effects.flecks(x, 1.4, z, 5 + ring * 3, 6 + ring, 0, Math.PI, BRASS);
  }
  effects.wait = 0;
}

/** The mainspring lets go. A flash and everything brass goes up at once; the case comes down in splinters and a ring of dust rolls out over the whole floor;
 *  then, for a couple of seconds, bright filings fall through the lamplight on to a quiet room. */
function end(effects, e) {
  const r = effects.rand;
  effects.flash(e.x, 2.2, e.z, 4.2, 1.2, 0.26);
  effects.sparks(e.x, e.z, 60, 12, 0, 0.6, 2);
  effects.fan(e.x, 2.4, e.z, Math.PI / 2, 1.5, 40, 20, 0.6);
  effects.flecks(e.x, 2.4, e.z, 50, 11, Math.PI / 2, 2.4, BRASS);
  effects.splinters(e.x, e.z, 55, 9, 0, 0.8);
  effects.wait = 0.06;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    effects.gust(e.x + Math.cos(a) * 1.6, e.z + Math.sin(a) * 1.6, a, 0.1, 1, 9, 0.95, 0.12);
  }
  effects.wait = 0.22;
  effects.sparks(e.x, e.z, 26, 8, 0, 0.4, 1.4);
  effects.smoke(e.x, e.z, 10, 3, 1, 1.2, 0.1);
  for (let i = 0; i < 16; i++) {
    effects.wait = 0.35 + i * 0.12;
    effects.flecks(e.x + (r() - 0.5) * 9, 7 + r() * 3, e.z + 1 + r() * 6, 4, 1.6, 0, Math.PI, BRASS);
  }
}
