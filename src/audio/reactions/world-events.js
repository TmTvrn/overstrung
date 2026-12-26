/** What everything else says: you on your feet, the things that hunt you, and the end. Each function answers one event from the rules;
    `a` is the Audio it speaks through. */
import { clamp } from '../../shared/math.js';
import { startOf } from '../../shared/tour.js';
import { above } from '../scale.js';
import * as abroad from '../instruments/index.js';

const BRUSH = 1.2; // slower than this, a knock is only a touch
const near = (f, x, z, r) => (f.x - x) ** 2 + (f.z - z) ** 2 < r * r;

/** Dropped in from above, each on its own weight. */
function land(a, kind, x, z) {
  if (abroad.LANDS[kind]) return abroad.LANDS[kind](a, x, z);
  const hit = (name, after, o) => a.one(name, { at: a.now + after, x, z, ...o });
  if (kind === 'key') {
    for (let i = 0; i < 2; i++) hit('pin', i * 0.09, { vol: 0.4, rate: 0.6 });
  } else if (kind === 'cushion') {
    hit('thump', 0, { vol: 0.5, rate: 1.3 });
    for (let i = 0; i < 3; i++) hit('pin', 0.02 + i * 0.023, { vol: 0.15 });
  } else if (kind === 'thimble') {
    hit('thimble', 0, { vol: 0.34, rate: 0.9, hold: 0.09 });
    hit('lead', 0, { vol: 0.34 });
    for (let i = 0; i < 4; i++) hit('pin', 0.02 + i * 0.023, { vol: 0.2, rate: a.vary(0.2) });
  } else if (kind === 'bunny' || kind === 'moth') {
    hit('thump', 0, { vol: 0.22, rate: 1.9 });
  } else if (kind === 'mother') {
    hit('thump', 0, { vol: 0.75, rate: 0.62 });
    hit('air', 0.03, { vol: 0.42, rate: 0.7 });
  } else if (kind === 'cymbal') {
    hit('shear', 0, { vol: 0.34, rate: 0.62, hold: 0.25 });
    hit('thump', 0, { vol: 0.35, rate: 1.2 });
  } else if (kind === 'bobbin') {
    hit('biteWood', 0, { vol: 0.45 });
    hit('biteWood', 0.09, { vol: 0.22 });
  } else if (kind === 'fork' || kind === 'bell') {
    hit('thump', 0, { vol: kind === 'bell' ? 0.55 : 0.3 });
    STRUCK[kind](a, { vol: 0.42, x, z });
  } else if (kind === 'marble') {
    hit('glass', 0, { vol: 0.55, rate: 0.72 });
    hit('thump', 0, { vol: 0.62 });
    hit('glass', 0.15, { vol: 0.24, rate: 0.75 });
    hit('glass', 0.23, { vol: 0.12, rate: 0.76 });
  } else {
    hit('shear', 0, { vol: 0.42, rate: 0.8, hold: 0.3 });
    hit('knock', 0, { vol: 0.5 });
    hit('shear', 0.045, { vol: 0.24, rate: 1.12, hold: 0.16 });
    hit('lead', 0.045, { vol: 0.35 });
  }
}
/** A handful of small parts, dropped, over `long` seconds. */
function scatter(a, name, count, { after, long, vol, x, z }) {
  for (let i = 0; i < count; i++) {
    const k = i / count;
    const at = a.now + after + long * k ** 1.3 + a.dice() * 0.03;
    a.one(name, { at, vol: vol * (1 - k * 0.7), rate: a.vary(0.2), x: x + (a.dice() - 0.5) * 7, z, rank: 0 });
  }
}
/** Bouncing or spinning to rest, quicker and quieter. */
function settle(a, name, count, { after, gap, quicker, vol, quieter, rate, hold, x, z }) {
  let at = a.now + after;
  for (let i = 0; i < count; i++) {
    a.one(name, { at, vol: vol * quieter ** i, rate, hold, x: x + i * 0.2, z, rank: 0 });
    at += gap;
    gap *= quicker;
  }
}

