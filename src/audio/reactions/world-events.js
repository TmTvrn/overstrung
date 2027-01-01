/** What everything else says: you on your feet, the things that hunt you, and the end. Each function answers one event from the rules;
    `a` is the Audio it speaks through. */
import { clamp } from '../../shared/math.js';
import { startOf } from '../../shared/tour.js';
import { above } from '../scale.js';
import { FALLS, LANDS, SHRUGS, STRUCK } from '../instruments/index.js';
import { tell } from '../figures.js';

const BRUSH = 1.2; // slower than this, a knock is only a touch
const REST = 3.4; // seconds from the last blow to the last note
const near = (f, x, z, r) => (f.x - x) ** 2 + (f.z - z) ** 2 < r * r;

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
  /** Something in somebody's throat: two coughs and a wheeze. */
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
  dash(a, { x, z, arrow }) {
    a.one('air', { vol: arrow ? 0.6 : 0.36, rate: (arrow ? 1 : 1.5) * a.vary(), x, z, rank: 2 });
    a.one('zip', { vol: arrow ? 0.3 : 0.1, rate: 1.7, hold: arrow ? 0.16 : 0.08, x, z });
    // You are still going when a thrown string would have stopped.
    if (arrow) a.one('air', { at: a.now + 0.11, vol: 0.5, rate: 1.6, x, z, rank: 2 });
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
    const warning = tell(x, z);
    if (ammo === 'gear') a.one('biteIron', { ...warning, vol: 0.53, rate: 1.35, hold: 0.09 });
    else if (ammo === 'bolt') a.one('spang', { ...warning, vol: 0.46, rate: 1.8, hold: 0.11 });
    else if (kind === 'bell') a.one('spit', { ...warning, vol: 0.7, rate: 0.65 });
    else a.one('spit', { vol: 0.64, rate: a.vary(), x, z, lane: 'tell' });
    a.mixer.clear(1300, 0.14, 9, 3);
  },
  /** `heavy` covers glass on iron, steel points landing, and shot turned away by the boss's case: ask who is standing there. */
  bump(a, { x, z, speed = 5, heavy }, W) {
    let by = null;
    for (const f of W.enemies) {
      if (!(f.enter > 0) && a.enemies.get(f.id).enter > 0 && near(f, x, z, 0.5)) return LANDS[f.kind]?.(a, x, z);
      if (heavy && !by && f.kind !== 'marble' && near(f, x, z, 2.2)) by = f.kind;
    }
    if (speed < BRUSH || !a.apart(heavy ? 'clack' : 'bump', 0.035)) return;
    const k = clamp(speed / 14, 0, 1);
    if (SHRUGS[by]) SHRUGS[by](a, x, z);
    else if (heavy) a.one('glass', { vol: 0.55 * k, rate: a.vary() * 0.9, lp: 1500 + 9000 * k, x, z });
    else a.one('lead', { vol: 0.34 * k, rate: a.vary(), lp: 1500 + 9000 * k, x, z, rank: 0 });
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

  phase(a, { enemy }) {
    const { x = 0, z = 0 } = a.enemies.get(enemy) || {};
    const at = a.now;
    // In the lane for warnings, or it would be held down with everything it is meant to be heard over.
    a.one('crack', { ...tell(x, z, 3), vol: 0.54 });
    a.mixer.clear(3000, 0.3, 6, 2);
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
  /** Swung round in the air: a swoop upwards. A bite of iron here was a gear being spat at you. */
  charmTurns(a, { x, z }) {
    if (a.apart('charmTurns', 0.05))
      a.one('zip', { vol: 0.4, rate: 1.6, fall: -9, tau: 0.06, hold: 0.13, x, z, rank: 2 });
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
  /** An étude is no louder for being another go. It starts as warm as its place in the book. */
  etude(a, { n }) {
    a.score.heat = n < 4 ? 0 : n < 7 ? 1 : 2;
  },
  /** Everything stops, the room is damped, and into the silence one soft note. */
  won(a, e, W) {
    if (W.etude) return; // the medal says it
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
