/** What your own strings say. Each function answers one event from the rules; `a` is the Audio it speaks through.
    `silent: a.wires.active` marks what a wire says for itself when it is worked out as you touch it (physical/controller.js). Everything
    round about it, the wood, the air, the lead, is said here either way. Every other note on the wire in this lane is played as a recording by
    the one engine and sung by the other (index.js), and `sung` is what the singing does differently. */
import { nearestEdge } from '../../shared/arena.js';
import { clamp } from '../../shared/math.js';
import { SHOT_PLUCK } from '../../sim/tuning.js';
import { run, tell } from '../figures.js';
import { above, LOWEST, HIGHEST, TIGHTEN } from '../scale.js';

const lane = 'wire';
/** Time constants for letting a ring go: a hand laid on it, a string taken down, and a chord making way for the next. */
const HAND = 0.08;
const RETIRED = 0.25;
const PASSING = 0.25;

const byPitch = (a, b) => a - b;
/** You are the arrow: the string you held was let go by dashing off it, in this same tick. */
const flown = W => W.events.some(e => e.type === 'dash' && e.arrow);
/** What shut a trap, read from what else happened in the tick it shut. Nothing says so outright. */
function closedBy({ events, player }) {
  const was = type => events.some(e => e.type === type);
  if (was('dash')) return 'dash';
  if (was('loose')) return 'throw';
  if (was('bite')) return 'landing';
  return player.mode === 'dash' ? 'dash' : 'landing';
}

/** The notes of a chord, spread for the ear: never fewer than four, the lowest a bass string, and `turns` inversions up. */
export function voicing(notes, turns) {
  const all = [...new Set(notes)].sort(byPitch).slice(0, 5);
  while (all[0] > 55) all.push(all.shift() - 12) && all.sort(byPitch);
  for (let k = 2; all.length < 4; k++) {
    const n = above(all[0], k);
    if (!all.includes(n)) all.push(n);
  }
  all.sort(byPitch);
  for (let i = 0; i < turns; i++) {
    const n = all.shift() + 12;
    if (!all.includes(n) && n < 90) all.push(n);
    all.sort(byPitch);
  }
  return all;
}