/** Beaten, each thing drops back into being the ordinary object it was, a piece at a time. */
const FALLS = {
  // Only a trap ends these two, so their own small noises wait for the chord to be heard first.
  cushion(a, x, z) {
    a.one('whip', { at: a.now + 0.15, vol: 0.3, x, z, rank: 2 });
  },
  key(a, x, z) {
    // running down: each tick later than the last, over 0.6 s
    [0, 0.06, 0.15, 0.27, 0.43, 0.6].forEach((after, i) =>
      a.one('tick', { at: a.now + 0.15 + after, vol: 0.5 - i * 0.05, rate: 1.6 - i * 0.12, x, z, rank: 2 }),
    );
  },
  thimble(a, x, z) {
    a.one('thimble', { vol: 0.5, rate: 0.85, x, z, rank: 2 });
    scatter(a, 'pin', 6, { after: 0.08, long: 0.6, vol: 0.3, x, z });
    settle(a, 'thimble', 7, {
      after: 0.2,
      gap: 0.17,
      quicker: 0.8,
      vol: 0.24,
      quieter: 0.84,
      rate: 1.05,
      hold: 0.07,
      x,
      z,
    });
  },
  marble(a, x, z) {
    a.one('glass', { vol: 0.7, rate: 0.8, x, z, rank: 2 });
    settle(a, 'glass', 7, { after: 0.16, gap: 0.2, quicker: 0.74, vol: 0.4, quieter: 0.72, rate: 0.95, x, z });
  },
  // Dropped plates, going round and round on their edges.
  cymbal(a, x, z) {
    a.one('shear', { vol: 0.42, rate: 0.55, hold: 0.6, x, z, rank: 2 });
    settle(a, 'thimble', 9, {
      after: 0.35,
      gap: 0.2,
      quicker: 0.8,
      vol: 0.26,
      quieter: 0.86,
      rate: 0.62,
      hold: 0.09,
      x,
      z,
    });
  },
  // Its wings come down one after another.
  moth(a, x, z) {
    a.one('air', { vol: 0.32, rate: a.vary(0.1) * 1.4, x, z, rank: 2 });
    scatter(a, 'step', 4, { after: 0.35, long: 0.8, vol: 0.14, x, z });
  },
  // All that dust, let go at once, and then what she had been keeping in it.
  mother(a, x, z) {
    a.one('thump', { vol: 0.7, rate: 0.7, x, z, rank: 3 });
    a.one('air', { vol: 0.6, rate: 0.55, x, z, rank: 3 });
    a.one('air', { at: a.now + 0.12, vol: 0.4, rate: 0.9, x, z, rank: 2 });
    settle(a, 'biteWood', 5, { after: 0.4, gap: 0.16, quicker: 0.74, vol: 0.32, quieter: 0.76, rate: 1.5, x, z });
    a.one('pin', { at: a.now + 0.62, vol: 0.4, rate: 0.7, x, z });
  },
  // Lint goes with a puff and nothing more.
  bunny(a, x, z) {
    a.one('air', { vol: 0.3, rate: a.vary(0.12) * 1.8, x, z, rank: 2 });
    a.one('thump', { vol: 0.2, rate: 2.2, x, z });
  },
  bobbin(a, x, z) {
    settle(a, 'biteWood', 4, { after: 0.12, gap: 0.13, quicker: 0.7, vol: 0.35, quieter: 0.76, rate: 1.2, x, z });
  },
  fork(a, x, z) {
    a.one('shear', { at: a.now + 0.14, vol: 0.44, rate: 1.3, fall: 4, x, z });
  },
  bell(a, x, z) {
    a.one('thimble', { at: a.now + 0.15, vol: 0.55, rate: 0.48, x, z, rank: 2 });
    a.one('lead', { at: a.now + 0.4, vol: 0.3, x, z });
  },
  scissors(a, x, z) {
    const at = a.now;
    a.one('snip', { vol: 0.5, rate: 0.8, x, z, rank: 2 });
    a.one('shear', { at: at + 0.16, vol: 0.5, rate: 0.72, x: x - 1, z, rank: 2 });
    a.one('shear', { at: at + 0.33, vol: 0.38, rate: 0.93, x: x + 2, z });
    scatter(a, 'pin', 3, { after: 0.42, long: 0.35, vol: 0.3, x, z });
  },
  metronome(a, x, z) {
    const at = a.now;
    a.one('crack', { vol: 0.95, x, z, rank: 3 });
    a.one('clunk', { at: at + 0.22, vol: 0.7, x, z, rank: 3 });
    a.one('gears', { at: at + 0.3, vol: 0.5, x, z, rank: 3 });
    a.one('crack', { at: at + 0.7, vol: 0.55, rate: 0.75, x: x + 3, z, rank: 3 });
    a.one('thump', { at: at + 0.72, vol: 0.8, x, z, rank: 3 });
    a.one('shear', { at: at + 1.05, vol: 0.3, rate: 0.6, x: x - 4, z, rank: 2 });
    scatter(a, 'pin', 9, { after: 0.5, long: 1.5, vol: 0.36, x, z });
  },
  ...abroad.FALLS,
};
/** Being struck, and shrugging off lead. */
const STRUCK = {
  bobbin: (a, o) => a.one('biteWood', o),
  fork: (a, o) => a.one('shear', { ...o, rate: 1.3, hold: 0.18 }),
  bell: (a, o) => a.one('thimble', { ...o, rate: 0.55 }),
  cymbal: (a, o) => a.one('shear', { ...o, rate: 0.75, hold: 0.3 }),
  mother: (a, o) => a.one('thump', { ...o, vol: o.vol * 1.2, rate: 0.95 }),
  marble: (a, o) => a.one('glass', o),
  scissors: (a, o) => a.one('shear', { ...o, hold: 0.4 }),
  thimble: (a, o) => a.one('thimble', o),
  metronome(a, o) {
    a.one('knock', { ...o, vol: o.vol * 1.2 });
    a.one('tick', { ...o, rate: 0.7 });
  },
  ...abroad.STRUCK,
};

