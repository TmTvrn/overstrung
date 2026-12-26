/** What is heard at a van. The shape of this is in ./index.js. Glass, springs, and something humming that ought to be earthed. */
import { habit, run, settle, tell } from '../figures.js';

const D = 26; // the lowest string there is: everything the Amp says is a power chord on it, or above it

/** Small parts, coming to rest. */
const rattle = (a, name, n, after, gap, vol, rate, x, z) =>
  settle(a, name, n, { after, gap, vol, rate, loose: 0.06, x, z });
/** Root, fifth, octave: the whole of the Amp's harmony. */
function power(a, root, vol, x, z, spread = 0.012, lane) {
  [0, 7, 12, 19].forEach((up, i) =>
    a.note('wire', root + up, { at: a.now + i * spread, vol: vol * (1 - i * 0.14), x, z, rank: 3, lane }),
  );
}
/** A mains hum and what rides on it, as long as `long`. */
const buzz = (a, vol, rate, x, z, lane) => a.one('zip', { vol, rate, hold: 0.12, x, z, lane, rank: 1 });

export const hollow = {
  lands: {
    valve(a, x, z) {
      a.one('glass', { vol: 0.34, rate: 1.35, x, z });
      a.one('pin', { at: a.now + 0.03, vol: 0.3, rate: 0.9, x, z });
    },
    dice(a, x, z) {
      a.one('thump', { vol: 0.5, rate: 0.9, x, z });
      a.one('thup', { at: a.now + 0.05, vol: 0.4, rate: 0.8, x, z });
    },
    jack(a, x, z) {
      a.one('clunk', { vol: 0.36, rate: 1.5, x, z });
      a.one('spang', { at: a.now + 0.04, vol: 0.16, rate: 1.7, hold: 0.15, x, z });
    },
    wah(a, x, z) {
      a.one('clunk', { vol: 0.55, rate: 0.8, x, z });
      a.one('thump', { vol: 0.7, rate: 0.7, x, z });
      a.one('creak', { at: a.now + 0.12, vol: 0.3, rate: 0.8, x, z });
    },
    fuzz(a, x, z) {
      a.one('thump', { vol: 0.5, rate: 0.8, x, z });
      a.one('spit', { at: a.now + 0.05, vol: 0.3, rate: 0.6, x, z });
    },
    amp(a, x, z) {
      a.one('thump', { vol: 0.9, rate: 0.5, x, z, rank: 3 });
      a.one('clunk', { vol: 0.6, rate: 0.7, x, z });
      // Its reverb tank takes the knock.
      run(a, 'spang', 5, { after: 0.05, gap: 0.09, vol: 0.3, fade: 0.75, rate: 0.5, up: 0.04, x, z });
      power(a, D, 0.2, x, z);
    },
  },
  falls: {
    valve(a, x, z) {
      a.one('glass', { vol: 0.7, rate: 1.15, x, z, rank: 2 });
      a.one('crack', { at: a.now + 0.02, vol: 0.4, rate: 1.4, x, z });
      rattle(a, 'glass', 6, 0.09, 0.1, 0.3, 1.8, x, z);
    },
    dice(a, x, z) {
      a.one('thump', { vol: 0.6, rate: 0.8, x, z, rank: 2 });
      a.one('air', { vol: 0.5, rate: 0.9, x, z });
      rattle(a, 'thup', 5, 0.22, 0.16, 0.36, 1.1, x, z);
      rattle(a, 'pin', 6, 0.3, 0.13, 0.28, 0.8, x, z);
    },
    jack(a, x, z) {
      a.one('clunk', { vol: 0.5, rate: 1.4, x, z, rank: 2 });
      a.one('zip', { vol: 0.4, rate: 0.5, hold: 0.3, x, z });
      rattle(a, 'pin', 5, 0.2, 0.14, 0.3, 0.7, x, z);
    },
    wah(a, x, z) {
      a.one('clunk', { vol: 0.8, rate: 0.7, x, z, rank: 3 });
      a.one('air', { vol: 0.7, rate: 0.5, x, z, rank: 3 });
      a.one('spang', { at: a.now + 0.1, vol: 0.5, rate: 0.7, x, z, rank: 2 });
      rattle(a, 'pin', 8, 0.35, 0.16, 0.36, 0.7, x, z);
    },
    fuzz(a, x, z) {
      a.one('thup', { vol: 0.7, rate: 0.5, x, z, rank: 2 });
      a.one('spit', { at: a.now + 0.06, vol: 0.5, rate: 0.45, x, z });
      rattle(a, 'clunk', 4, 0.24, 0.15, 0.26, 1.5, x, z);
    },
    /** The last chord, let go. Then the hum, going down as the lights do, and one switch. */
    amp(a, x, z) {
      a.one('slab', { vol: 0.8, rate: 0.6, x, z, rank: 3 });
      run(a, 'spang', 9, { after: 0.1, gap: 0.16, vol: 0.4, fade: 0.8, rate: 0.75, up: -0.05, x, z, rank: 2 });
      rattle(a, 'glass', 9, 0.3, 0.2, 0.36, 1.5, x, z);
      a.one('clunk', { at: a.now + 2.4, vol: 0.5, rate: 1.7, x, z, rank: 3 });
    },
  },
  struck: {
    valve: (a, o) => a.one('glass', { ...o, rate: 1.5 }),
    jack(a, o) {
      a.one('clunk', { ...o, rate: 1.6 });
      a.one('spang', { ...o, vol: o.vol * 0.4, rate: 1.6, hold: 0.12 });
    },
    dice: (a, o) => a.one('thup', { ...o, rate: 0.9 }),
    wah: (a, o) => a.one('clunk', { ...o, rate: 0.9 }),
    fuzz(a, o) {
      a.one('thup', { ...o, rate: 0.75 });
      a.one('spit', { ...o, vol: o.vol * 0.5, rate: 0.7 });
    },
    amp(a, o) {
      a.one('knock', o);
      a.one('spang', { ...o, vol: o.vol * 0.6, rate: 0.6 });
    },
  },
  events: {
    valverush(a, { x, z }) {
      a.one('spit', { vol: 0.6, rate: 1.5, x, z, lane: 'tell', rank: 2 });
      a.one('whip', { vol: 0.35, rate: 0.8, x, z });
    },
    valveburst(a, { x, z, reach }) {
      const big = reach > 4 ? 1.25 : 1;
      a.one('crack', { vol: 0.8 * big, rate: 0.8 / big, x, z, rank: 3 });
      a.one('glass', { vol: 0.7, rate: 0.9, x, z, rank: 3 });
      a.one('thump', { vol: 0.8 * big, rate: 0.55, x, z, rank: 3 });
      rattle(a, 'glass', 6, 0.12, 0.09, 0.3, 1.9, x, z);
      a.score.stir(0.25);
    },
    dicethud: (a, { x, z }) => a.one('thup', { vol: 0.4, rate: 0.7, x, z }),
    diceroll(a, { x, z }) {
      run(a, 'thup', 4, { gap: 0.15, vol: 0.34, rate: 0.8, up: 0.12, x, z, lane: 'tell' });
    },
    /** So many spots, so many notes. You can count what is coming. */
    diceshow(a, { x, z, n }) {
      a.one('thump', { vol: 0.4, rate: 1.1, x, z });
      run(a, 'pin', n, { after: 0.08, gap: 0.07, vol: 0.4, rate: 0.7, up: 0.1, ...tell(x, z) });
    },
    diceflip(a, { x, z, n }) {
      a.one('thup', { vol: 0.6, rate: 1.4, x, z, rank: 3 });
      a.one('pin', { at: a.now + 0.12, vol: 0.45, rate: n > 3 ? 1.4 : 0.7, x, z, rank: 2 });
    },
    /** Boxcars. */
    dicetwin(a, { x, z }) {
      run(a, 'pin', 6, { gap: 0.05, vol: 0.45, rate: 0.7, up: 0.12, ...tell(x, z, 3) });
      a.one('air', { at: a.now + 0.1, vol: 0.5, rate: 0.7, x, z, rank: 2 });
    },
    wahgulp(a, { x, z }) {
      a.one('thump', { vol: 0.6, rate: 1.5, x, z, rank: 3 });
      a.one('thump', { at: a.now + 0.13, vol: 0.7, rate: 0.8, x, z, rank: 3 });
    },
    wahspat: (a, { x, z }) => a.one('spit', { vol: 0.8, rate: 0.6, x, z, rank: 3 }),
    fuzzgulp(a, { x, z }) {
      a.one('zip', { vol: 0.3, rate: 1.4, hold: 0.09, x, z, rank: 2 });
      a.one('thump', { at: a.now + 0.12, vol: 0.6, rate: 1.3, x, z, rank: 3 });
    },
    /** Pardon. */
    fuzzburp(a, { x, z }) {
      a.one('creak', { vol: 0.8, rate: 0.4, x, z, lane: 'tell', rank: 3 });
      a.one('spit', { vol: 0.8, rate: 0.3, x, z, lane: 'tell', rank: 3 });
    },
    dicesnag(a, { x, z }) {
      a.one('creak', { vol: 0.6, rate: 0.7, x, z, rank: 2 });
      a.one('whip', { vol: 0.4, rate: 0.7, x, z });
      for (const dx of [-2, 2]) a.one('thup', { at: a.now + 0.1, vol: 0.4, rate: 0.6, x: x + dx, z });
    },
    jackplug(a, { x, z }) {
      a.one('clunk', { vol: 0.6, rate: 1.7, x, z, lane: 'tell', rank: 2 });
      buzz(a, 0.3, 0.42, x, z, 'tell');
    },
    jackrun: (a, { x, z }) => a.one('zip', { vol: 0.42, rate: 1.1, hold: 0.7, x, z, lane: 'tell', rank: 2 }),
    jacktrip(a, { x, z }) {
      a.one('slap', { vol: 0.6, x, z, rank: 2 });
      a.one('clunk', { at: a.now + 0.09, vol: 0.45, rate: 1.3, x, z });
      rattle(a, 'pin', 4, 0.2, 0.12, 0.3, 0.8, x, z);
    },
    jacklive(a, { x, z }) {
      a.one('clunk', { vol: 0.7, rate: 1.2, x, z, rank: 3 });
      a.note('wire', D + 12, { vol: 0.4, x, z, rank: 2 });
      buzz(a, 0.5, 0.4, x, z);
    },
    jackbite(a, { x, z }) {
      a.one('spit', { vol: 0.7, rate: 1.9, x, z, rank: 2 });
      buzz(a, 0.5, 1.7, x, z);
    },
    jackyank(a, { x, z }) {
      a.one('snip', { vol: 0.6, x, z, rank: 2 });
      a.one('spit', { vol: 0.6, rate: 0.6, x, z, rank: 2 });
      a.one('whip', { at: a.now + 0.05, vol: 0.4, rate: 0.7, x, z });
      a.score.stir(0.2);
    },
    /** Waa: up it goes... */
    wahwaa(a, { x, z }) {
      a.mixer.clear(900, 0.7);
      run(a, 'air', 6, { gap: 0.13, vol: 0.2, swell: 0.05, rate: 0.5, up: 0.13, x, z, lane: 'tell' });
      a.one('creak', { vol: 0.4, rate: 0.6, x, z, lane: 'tell' });
    },
    /** ...and wow, down again, with something in it. */
    wahwow(a, { x, z }) {
      run(a, 'air', 4, { gap: 0.07, vol: 0.6, swell: -0.09, rate: 1.3, up: -0.25, x, z, rank: 3 });
      a.one('clunk', { vol: 0.6, rate: 0.8, x, z, rank: 2 });
      a.one('spit', { vol: 0.5, rate: 0.5, x, z, rank: 2 });
    },
    wahchoke(a, { x, z }) {
      a.one('thup', { vol: 0.8, rate: 0.6, x, z, rank: 3 });
      for (let i = 0; i < 4; i++)
        a.one('spit', { at: a.now + 0.14 + i * 0.17, vol: 0.45, rate: (i % 2 ? 0.7 : 0.9) * a.vary(), x, z, rank: 2 });
      a.score.stir(0.3);
    },
    fuzzcroak(a, { x, z }) {
      a.one('spit', { vol: 0.8, rate: 0.36, x, z, lane: 'tell', rank: 2 });
      a.one('creak', { vol: 0.6, rate: 0.45, x, z });
    },
    fuzzstamp(a, { x, z }) {
      a.one('clunk', { vol: 0.6, rate: 1.5, x, z, rank: 2 });
      a.one('thump', { vol: 0.7, rate: 0.6, x, z, rank: 2 });
      // A power chord with holes in it.
      for (let i = 0; i < 4; i++) buzz(a, 0.4 - i * 0.07, 0.36 + (i % 2) * 0.05, x, z);
      power(a, D + 5, 0.22, x, z);
    },
    fuzzbuzz: (a, { x, z }) => a.apart('fuzzbuzz', 0.15) && buzz(a, 0.34, 0.8, x, z),
    fuzzhop: (a, { x, z }) => a.one('spang', { vol: 0.34, rate: 0.55, x, z, rank: 2 }),
    ampstrum(a, { x, z }) {
      power(a, a.odd ? D + 5 : D, 0.5, x, z);
      a.odd = !a.odd;
      buzz(a, 0.4, 0.36, x, z);
    },
    amphowl(a, { x, z }) {
      a.note('wire', 86, { vol: 0.5, x, z, rank: 3 });
      a.note('wire', 98, { at: a.now + 0.03, vol: 0.3, x, z, rank: 3 });
      a.one('shear', { vol: 0.6, rate: 1.8, x, z, rank: 3 });
    },
    ampreach: (a, { x, z }) => a.one('zip', { vol: 0.5, rate: 0.6, hold: 0.8, x, z, lane: 'tell', rank: 2 }),
    ampwired(a, { x, z }) {
      a.one('clunk', { vol: 0.7, rate: 1.6, x, z, rank: 3 });
      buzz(a, 0.5, 0.4, x, z, 'tell');
    },
    ampjolt(a, { x, z, toX, toZ }) {
      a.one('spit', { vol: 0.8, rate: 1.7, x, z, rank: 3 });
      a.one('crack', { at: a.now + 0.14, vol: 0.8, rate: 0.7, x: toX, z: toZ, rank: 3 });
      power(a, D + 12, 0.5, toX, toZ, 0.03);
      a.score.stir(0.6);
    },
    ampopen(a, { x, z }) {
      a.one('clunk', { vol: 0.8, rate: 0.7, x, z, rank: 3 });
      run(a, 'spang', 6, { after: 0.05, gap: 0.1, vol: 0.4, fade: 0.8, rate: 0.9, up: -0.05, x, z, rank: 2 });
      run(a, 'glass', 3, { after: 0.08, gap: 0.09, vol: 0.3, rate: 1.3, up: 0.15, x, z });
    },
    ampdive(a, { x, z }) {
      a.one('spang', { vol: 0.5, rate: 1.4, x, z, lane: 'tell', rank: 3 });
      a.one('air', { vol: 0.5, rate: 0.7, x, z, lane: 'tell', rank: 2 });
    },
    ampvalves(a, { x, z }) {
      run(a, 'whip', 3, { gap: 0.1, vol: 0.45, up: 0.2, x, z, rank: 2 });
      a.one('glass', { vol: 0.5, rate: 1.3, x, z });
    },
    /** Its sound goes out from under it. */
    ampflee(a, { x, z }) {
      run(a, 'zip', 5, { gap: 0.11, vol: 0.4, swell: -0.06, rate: 0.5, up: -0.07, hold: 0.12, x, z, rank: 1 });
      a.one('air', { vol: 0.5, rate: 0.6, x, z });
    },
    ampbow: a => a.mixer.dip(0.5, 1),
    /** D minor, one string after another, and then D with nothing minor about it at all: every octave there is. */
    ampnote(a, { x, z, n, last }) {
      if (!last) return void power(a, [26, 31, 29, 36][(n - 1) % 4], 0.5, x, z, 0.02);
      [26, 33, 38, 45, 50, 57, 62, 69, 74].forEach((midi, i) =>
        a.note('wire', midi, { at: a.now + i * 0.035, vol: 0.62 - i * 0.03, x: x + i - 4, z, rank: 3 }),
      );
      a.one('thump', { vol: 0.9, rate: 0.45, x, z, rank: 3 });
      a.one('crack', { vol: 0.4, rate: 0.5, x, z, rank: 2 });
    },
  },
  lasting: {
    /** It sings as it heats, like a glass with a wet finger on it: a note higher each time you look round. */
    valve(a, f, was) {
      const { mode, heat, x, z } = f;
      if (mode === 'aim' && was !== 'aim') {
        a.mixer.clear(2400, 0.4);
        for (let i = 0; i < 5; i++)
          a.one('glass', {
            at: a.now + i * (0.12 - i * 0.012),
            vol: 0.24 + i * 0.05,
            rate: 1.4 + i * 0.22,
            hold: 0.09,
            x,
            z,
            lane: 'tell',
          });
      } else if (mode === 'walk' && heat > 0.55 && a.apart(habit(f.id, 1), 0.95 - 0.55 * heat))
        a.one('glass', { vol: 0.05 + 0.1 * (heat - 0.5), rate: 1.6 + heat, hold: 0.06, x, z, rank: 0 });
    },
    dice(a, { mode, x, z }, was) {
      if (mode === was || mode !== 'aim') return;
      a.mixer.clear(1300, 0.4);
      for (let i = 0; i < 6; i++)
        a.one('pin', { at: a.now + i * 0.09, vol: 0.2 + (i % 2) * 0.1, rate: 0.6 + (i % 3) * 0.1, x, z, lane: 'tell' });
    },
    jack(a, f, was) {
      const { mode, wind, x, z } = f;
      if (mode === 'aim' && was !== 'aim') a.one('spang', { vol: 0.3, rate: 1.3, hold: 0.3, x, z, lane: 'tell' });
      if (mode !== 'live' || !a.apart(habit(f.id, 1), 0.34 - 0.2 * wind)) return;
      buzz(a, 0.12 + 0.3 * wind, 0.4 + 0.9 * wind, x, z, wind > 0.2 ? 'tell' : undefined);
    },
    wah(a, { mode, x, z, id }, was) {
      if (mode === 'pant' && a.apart(habit(id, 1), 0.26)) a.one('air', { vol: 0.2, rate: 1.4, x, z, rank: 1 });
      if (mode === 'vault' && was !== mode) a.one('spang', { vol: 0.5, rate: 0.5, x, z, rank: 2 });
    },
    /** One foot up, and a hum that climbs. */
    fuzz(a, { mode, wind, x, z, id }, was) {
      if (mode === 'aim' && was !== 'aim') {
        a.mixer.clear(700, 0.6);
        a.one('creak', { vol: 0.5, rate: 0.5, x, z, lane: 'tell' });
      }
      if (mode === 'aim' && a.apart(habit(id, 1), 0.13)) buzz(a, 0.16 + 0.26 * wind, 0.34 + 0.3 * wind, x, z, 'tell');
      else if (mode === 'smug' && was !== mode) a.one('spit', { at: a.now + 0.3, vol: 0.34, rate: 0.55, x, z });
      else if (mode === 'sit' && a.apart(habit(id, 2), 3.1))
        a.one('creak', { vol: 0.12, rate: 0.5 * a.vary(), x, z, rank: 0 });
    },
    amp(a, f, was) {
      const { mode, wind, din, x, z } = f;
      if (mode !== was && (mode === 'aim' || mode === 'crash')) {
        a.mixer.clear(700, 0.7);
        a.one('creak', { vol: 0.5, rate: 0.5, x, z, lane: 'tell' });
      }
      if (wind > 0.05 && a.apart('ampwind', 0.14)) buzz(a, 0.16 + 0.3 * wind, 0.3 + 0.35 * wind, x, z, 'tell');
      // The howl finds its note and climbs on it: a fourth, an octave, and then the wrong one.
      if (din > 0.4 && mode !== 'bow' && a.apart('ampdin', 0.42 - 0.26 * din))
        a.note('wire', din > 0.85 ? 80 : din > 0.65 ? 74 : 67, {
          vol: 0.08 + 0.3 * (din - 0.3),
          hold: 0.3,
          x,
          z,
          lane: 'tell',
        });
      if (mode === 'wired' && a.apart('ampwire', 0.3)) buzz(a, 0.24, 0.42, x, z, 'tell');
      if (mode === 'flee' && a.apart('ampflee', 0.33)) a.one('clunk', { vol: 0.2, rate: 1.4 * a.vary(), x, z });
    },
  },
  stings: {
    dice: { from: 50, steps: [0, 3], gap: 0.17 }, // one each
    wah: { from: 50, steps: [0, 4, 0], gap: 0.16 },
    amp: { from: 38, steps: [0, 3, 5], gap: 0 }, // to see whether it is on
  },
  /** A slow blues at two in the morning: the bass comes round to a flat fifth before every return, and the tune bends the flat fifth on the way by. */
  score: {
    roots: [26, 26, 31, 31, 29, 29, 36, 32],
    run: [38, 38, 41, 43, 44, 43, 41, 36],
    tune: [
      62, 0, 65, 67, 68, 67, 65, 0, 62, 0, 60, 62, 0, 0, 0, 60, 62, 0, 65, 67, 72, 0, 68, 67, 65, 0, 62, 60, 62, 0, 0,
      0,
    ],
    tempo: [66, 80, 98, 112],
    roll: { with: ['shear', 'pin'], rate: 1.5, vol: 0.1, gap: 0.12, quicken: 0.05, hold: 0.07 }, // brushes on a ride
    carry: { note: 1, bows: 1, last: 1.2 },
  },
};