export const STRING_EVENTS = {
  fire(a, { x, z }) {
    a.stop(a.reel);
    a.reel = a.one('zip', { vol: 0.34, rate: 1.05 * a.vary(0.04), x, z, lane });
  },
  bite(a, { string, x, z }) {
    const { iron } = nearestEdge(x, z);
    a.one(iron ? 'biteIron' : 'biteWood', { vol: 0.42, rate: a.vary(), x, z, lane });
    const silent = a.wires.active;
    if (a.apart('taut', 0.02)) a.note('wire', a.pitch(string), { vol: 0.1, lp: 1800, hold: 0.25, x, z, lane, silent });
  },
  catch(a, { string, x, z, count = 1, heavy, ammo }) {
    if (heavy) {
      a.one('glass', { vol: 0.5, rate: 0.55, lp: 4500, x, z, lane, rank: 2 });
      a.one('thump', { vol: 0.6, x, z, lane, rank: 2 });
      const silent = a.wires.active;
      a.note('wire', a.deep(string), { vol: 0.34, lp: 900, hold: 0.3, fall: 2, tau: 0.08, x, z, lane, silent });
      a.apart('catch', 0);
    } else if (a.apart('catch', 0.03)) {
      // A gear's teeth go over the wire one after another, a bolt fizzes: long enough to be heard past the thup.
      if (ammo === 'gear')
        run(a, 'biteIron', 2, { gap: 0.05, vol: 0.36, fade: 0.7, rate: 0.8, hold: 0.05, x, z, lane });
      if (ammo === 'bolt') a.one('zip', { vol: 0.3, rate: 2, hold: 0.14, x, z, lane });
      const up = Math.min(7, count - 1); // each one it holds stretches it a little tighter
      a.one('thup', { vol: 0.5, rate: 2 ** ((a.deep(string) + up - 41) / 12), x, z, lane, rank: 2 });
    }
  },
  // Leave the first instant to the trap and the things it broke.
  charged(a, { x, z }) {
    a.one('zip', { at: a.now + 0.24, vol: 0.26, rate: 1.5, hold: 0.13, x, z });
  },
  /** Struck twice, and low: once is only a hook biting iron. It comes in the thick of things, so they make way for it. */
  shield(a, { x, z }) {
    const warning = tell(x, z);
    a.one('biteIron', { ...warning, vol: 0.32, rate: 0.5 });
    a.one('biteIron', { ...warning, at: a.now + 0.085, vol: 0.245, rate: 0.75 });
    a.mixer.clear(1500, 0.16, 8, 3);
  },
  claimed(a, { x, z }) {
    a.one('stamp', { at: a.now + 0.32, vol: 0.42, x, z, rank: 2 });
  },
  overdrive(a, { x, z }) {
    a.one('whip', { vol: 0.52, rate: 1.45, x, z, lane, rank: 2 });
    // The throw lies over the whip. Three sparks run on after it has hit.
    run(a, 'spang', 3, { after: 0.05, gap: 0.07, vol: 0.6, rate: 2, hold: 0.06, x, z, lane, rank: 2 });
  },
  ricochet(a, { x, z }) {
    if (!a.apart('ricochet', 0.055)) return;
    a.one('biteIron', { vol: 0.46, rate: 2.2, fall: 6, x, z, rank: 2 });
    a.one('tick', { at: a.now + 0.045, vol: 0.4, rate: 1.8, x, z, rank: 2 }); // on, and into something else
  },
  discharge(a, { x, z }) {
    if (!a.apart('discharge', 0.08)) return;
    a.one('spang', { vol: 0.48, rate: 2, hold: 0.05, x, z, rank: 2 });
    run(a, 'tick', 4, { after: 0.05, gap: 0.05, vol: 0.3, fade: 0.85, rate: 2, x, z }); // it crackles as it goes
  },
  loose(a, { string, x, z, power = 0.5, count = 0 }, W) {
    const n = a.pitch(string);
    const deep = a.deep(string);
    const p = clamp(power);
    const hold = 0.5 + p * 1.1;
    // Two strings: a bass one, and yours or the octave over it. So one of the two is always yours, and where the wires speak for themselves
    // it has said so. The other is sung under it, with no further to fall than a real wire has.
    const yours = n > deep;
    const live = a.wires.active;
    const sung = { fall: 0.11 * p * p };
    const from = { x, z, lane, rank: 3, fall: TIGHTEN * Math.max(p, 0.15), tau: 0.05 + p * 0.07, sung };
    const low = { ...from, vol: 0.42 + p * 0.36, lp: 700 + p * 6500, hold, grit: 0.25 + p * 0.75 };
    const high = { ...from, vol: 0.2 + p * 0.16, lp: 1500 + p * 5000, hold: hold * 0.7 };
    a.speak(
      string,
      a.note('wire', deep, { ...low, silent: live && !yours }),
      a.note('wire', yours ? n : n + 12, { ...high, silent: live && yours }),
    );
    // The thump is the weight leaving. With nothing in the crook there is hardly any, only the wire cutting the air; and when what leaves is
    // you, the dash brings its own air.
    const arrow = flown(W);
    const weight = arrow ? 0.35 : count ? 1 : 0.4;
    a.one('thump', { vol: (0.22 + p * 0.45) * weight, x, z, lane, rank: 2 });
    if (p > 0.35 && !arrow) a.one('air', { vol: (count ? 0.3 : 0.45) * p, rate: 0.9 + p * 0.5, x, z, lane, rank: 0 });
    // The lead rattles out after the thump, which would otherwise cover it.
    if (count) a.one('lead', { at: a.now + 0.045, vol: Math.min(0.5, 0.2 + count * 0.06), x, z, lane });
    a.mixer.dip(1 - 0.65 * p, 0.45);
    a.score.stir(p * (count ? 0.3 : 0.12));
  },
  /** Batted off a standing string: short and bright. Off one laid at the last instant: it sings, with its harmonics
      above it, far enough apart to be heard climbing. */
  twang(a, { string, x, z, speed = 8, parry }) {
    if (!a.apart(parry ? 'parry' : string, 0.045)) return;
    let n = a.pitch(string);
    while (n < 57) n += 12;
    if (parry) {
      const at = a.now;
      a.note('wire', n, { vol: 0.62, lp: 14000, hold: 0.5, fall: 1.2, tau: 0.03, x, z, lane, grit: 0.3, rank: 3 });
      a.note('wire', n + 12, { at: at + 0.05, vol: 0.3, hold: 0.6, x: x - 4, z, lane, rank: 2 });
      a.note('wire', Math.min(HIGHEST, above(n, 3) + 12), {
        at: at + 0.1,
        vol: 0.24,
        hold: 0.7,
        x: x + 4,
        z,
        lane,
        rank: 2,
      });
      a.one('biteIron', { vol: 0.8, rate: 2.4, x, z, lane });
      a.mixer.dip(0.45, 0.4);
      a.score.echo(n);
      return;
    }
    const k = clamp(speed / 16, 0.35, 1);
    const silent = a.wires.active;
    a.note('wire', n, { vol: 0.42 * k + 0.12, lp: 9000, hold: 0.13, fall: 0.7, tau: 0.02, x, z, lane, silent });
    a.one('pin', { vol: 0.2 * k, x, z, lane, rank: 0 });
    a.mixer.dip(0.75, 0.2);
  },
  pluck(a, { string, x, z, amp = 0.5 }, W) {
    // a shot of yours passing through: a whole volley says it once
    if (!a.apart(string, amp === SHOT_PLUCK ? 0.2 : 0.045)) return;
    const k = clamp(amp);
    // Taking hold of a string quiets it; anything else only adds to what it is saying.
    if (W.player.mode === 'hold' && W.player.string === string) a.letGo(string, HAND);
    const silent = a.wires.active;
    a.brush(
      string,
      a.note('wire', a.pitch(string), { vol: 0.05 + 0.45 * k, lp: 900 + 2200 * k, hold: 0.8, x, z, lane, silent }),
    );
  },
  cut(a, { string, x, z }) {
    a.hush(string);
    a.stop(a.reel);
    if (!a.apart('cut', 0.05)) return;
    a.one('spang', { vol: 0.8, rate: a.vary(0.08), x, z, lane, rank: 3, silent: a.wires.active });
    a.mixer.dip(0.35, 0.5);
  },
  gone(a, { string }, W) {
    a.hush(string, RETIRED);
    // The old string says its own note once on the way down: the coda to the first trap, so nothing steps back for it.
    const old = W.strings.some(s => s.id === string && s.old);
    if (old) a.note('wire', a.pitch(string), { vol: 0.4, lp: 2200, hold: 2.5, lane, rank: 2 });
    a.forget(string);
    // Slack and low: at full height it was the hiss of a fork drawing back.
    if (a.apart('gone', 0.08))
      a.one('whip', { at: a.now + (old ? 0.35 : 0), vol: 0.24, rate: 0.75 * a.vary(), lane, rank: 0 });
  },
  /** Shut. One rising note for each of them that is in it, while nothing moves, and then the chord. The first knock
      says how it was done: a hook landing taps, a string thrown straight thuds, and you going out through the side is a lash. */
  shut(a, { enemies, x, z, breath }, W) {
    const n = enemies.length;
    const how = closedBy(W);
    if (how === 'dash') a.one('whip', { vol: 0.45, rate: 1.3, x, z, lane });
    else if (how === 'throw') a.one('knock', { vol: 0.48, rate: 0.75, x, z, lane });
    else a.one('knock', { vol: 0.3, rate: 1.3, x, z, lane });
    a.one('latch', { vol: 0.3, x, z, rank: 1 });
    for (let i = 0; i < n; i++) {
      const at = a.now + (n > 1 ? (i / (n - 1)) * (breath - 0.1) : 0.02);
      const vol = 0.24 + 0.05 * i;
      a.note('felt', above(56, i + (n > 1 ? 1 : 3)), { at, vol, lp: 3600, hold: 0.16, x, z, lane: 'tell', rank: 3 });
      a.one('thup', { at, vol: 0.3 + 0.06 * i, rate: 1 + i * 0.12, x, z, lane });
    }
    a.mixer.dip(0.35, breath + 0.1);
  },
  /** The reward: every string around the space, spoken as one rolled chord, low to high, with its own octave blooming above. A trap
      closing is always given in full, and the soundboard answers it. Ringing it again with a dash is shorter and drier, and runs the other
      way, high to low. Close on another's heels a chord is turned one
      inversion higher: a run of them climbs instead of piling up. */
  chord(a, { notes = [], cause, enemies = [] }) {
    const quiet = a.since('chord');
    if (!notes.length || !a.apart('chord', 0.09)) return;
    const full = cause === 'dash' ? 0 : 1;
    a.climb = quiet < 4 ? Math.min(4, a.climb + 1) : 0;
    const all = voicing(notes, a.climb);
    const vol = (0.58 + 0.22 * full) / Math.sqrt(all.length);
    const hold = full ? 1.8 : 0.35;
    const at = a.now;
    const voices = [];
    all.forEach((n, i) => {
      const x = (i / (all.length - 1) - 0.5) * 12;
      const when = at + (full ? i * 0.034 : (all.length - 1 - i) * 0.018);
      voices.push(a.note('wire', n, { at: when, vol, lp: 7000, hold, x, lane, rank: 2 }));
      if (full > 0.5 || i === all.length - 1) {
        const bloom = { at: when + 0.05, vol: vol * 0.36, lp: 9000, hold: hold * 0.9, x: -x, lane };
        voices.push(a.note('wire', Math.min(HIGHEST, n + 12), bloom));
      }
    });
    const bass = Math.max(LOWEST, all[0] > 47 ? all[0] - 12 : all[0]);
    if (full > 0.5) voices.push(a.note('felt', bass, { vol: 0.34, lp: 1200, hold: 2, lane, grit: 0.5 }));
    a.letGo('chord', PASSING);
    a.ringing.set('chord', voices);
    a.one('knock', { vol: 0.2 + 0.15 * full, lane });
    // The more of them, the more of the piano answers.
    const many = full ? Math.min(5, enemies.length) : 0;
    for (let i = 1; i < many; i++) {
      const when = at + 0.05 + i * 0.075;
      a.one('thump', { at: when, vol: 0.4 + 0.08 * i, rate: 0.95 - 0.07 * i, lane });
      const high = Math.min(HIGHEST, above(all.at(-1), i));
      voices.push(a.note('felt', high, { at: when, vol: 0.2, lp: 5200, hold: 1.6, lane }));
    }
    // The whole board, so it comes from the middle.
    if (full && enemies.length) a.wires.bloom?.(all.slice(0, 2), { vol: 0.3, x: 0 });
    a.mixer.dip(0.65 - 0.25 * full, 0.4 + 0.7 * full);
    a.score.answer(all);
  },
  /** One hit point back: a tuning pin turned three times with the string sounding, and on the third it comes true. */
  mend(a, { x, z }) {
    const at = a.now + 0.5;
    const TURNS = [
      { flat: -5, after: 0, tau: 0.9, hold: 0.26 },
      { flat: -2.2, after: 0.42, tau: 0.9, hold: 0.26 },
      { flat: -0.4, after: 0.84, tau: 0.12, hold: 1.5 },
    ];
    TURNS.forEach(({ flat, after, tau, hold }, i) => {
      a.note('wire', 57, { at: at + after, vol: 0.2 + i * 0.05, fall: flat, tau, lp: 3200, hold, x, z, lane, rank: 2 });
      for (let k = 0; k < 3; k++)
        a.one('creak', { at: at + after + 0.09 + k * 0.05, vol: 0.2, rate: 0.7 + i * 0.12 + k * 0.04, x, z, lane });
    });
    a.note('wire', 69, { at: at + 1.02, vol: 0.13, hold: 1.2, x, z, lane });
  },
};