/** What a charm plays when you walk over it: scale notes over `from`, one every `gap` seconds. A fermata is held, a da capo goes back the
    way it came. */
const PLAYED = {
  fermata: { steps: [0, 2, 4, 5], gap: 0, from: 50, hold: 2.6 },
  dacapo: { steps: [5, 4, 2, 0, 2, 4, 5], gap: 0.055, from: 62, hold: 0.35 },
  forte: { steps: [0, 3, 5, 8], gap: 0.05, from: 38, hold: 1.4 },
  marcato: { steps: [0, 0, 0, 2, 2, 2], gap: 0.05, from: 50, hold: 0.12 },
  coda: { steps: [0, 1, 2, 3, 5], gap: 0.09, from: 57, hold: 0.9 },
};
export const WORLD_EVENTS = {
  /** Something in her throat: two coughs and a wheeze. */
  choke(a, { x, z }) {
    for (const [after, rate, vol] of [
      [0, 1.15, 0.6],
      [0.24, 1.35, 0.5],
    ]) {
      a.one('thump', { at: a.now + after, vol, rate, x, z, rank: 3 });
      a.one('air', { at: a.now + after, vol: vol * 0.7, rate: rate * 1.5, x, z, rank: 2 });
    }
    a.one('air', { at: a.now + 0.55, vol: 0.3, rate: 0.8, x, z, rank: 2 });
  },
  vault(a, { x, z }) {
    a.one('air', { vol: 0.5, rate: 0.75, x, z, rank: 3 });
    a.one('thump', { vol: 0.4, rate: 0.8, x, z, rank: 2 });
  },
  /** The lid comes off a captain: a cork, and a smaller, higher salute each time. */
  hatch(a, { x, z, enemy }, W) {
    const f = W.enemies.find(o => o.id === enemy);
    const root = f?.nest ? 57 : 69;
    a.one('thup', { vol: 0.7, rate: 1.7, x, z, rank: 3 });
    a.one('thimble', { at: a.now + 0.04, vol: 0.5, rate: f?.nest ? 1.2 : 1.7, x, z, rank: 2 });
    [0, 2, 4].forEach((k, i) =>
      a.note('felt', above(root, k), {
        at: a.now + 0.1 + i * 0.08,
        vol: 0.28,
        lp: 5000,
        hold: 0.2,
        x,
        z,
        lane: 'tell',
      }),
    );
  },
  /** Shop! */
  service(a, { x, z }) {
    for (let i = 0; i < 5; i++)
      a.note('felt', above(86, 0), {
        at: a.now + i * 0.085,
        vol: 0.3 - i * 0.03,
        lp: 9000,
        hold: 0.5,
        x,
        z,
        lane: 'tell',
      });
    a.one('shear', { vol: 0.4, rate: 1.9, hold: 0.5, x, z, rank: 3 });
  },
  /** From the top, and faster. */
  movement(a, { x, z }) {
    for (let i = 0; i < 4; i++)
      a.one('tick', { at: a.now + i * 0.15, vol: 0.55, rate: 1.4, x, z, lane: 'tell', rank: 3 });
    a.note('felt', above(50, 0), { at: a.now + 0.6, vol: 0.4, lp: 4000, hold: 0.8, x, z, lane: 'tell' });
  },
  boing(a, { x, z }) {
    a.one('spang', { vol: 0.4, rate: 0.62, hold: 0.35, x, z, rank: 2 });
    a.one('thump', { vol: 0.45, rate: 1.4, x, z, rank: 2 });
  },
  /** Swallowed. */
  eaten(a, { x, z }) {
    a.one('thump', { vol: 0.5, rate: 1.5, x, z, rank: 3 });
    a.one('thump', { at: a.now + 0.13, vol: 0.6, rate: 0.9, x, z, rank: 3 });
    a.one('air', { vol: 0.35, rate: 1.7, x, z, rank: 2 });
  },
  dash(a, { x, z, arrow }) {
    a.one('air', { vol: arrow ? 0.6 : 0.36, rate: (arrow ? 1 : 1.5) * a.vary(), x, z, rank: 2 });
    a.one('zip', { vol: 0.1, rate: 1.7, hold: 0.08, x, z });
  },
  step(a, { x, z }) {
    a.one('step', { vol: 0.11, rate: a.vary(0.12), x, z, rank: 0 });
  },
  hurt(a, { x, z }) {
    a.one('slap', { vol: 0.75, x, z, lane: 'tell', rank: 3 });
    a.mixer.dip(0.3, 0.9);
    a.mixer.clear(900, 0.2, 10, 4);
  },
  spit(a, { x, z, ammo, kind }) {
    const tell = { x, z, lane: 'tell', rank: 2 };
    if (ammo === 'gear') a.one('biteIron', { ...tell, vol: 0.53, rate: 1.35, hold: 0.09 });
    else if (ammo === 'bolt') a.one('spang', { ...tell, vol: 0.46, rate: 1.8, hold: 0.11 });
    else if (kind === 'bell') a.one('spit', { ...tell, vol: 0.7, rate: 0.65 });
    else a.one('spit', { vol: 0.64, rate: a.vary(), x, z, lane: 'tell' });
    a.mixer.clear(1300, 0.14, 9, 3);
  },
  /** Two plates meeting: the smack, the wash over it, and the floor. */
  crash(a, { x, z }) {
    const loud = { x, z, lane: 'tell', rank: 3 };
    a.one('shear', { ...loud, vol: 0.75, rate: 0.5, hold: 0.9 });
    a.one('shear', { ...loud, at: a.now + 0.02, vol: 0.45, rate: 0.78, hold: 0.6 });
    a.one('glass', { ...loud, vol: 0.3, rate: 0.55 });
    a.one('thump', { ...loud, vol: 0.5, rate: 0.9 });
    a.mixer.clear(3000, 0.35, 8, 2);
    a.score.stir(0.2);
  },
  snip(a, { x, z }) {
    a.one('snip', { vol: 0.6, rate: a.vary(0.04), x, z, lane: 'tell', rank: 2 });
    a.mixer.clear(2600, 0.2, 8, 2);
  },
  /** `heavy` covers glass on iron, steel points landing, and shot turned away by the boss's case: ask who is standing there. */
  bump(a, { x, z, speed = 5, heavy }, W) {
    let by = null;
    for (const f of W.enemies) {
      if (!(f.enter > 0) && a.enemies.get(f.id).enter > 0 && near(f, x, z, 0.5)) return land(a, f.kind, x, z);
      if (heavy && !by && f.kind !== 'marble' && near(f, x, z, 2.2)) by = f.kind;
    }
    if (speed < BRUSH || !a.apart(heavy ? 'clack' : 'bump', 0.035)) return;
    const k = clamp(speed / 14, 0, 1);
    if (by === 'scissors') {
      a.one('shear', { vol: 0.34, rate: 0.9, hold: 0.25, x, z });
      a.one('lead', { vol: 0.3, x, z });
    } else if (by === 'bell') {
      a.one('thimble', { vol: 0.35, rate: 0.55, hold: 0.05, x, z });
    } else if (by === 'metronome') {
      a.one('knock', { vol: 0.4, x, z });
      a.one('tick', { vol: 0.3, rate: 0.8, x, z });
    } else {
      const lp = 1500 + 9000 * k;
      if (heavy) a.one('glass', { vol: 0.55 * k, rate: a.vary() * 0.9, lp, x, z });
      else a.one('lead', { vol: 0.34 * k, rate: a.vary(), lp, x, z, rank: 0 });
    }
  },
  hit(a, { enemy, x, z, dmg = 1 }) {
    if (!a.apart('hit', 0.03)) return;
    const kind = a.enemies.get(enemy)?.kind;
    STRUCK[kind]?.(a, { vol: clamp(0.36 + dmg * 0.09, 0, 0.7), rate: a.vary(0.05), x, z, rank: 2 });
    a.score.stir(0.12);
  },
  die(a, { enemy, kind, x, z }) {
    FALLS[kind]?.(a, x, z);
    a.enemies.delete(enemy);
    a.score.stir(0.3);
  },

  // ── the pincushion ────────────────────────────────────
  /** The wrong answer: lead sinking into stuffing. */
  stick(a, { x, z }) {
    if (a.apart('stick', 0.03)) a.one('thup', { vol: 0.35, rate: 0.7, x, z });
  },
  puff(a, { x, z }) {
    a.one('thump', { vol: 0.4, x, z });
    a.one('whip', { vol: 0.2, x, z });
  },

  // ── the boss ──────────────────────────────────────────
  /** Its key falling out. Where it lands is heard when it gets there. */
  key(a, { x, z }) {
    [1, 1.3, 1.6].forEach((rate, i) =>
      a.one('tick', { at: a.now + i * 0.07, vol: 0.6, rate, x, z, lane: 'tell', rank: 2 }),
    );
  },
  tick(a, { side = 0, phase = 1, enemy }) {
    const x = (a.enemies.get(enemy)?.x || 0) + (side > 0 ? 5 : -5);
    a.one(side > 0 ? 'tick' : 'tock', { vol: 0.74 + phase * 0.05, x, lane: 'tell', rank: 3 });
    a.mixer.clear(1300, 0.13);
  },
  jam(a, { enemy, string }) {
    const { x = 0, z = 0 } = a.enemies.get(enemy) || {};
    a.one('clunk', { vol: 0.85, x, z, rank: 3 });
    a.one('creak', { vol: 0.5, rate: 0.5, x, z });
    const strained = { vol: 0.5, fall: -3, tau: 0.25, lp: 2500, hold: 0.9, x, z, lane: 'wire', rank: 3, grit: 0.5 };
    a.speak(string, a.note('wire', a.deep(string), strained));
    a.mixer.dip(0.4, 0.6);
  },
  open(a, { x, z }) {
    const at = a.now;
    for (let i = 0; i < 3; i++) a.one('creak', { at: at + i * 0.035, vol: 0.3, rate: 1.9 + i * 0.25, x, z });
    a.one('slab', { at: at + 0.13, vol: 0.95, x, z, rank: 3 });
    a.one('gears', { at: at + 0.16, vol: 0.55, x, z, rank: 2 });
    a.mixer.dip(0.5, 0.4);
    a.score.stir(0.5);
  },
  /** Timber. Going over, and not on purpose if it was a wire that did it. */
  topple(a, { x, z, oops }) {
    for (let i = 0; i < 5; i++)
      a.one('creak', {
        at: a.now + i * 0.06,
        vol: 0.55 + i * 0.06,
        rate: (oops ? 1.7 : 1.1) - i * 0.12,
        x,
        z,
        lane: 'tell',
        rank: 3,
      });
    if (oops) a.one('spang', { vol: 0.4, rate: 0.8, x, z, rank: 2 });
  },
  slam(a, { x, z, feet }) {
    const at = a.now;
    a.one('slab', { vol: feet ? 0.7 : 1, rate: feet ? 0.9 : 0.7, x, z, rank: 3 });
    a.one('thump', { vol: 0.9, rate: 0.55, x, z, rank: 3 });
    a.one('gears', { at: at + 0.05, vol: 0.5, rate: 0.8, x, z, rank: 2 });
    if (feet) return;
    a.one('crack', { vol: 0.6, rate: 0.8, x, z, rank: 2 });
    scatter(a, 'pin', 6, { after: 0.15, long: 0.8, vol: 0.3, x, z });
    a.mixer.dip(0.4, 0.4);
    a.mixer.clear(700, 0.25, 9, 3);
  },
  phase(a, { enemy }) {
    const { x = 0, z = 0 } = a.enemies.get(enemy) || {};
    const at = a.now;
    a.one('crack', { vol: 0.8, x, z, rank: 3 });
    a.one('gears', { at: at + 0.2, vol: 0.45, x, z, rank: 2 });
    a.one('scrape', { at: at + 0.3, vol: 0.34, lane: 'score' });
  },

  /** A line of the company goes down together: one chord under all of them. */
  bows(a, { last }) {
    const root = above(last ? 37 : 49, 1);
    [0, 2, 3, 5].forEach((k, i) =>
      a.note('felt', above(root, k), {
        at: a.now + i * 0.03,
        vol: last ? 0.44 : 0.3,
        lp: 4200,
        hold: last ? 3 : 1,
        lane: 'tell',
        rank: 3,
        x: i * 3 - 5,
      }),
    );
    a.one('air', { vol: 0.24, rate: 0.7 });
  },

  // ── the evening ───────────────────────────────────────
  /** A small bright thing has come down: two notes that ask a question. */
  charm(a, { x, z }) {
    const n = above(62, 1);
    a.note('felt', n, { vol: 0.3, lp: 5200, hold: 0.5, x, z, rank: 2 });
    a.note('felt', above(n, 2), { at: a.now + 0.11, vol: 0.34, lp: 5200, hold: 0.7, x, z, rank: 2 });
    a.one('pin', { vol: 0.3, x, z });
  },
  /** And each answers it in its own way. */
  charmPlayed(a, { kind, x, z }) {
    const { steps, gap, from, hold } = PLAYED[kind];
    steps.forEach((k, i) =>
      a.note('felt', above(from, k), {
        at: a.now + i * gap,
        vol: 0.46,
        lp: 6500,
        hold,
        x: x + (i - 1) * 2,
        z,
        lane: 'tell',
        rank: 3,
      }),
    );
    a.one('glass', { vol: 0.24, rate: 1.5, lp: 6000, x, z });
    a.mixer.dip(0.6, 0.5);
    a.score.stir(0.3);
  },
  /** Something with style in it: a quick run up, longer the more it was worth. */
  trick(a, { points, x, z }) {
    const many = points >= 700 ? 5 : points >= 300 ? 4 : 3;
    for (let i = 0; i < many; i++)
      a.note('felt', above(62, i + 1), { at: a.now + 0.12 + i * 0.06, vol: 0.26, lp: 7000, hold: 0.4, x, z, rank: 2 });
  },
  charmTurns(a, { x, z }) {
    if (a.apart('charmTurns', 0.05)) a.one('biteIron', { vol: 0.4, rate: 1.5, x, z, rank: 2 });
  },
  charmOver(a, { x, z }) {
    a.note('felt', above(62, 1), { vol: 0.2, lp: 2200, hold: 0.3, fall: 2, tau: 0.2, x, z });
  },
  charmLost(a, { x, z }) {
    a.one('knock', { vol: 0.2, rate: 1.4, x, z });
  },
  wave(a, { n = 1 }, W) {
    if (W.road)
      n = 1 + Math.floor((n - 1) / 2); // it goes on for longer than a night, so it warms more slowly
    else if (!W.encore) n -= startOf(W.instrument || 0); // each night warms up from cold
    a.score.wave(n - 1);
    const at = a.now;
    a.note('felt', 26, { at, vol: 0.62, lp: 1400, lane: 'score', grit: 0.8, rank: 3 });
    a.note('felt', 38, { at: at + 0.015, vol: 0.3, lp: 1400, lane: 'score', rank: 3 });
    a.one('scrape', { vol: 0.14 + Math.min(n, 12) * 0.03, lane: 'score' });
  },
  /** Everything stops, the room is damped, and into the silence one soft note. */
  /** An étude is no louder for being another go. It starts as warm as its place in the book. */
  etude(a, { n }) {
    a.score.heat = n < 4 ? 0 : n < 7 ? 1 : 2;
  },
  won(a, e, W) {
    if (W.etude) return; // the medal says it

    const REST = 3.4;
    a.score.off = true;
    a.mixer.silence(0.08);
    a.mixer.damp(1.6, REST - 0.1);
    const at = a.now + REST;
    a.note('felt', 26, { at, vol: 0.5, lp: 1500, lane: 'last', rank: 3 });
    a.note('felt', 38, { at: at + 0.01, vol: 0.42, lp: 1800, lane: 'last', rank: 3 });
    a.note('felt', 57, { at: at + 0.03, vol: 0.26, lp: 2200, lane: 'last', rank: 3 });
  },
  lost(a, e, W) {
    if (W.etude) return void a.one('spang', { vol: 0.4, rate: 0.8 });
    a.score.off = true;
    a.mixer.silence(0.15);
    a.one('spang', { vol: 0.75, rate: 0.62, lane: 'last', rank: 3 });
    a.note('wire', 26, { at: a.now + 0.05, vol: 0.6, fall: 7, tau: 0.5, lp: 1200, lane: 'last', rank: 3 });
  },
};
