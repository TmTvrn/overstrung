/** What is heard at a cabin: wood, wool, ice and clockwork. On this night the soft notes are bowed (see `arco` in synthesis/plucked.js), so whoever
    has anything to say in tune says it on a fiddle. The shape of this is in ./index.js. */
import { above } from '../scale.js';
import { habit, run } from '../figures.js';

/** A phrase on the fiddle. */
const say = (a, notes, { at = 0, gap = 0.12, vol = 0.34, hold = 0.25, ...o }) =>
  notes.forEach(
    (m, i) =>
      m &&
      a.note('felt', m, { at: a.now + at + i * gap, vol, hold: i < notes.length - 1 ? hold : 0.7, lp: 5200, ...o }),
  );
/** The two notes. `k`: how sure of itself it is, 1 for quite. */
function cuckoo(a, x, z, vol, k = 1, at = 0, lane = 'tell') {
  a.one('pipe', { at: a.now + at, vol, rate: k, x, z, lane, rank: 3 });
  a.one('pipe', { at: a.now + at + 0.36 / k, vol, rate: k * 2 ** (-4 / 12), x, z, lane, rank: 3 });
}
const strike = (a, x, z, vol, rate = 1, at = 0) => {
  a.one('gong', { at: a.now + at, vol, rate, x, z, rank: 3 });
  a.one('clunk', { at: a.now + at, vol: vol * 0.4, rate: 1.4, x, z, rank: 2 });
};
const tinkle = (a, x, z, n, vol, rate = 1.5) => {
  for (let i = 0; i < n; i++)
    a.one('glass', {
      at: a.now + i * 0.03 + a.dice() * 0.03,
      vol: vol * (1 - (0.6 * i) / n),
      rate: a.vary(0.25) * rate,
      hold: 0.16,
      x,
      z,
      rank: 1,
    });
};
const creaking = (a, x, z, vol, rate, lane) => a.one('creak', { vol, rate, x, z, lane, rank: 2 });

export const fiddle = {
  lands: {
    nutcracker(a, x, z) {
      a.one('knock', { vol: 0.5, rate: 0.9, x, z });
      a.one('biteWood', { at: a.now + 0.1, vol: 0.4, rate: 1.1, x, z }); // his jaw, shutting a moment after the rest of him
    },
    mitten(a, x, z) {
      a.one('thup', { vol: 0.5, rate: 0.8, x, z });
    },
    icicle(a, x, z) {
      a.one('glass', { vol: 0.4, rate: 1.1, x, z });
      a.one('crunch', { vol: 0.3, rate: 1.4, x, z });
    },
    snowman(a, x, z) {
      a.one('crunch', { vol: 0.7, rate: 0.7, x, z });
      a.one('thump', { vol: 0.45, rate: 0.8, x, z });
    },
    globe(a, x, z) {
      a.one('thump', { vol: 0.9, rate: 0.55, x, z, rank: 3 });
      a.one('glass', { at: a.now + 0.04, vol: 0.5, rate: 0.45, x, z, rank: 3 });
      tinkle(a, x, z, 5, 0.18, 2);
    },
    skates(a, x, z) {
      a.one('shear', { vol: 0.4, rate: 1.5, hold: 0.3, x, z, rank: 3 });
      a.one('shear', { at: a.now + 0.12, vol: 0.34, rate: 1.7, hold: 0.3, x, z, rank: 3 });
    },
    cuckoo(a, x, z) {
      a.one('thump', { vol: 1, rate: 0.5, x, z, rank: 3 });
      strike(a, x, z, 0.4, 0.8, 0.05);
      run(a, 'lead', 5, { after: 0.12, gap: 0.09, vol: 0.4, swell: -0.06, rate: 0.6, x, z }); // chains
    },
  },
  falls: {
    nutcracker(a, x, z) {
      a.one('crack', { vol: 0.6, rate: 1.1, x, z, rank: 3 });
      run(a, 'biteWood', 7, {
        after: 0.08,
        gap: 0.09,
        quicken: -0.12,
        vol: 0.4,
        swell: -0.045,
        rate: 1.1,
        climb: 0.04,
        x,
        z,
        rank: 1,
      });
    },
    mitten(a, x, z) {
      a.one('air', { vol: 0.4, rate: 1.1, x, z, rank: 2 });
      a.one('zip', { vol: 0.34, rate: 1.7, hold: 0.45, x, z, rank: 2 }); // all of it, in one go
    },
    icicle(a, x, z) {
      a.one('crack', { vol: 0.45, rate: 1.8, x, z, rank: 2 });
      tinkle(a, x, z, 8, 0.4);
    },
    snowman(a, x, z) {
      a.one('crunch', { vol: 0.9, rate: 0.6, x, z, rank: 3 });
      a.one('thump', { at: a.now + 0.08, vol: 0.6, rate: 0.7, x, z, rank: 2 });
      a.one('pin', { at: a.now + 0.5, vol: 0.3, rate: 0.7, x, z }); // the hat, last
    },
    globe(a, x, z) {
      a.one('crack', { vol: 0.8, rate: 0.8, x, z, rank: 3 });
      tinkle(a, x, z, 14, 0.5, 0.9);
      [74, 72, 69, 67, 65, 62].forEach((m, i) =>
        a.one('pin', { at: a.now + 0.5 + i * (0.16 + i * 0.03), vol: 0.34, rate: 2 ** ((m - 74) / 12), x, z, rank: 2 }),
      );
    },
    skates(a, x, z) {
      a.one('shear', { vol: 0.6, rate: 0.8, hold: 0.6, x, z, rank: 3 });
      a.one('thump', { at: a.now + 0.1, vol: 0.7, rate: 0.9, x, z, rank: 3 });
      a.one('thump', { at: a.now + 0.34, vol: 0.5, rate: 1, x: x + 1, z, rank: 2 });
      say(a, [81, 77, 74, 69], { at: 0.4, gap: 0.09, x, z });
    },
    /** Every wheel in it. */
    cuckoo(a, x, z) {
      a.one('crack', { vol: 0.9, rate: 0.6, x, z, rank: 3 });
      run(a, 'spang', 6, { gap: 0.09, vol: 0.5, swell: -0.06, rate: 0.7, climb: 0.08, x, z, rank: 2 });
      run(a, 'lead', 12, { after: 0.2, gap: 0.08, vol: 0.4, swell: -0.028, rate: 1.1, x, z, rank: 1 });
    },
    bird: (a, x, z) => a.one('thup', { vol: 0.3, rate: 1.6, x, z }),
  },
  struck: {
    nutcracker: (a, o) => a.one('knock', { ...o, rate: 1 }),
    mitten: (a, o) => a.one('thup', { ...o, rate: 1 }),
    icicle: (a, o) => a.one('glass', { ...o, rate: 1.4 }),
    snowman: (a, o) => a.one('crunch', { ...o, rate: 1 }),
    globe: (a, o) => a.one('glass', { ...o, rate: 0.5 }),
    skates: (a, o) => a.one('slap', { ...o, rate: 0.9 }),
    cuckoo: (a, o) => a.one('knock', { ...o, rate: 0.6 }),
    bird: (a, o) => a.one('biteWood', { ...o, rate: 1.7 }),
  },
  events: {
    nutstep: (a, { x, z, n }) => a.one('step', { vol: 0.24, rate: n % 2 ? 0.95 : 1.1, x, z, rank: 1 }),
    nutbite(a, { x, z }) {
      a.one('biteWood', { vol: 0.7, rate: 0.8, x, z, lane: 'tell', rank: 3 });
      a.one('strain', { at: a.now + 0.06, vol: 0.34, rate: 1.2, x, z, rank: 2 });
    },
    nutcrack(a, { x, z, salute }) {
      a.one('crack', { vol: 0.6, rate: 1.5, x, z, rank: 3 });
      a.one('biteWood', { vol: 0.6, rate: 1.3, x, z, rank: 2 });
      if (salute) a.one('knock', { at: a.now + 0.22, vol: 0.5, rate: 1.4, x, z, rank: 2 });
      a.score.stir(0.1);
    },
    /** Every tooth in his head, up and down. */
    nutrattle(a, { x, z }) {
      a.one('spang', { vol: 0.5, rate: 1, x, z, rank: 3 });
      run(a, 'biteWood', 12, {
        after: 0.05,
        gap: 0.07,
        quicken: -0.05,
        vol: 0.36,
        swell: -0.022,
        rate: 1.5,
        x,
        z,
        rank: 1,
      });
      a.score.stir(0.25);
    },
    nutsplit(a, { x, z }) {
      a.one('crack', { vol: 0.4, rate: 1.9, x, z, rank: 2 });
      a.one('lead', { vol: 0.3, rate: 1.3, x, z, rank: 1 });
    },
    mittencatch(a, { x, z }) {
      a.one('thup', { vol: 0.8, rate: 1.1, x, z, rank: 3 });
    },
    mittentoss(a, { x, z }) {
      a.one('air', { vol: 0.45, rate: 1.6, x, z, lane: 'tell', rank: 3 });
    },
    mittenclap(a, { x, z }) {
      a.one('thump', { vol: 0.9, rate: 1.1, x, z, rank: 3 });
      a.one('slap', { vol: 0.7, rate: 0.6, x, z, rank: 3 });
      a.one('air', { vol: 0.5, rate: 1.2, x, z, rank: 2 });
    },
    mittenwire(a, { x, z }) {
      a.one('zip', { vol: 0.4, rate: 1.5, hold: 0.2, x, z, rank: 2 });
      say(a, [81, 80, 79, 76], { gap: 0.05, hold: 0.06, vol: 0.24, x, z });
      a.score.stir(0.2);
    },
    mittenlone: (a, { x, z }) => say(a, [69, 0, 65, 64, 62], { gap: 0.16, vol: 0.24, x, z }),
    mittenpair(a, { x, z }) {
      a.one('thup', { vol: 0.5, rate: 1.2, x, z, rank: 2 });
      say(a, [69, 74], { gap: 0.11, vol: 0.24, x, z });
    },
    icicleup(a, { x, z }) {
      a.one('air', { vol: 0.35, rate: 1.7, x, z, lane: 'tell', rank: 2 });
      run(a, 'glass', 3, { gap: 0.09, vol: 0.2, rate: 1.4, climb: 0.2, hold: 0.12, x, z, lane: 'tell' });
    },
    icicledrop(a, { x, z }) {
      a.one('crack', { vol: 0.5, rate: 1.4, x, z, rank: 3 });
      a.one('thump', { vol: 0.5, rate: 1.2, x, z, rank: 2 });
      tinkle(a, x, z, 3, 0.2);
    },
    iciclesnap(a, { x, z }) {
      a.one('crack', { vol: 0.7, rate: 1.6, x, z, rank: 3 });
      tinkle(a, x, z, 9, 0.4, 1.3);
      a.score.stir(0.2);
    },
    /** It creeps up you from the feet. */
    icicleice(a, { x, z }) {
      run(a, 'creak', 4, { gap: 0.05, vol: 0.34, rate: 1.9, climb: 0.12, x, z, rank: 2 });
      a.one('glass', { at: a.now + 0.2, vol: 0.5, rate: 0.8, x, z, rank: 3 });
    },
    icicleburst(a, { x, z }) {
      a.one('crack', { vol: 0.8, rate: 1.2, x, z, rank: 3 });
      tinkle(a, x, z, 11, 0.45, 1.1);
      a.score.stir(0.2);
    },
    icicleslip(a, { x, z }) {
      if (a.apart('slip', 0.3)) a.one('zip', { vol: 0.24, rate: 2, hold: 0.2, x, z, rank: 1 });
    },
    snowmanthrow(a, { x, z }) {
      a.one('crunch', { vol: 0.4, rate: 1.5, x, z, rank: 2 });
      a.one('air', { vol: 0.35, rate: 1.5, x, z, lane: 'tell', rank: 2 });
    },
    snowmanhead(a, { x, z }) {
      a.one('thup', { vol: 0.9, rate: 0.7, x, z, rank: 3 });
      a.one('spang', { at: a.now + 0.03, vol: 0.4, rate: 1.7, x, z, rank: 2 });
      say(a, [74, 77, 81, 77, 74, 70], { gap: 0.055, hold: 0.07, vol: 0.2, x, z });
      a.score.stir(0.25);
    },
    snowmansplat(a, { x, z, big }) {
      a.one('crunch', { vol: big ? 0.9 : 0.5, rate: big ? 0.7 : 1.2, x, z, rank: big ? 3 : 1 });
      if (big) a.one('thump', { vol: 0.6, rate: 0.9, x, z, rank: 3 });
    },
    snowmanwhole(a, { x, z }) {
      a.one('crunch', { vol: 0.5, rate: 1.1, x, z, rank: 2 });
      a.one('pin', { at: a.now + 0.08, vol: 0.34, rate: 0.9, x, z }); // and the hat on top
    },
    globesnow(a, { x, z }) {
      a.one('air', { vol: 0.8, rate: 0.6, x, z, lane: 'tell', rank: 3 });
      a.one('thump', { vol: 0.8, rate: 0.7, x, z, rank: 3 });
      tinkle(a, x, z, 9, 0.24, 2);
    },
    globelift(a, { x, z }) {
      a.one('spit', { vol: 0.5, rate: 0.5, x, z, lane: 'tell', rank: 3 }); // a cork
      a.one('air', { at: a.now + 0.05, vol: 0.5, rate: 0.8, x, z, lane: 'tell', rank: 2 });
      a.mixer.clear(900, 0.5);
    },
    globedown(a, { x, z }) {
      a.one('thump', { vol: 1, rate: 0.6, x, z, rank: 3 });
      a.one('glass', { vol: 0.7, rate: 0.4, x, z, rank: 3 });
    },
    globejar(a, { x, z }) {
      a.one('glass', { vol: 0.5, rate: 0.6, x, z, rank: 3 });
      a.mixer.clear(500, 1.2); // as things sound from in there
    },
    globetip(a, { x, z }) {
      a.one('glass', { vol: 0.8, rate: 0.5, x, z, rank: 3 });
      run(a, 'glass', 5, {
        after: 0.24,
        gap: 0.2,
        quicken: 0.16,
        vol: 0.36,
        swell: -0.06,
        rate: 0.62,
        hold: 0.2,
        x,
        z,
      });
      a.score.stir(0.3);
    },
    globeshut(a, { x, z }) {
      a.one('clunk', { vol: 0.6, rate: 1.1, x, z, rank: 3 });
      a.one('glass', { vol: 0.4, rate: 0.7, x, z, rank: 2 });
    },
    globecrack(a, { x, z }) {
      a.one('crack', { vol: 0.8, rate: 1.4, x, z, rank: 3 });
      tinkle(a, x, z, 7, 0.4);
    },
    globeknock: (a, { x, z }) => a.apart('globe', 0.08) && a.one('glass', { vol: 0.5, rate: 0.6, x, z, rank: 2 }),
    globeguest(a, { x, z }) {
      a.one('spit', { vol: 0.5, rate: 0.7, x, z, rank: 2 });
      say(a, [74, 69, 74], { gap: 0.08, hold: 0.09, vol: 0.2, x, z });
    },
    /** Two bars of what they mean to do. */
    skatesplan(a, { x, z }) {
      say(a, [69, 74, 73, 74], { gap: 0.13, hold: 0.12, vol: 0.26, x, z, lane: 'tell' });
      a.mixer.clear(1100, 0.4);
    },
    skatesgo(a, { x, z }) {
      a.one('shear', { vol: 0.5, rate: 1.2, hold: 0.5, x, z, lane: 'tell', rank: 3 });
    },
    skatesring(a, { x, z }) {
      a.one('crack', { vol: 0.6, rate: 0.9, x, z, rank: 3 });
      a.one('glass', { vol: 0.5, rate: 0.7, x, z, rank: 2 });
      a.one('gong', { vol: 0.14, rate: 2.4, hold: 0.8, x, z, rank: 2 });
    },
    skatesblunt(a, { x, z, n }) {
      a.one('shear', { vol: 0.5, rate: 1.9 - 0.3 * n, hold: 0.24, x, z, rank: 3 });
      a.one('spang', { vol: 0.4, rate: 1.3 - 0.2 * n, x, z, rank: 2 });
    },
    skatessnag: (a, { x, z }) => a.one('strain', { vol: 0.5, rate: 1.4, x, z, rank: 3 }),
    /** Down, and round, and round. */
    skatesover(a, { x, z }) {
      a.one('thump', { vol: 0.9, rate: 0.9, x, z, rank: 3 });
      a.one('slap', { vol: 0.6, rate: 0.8, x, z, rank: 2 });
      a.one('zip', { at: a.now + 0.1, vol: 0.4, rate: 0.9, hold: 0.7, x, z, rank: 2 });
      say(a, [77, 76, 74, 73, 72, 71, 70, 69], { at: 0.06, gap: 0.05, hold: 0.06, vol: 0.26, x, z });
      a.score.stir(0.3);
    },
    skatessaw(a, { x, z }) {
      if (a.apart('saw', 0.14)) a.one('scrape', { vol: 0.24, rate: 1.7, hold: 0.12, x, z, rank: 1 });
    },
    skatesting: (a, { x, z }) =>
      a.apart('sting', 0.1) && a.one('shear', { vol: 0.3, rate: 2, hold: 0.12, x, z, rank: 1 }),
    skatesundone(a, { x, z }) {
      a.one('zip', { vol: 0.6, rate: 1.3, hold: 0.5, x, z, rank: 3 });
      say(a, [62, 69, 74, 77, 81], { at: 0.2, gap: 0.07, vol: 0.3, x, z });
      a.score.stir(0.4);
    },
    cuckoothrow(a, { x, z, small }) {
      a.one('whip', { vol: 0.6, rate: small ? 1.2 : 0.8, x, z, lane: 'tell', rank: 3 });
      run(a, 'air', 5, { gap: 0.11, vol: 0.3, swell: -0.03, rate: small ? 1.6 : 1.2, x, z, lane: 'tell' });
    },
    cuckoohand(a, { x, z }) {
      a.one('clunk', { vol: 0.45, rate: 1.6, x, z, rank: 2 });
      a.one('lead', { vol: 0.3, rate: 1.2, x, z });
    },
    /** In at the wrong hour. */
    cuckoostop(a, { x, z }) {
      a.one('spang', { vol: 0.8, rate: 0.6, x, z, rank: 3 });
      strike(a, x, z, 0.6, 1.3);
      run(a, 'spang', 5, { after: 0.06, gap: 0.08, vol: 0.4, swell: -0.06, rate: 1.1, climb: -0.1, x, z, rank: 2 });
      a.score.stir(0.4);
    },
    cuckoostrike(a, { x, z, n, twelve }) {
      strike(a, x, z, twelve ? 0.42 + 0.03 * n : 0.5, twelve ? 0.8 + 0.018 * n : 1);
    },
    cuckoochain: (a, { x, z }) =>
      run(a, 'lead', 7, { gap: 0.06, quicken: 0.05, vol: 0.4, rate: 0.6, climb: 0.05, x, z, lane: 'tell' }),
    cuckoosnag(a, { x, z }) {
      a.one('strain', { vol: 0.7, rate: 0.8, x, z, rank: 3 });
      a.one('thump', { vol: 0.8, rate: 0.7, x, z, rank: 3 });
      run(a, 'lead', 5, { gap: 0.05, vol: 0.4, swell: -0.05, rate: 0.8, x, z });
      a.score.stir(0.35);
    },
    cuckooopen(a, { x, z }) {
      run(a, 'biteWood', 2, { gap: 0.05, vol: 0.7, rate: 0.8, x, z, rank: 3 });
      run(a, 'spang', 4, { after: 0.06, gap: 0.09, vol: 0.4, swell: -0.07, rate: 1, climb: 0.1, x, z, rank: 2 });
      cuckoo(a, x, z, 0.28, 0.72, 0.4, 'foley'); // not at its best
    },
    cuckooshut(a, { x, z }) {
      run(a, 'biteWood', 2, { gap: 0.06, vol: 0.6, rate: 0.9, x, z, rank: 3 });
    },
    cuckooknock: (a, { x, z }) => a.apart('house', 0.07) && a.one('knock', { vol: 0.45, rate: 0.65, x, z, rank: 2 }),
    cuckoobird(a, { x, z }) {
      run(a, 'biteWood', 2, { gap: 0.04, vol: 0.8, rate: 0.8, x, z, rank: 3 });
      cuckoo(a, x, z, 0.55, 1, 0.16);
      cuckoo(a, x, z, 0.5, 1.06, 0.95);
    },
    cuckooperch: (a, { x, z }) => a.one('thup', { vol: 0.3, rate: 1.8, x, z, rank: 1 }),
    cuckoocall(a, { x, z, cold }) {
      cuckoo(a, x, z, 0.5, cold ? 0.94 : 1.06);
      if (cold) tinkle(a, x, z, 5, 0.2, 2);
    },
    cuckoostoop: (a, { x, z }) =>
      run(a, 'pipe', 3, { gap: 0.13, vol: 0.36, rate: 1.2, climb: 0.1, hold: 0.08, x, z, lane: 'tell' }),
    cuckooswoop: (a, { x, z }) => a.one('air', { vol: 0.6, rate: 1.1, x, z, lane: 'tell', rank: 3 }),
    cuckoofall(a, { x, z }) {
      a.one('knock', { vol: 0.6, rate: 1.5, x, z, rank: 3 });
      cuckoo(a, x, z, 0.36, 0.7, 0.05, 'foley');
      run(a, 'pin', 6, { after: 0.2, gap: 0.12, vol: 0.2, rate: 1.4, climb: 0.05, x, z });
      a.score.stir(0.3);
    },
    cuckoocaught(a, { x, z }) {
      cuckoo(a, x, z, 0.5, 1.4);
      a.one('whip', { vol: 0.5, rate: 1.3, x, z, rank: 3 });
      a.score.stir(0.4);
    },
    /** A wheeze, a wheel let go, and then nothing at all but what is coming. */
    cuckoomidnight(a, { x, z }) {
      a.mixer.dip(0.8, 1.2);
      creaking(a, x, z, 0.7, 0.5, 'tell');
      run(a, 'tick', 9, { after: 0.2, gap: 0.12, vol: 0.3, rate: 0.7, climb: 0.03, x, z, lane: 'tell' });
    },
    cuckoospent(a, { x, z }) {
      strike(a, x, z, 0.7, 0.62);
      run(a, 'spang', 9, { gap: 0.07, vol: 0.6, swell: -0.05, rate: 0.7, climb: 0.1, x, z, rank: 3 });
      a.one('crack', { vol: 0.7, rate: 0.7, x, z, rank: 3 });
      a.score.stir(0.6);
    },
    cuckoofarewell: a => a.mixer.dip(0.7, 1.4),
    /** One for each night there has been: up the strings from the lowest, and the last on all of them. */
    cuckooknell(a, { x, z, n, last }) {
      strike(a, x, z, last ? 0.6 : 0.4, last ? 0.75 : 0.9 + 0.06 * n);
      a.note('felt', [38, 45, 50, 57, 62, 66][Math.min(5, n - 1)], {
        vol: 0.4,
        hold: 1.2,
        lp: 4600,
        lane: 'last',
        x,
        z,
        rank: 3,
      });
      if (!last) return;
      // D, with nothing minor about it: every open string, and the tune on the top of them.
      [26, 38, 45, 50, 57, 62, 66, 69, 74].forEach((midi, i) => {
        a.note('wire', midi, { at: a.now + i * 0.03, vol: 0.5 - i * 0.03, x: x + i - 4, z, rank: 3 });
        if (i > 1)
          a.note('felt', midi, { at: a.now + i * 0.03, vol: 0.36, hold: 2.4, lp: 5200, x: x + i - 4, z, rank: 3 });
      });
      a.one('thump', { vol: 0.9, rate: 0.45, x, z, rank: 3 });
    },
    cuckoosong(a, { x, z }) {
      cuckoo(a, x, z, 0.4, 1, 0, 'last');
      cuckoo(a, x, z, 0.3, 1, 1.05, 'last');
    },
  },
  lasting: {
    nutcracker(a, { mode, x, z, id }, was) {
      if (mode === 'aim' && was !== 'aim') {
        a.mixer.clear(1300, 0.4);
        // His lever, a tooth at a time.
        run(a, 'biteWood', 4, { gap: 0.1, vol: 0.22, swell: 0.05, rate: 0.9, climb: 0.1, x, z, lane: 'tell' });
      } else if (mode === 'chew' && a.apart(habit(id, 1), 0.17))
        a.one('biteWood', { vol: 0.36, rate: 1.1 * a.vary(0.1), x, z, lane: 'tell', rank: 2 });
      else if (mode === 'reel' && a.apart(habit(id, 2), 0.24))
        a.one('tick', { vol: 0.2, rate: 1.2 * a.vary(), x, z, rank: 0 });
    },
    mitten(a, { mode, x, z }, was) {
      if (mode === was) return;
      if (mode === 'aim') {
        a.mixer.clear(1000, 0.4);
        a.one('scrape', { vol: 0.2, rate: 0.8, hold: 0.3, x, z, lane: 'tell' });
        say(a, [62, 63, 64, 65], { gap: 0.09, hold: 0.08, vol: 0.2, x, z, lane: 'tell' });
      } else if (mode === 'clap') a.one('air', { vol: 0.5, rate: 1.3, x, z, lane: 'tell', rank: 3 });
    },
    icicle(a, { mode, x, z, id }, was) {
      if (mode === 'drop' && was !== mode) a.one('air', { vol: 0.4, rate: 2, x, z, lane: 'tell', rank: 3 });
      else if (mode === 'aim' && was !== mode) creaking(a, x, z, 0.4, 1.8, 'tell');
      else if (mode === 'hang' && a.apart(habit(id, 1), 0.2))
        a.one('glass', { vol: 0.16, rate: 1.9, hold: 0.06, x, z, lane: 'tell' });
      else if (mode === 'stand' && a.apart(habit(id, 2), 1.7))
        a.one('pin', { vol: 0.07, rate: 1.7 * a.vary(), x, z, rank: 0 }); // drip
    },
    snowman(a, { mode, x, z, id }, was) {
      if (mode === 'walk' && a.apart(habit(id, 1), 0.62))
        a.one('crunch', { vol: 0.13, rate: 0.9 * a.vary(0.12), x, z, rank: 0 });
      if (mode === was) return;
      if (mode === 'aim') {
        a.mixer.clear(1500, 0.4);
        run(a, 'crunch', 3, { gap: 0.13, vol: 0.26, swell: 0.07, rate: 1.1, climb: 0.15, x, z, lane: 'tell' }); // patting it round
      } else if (mode === 'grope') say(a, [70, 0, 69, 0, 67], { gap: 0.13, vol: 0.18, at: 0.4, x, z });
    },
    /** It has a tune in the bottom of it, which runs whenever it is shaken. */
    globe(a, { mode, lid, x, z }, was) {
      if (mode === 'shake' && was !== mode) a.mixer.clear(1200, 0.6);
      if (mode === 'shake' && a.apart('globetune', 0.13)) {
        a.odd = (a.odd | 0) + 1;
        a.one('pin', { vol: 0.34, rate: 2 ** ((above(74, a.odd % 5) - 74) / 12), x, z, lane: 'tell', rank: 2 });
      }
      if (mode === 'lift' && a.apart('globelift', 0.3))
        a.one('glass', { vol: 0.2, rate: 0.7, hold: 0.2, x, z, lane: 'tell' });
      if (lid !== 'on' && a.apart('globeshiver', 0.11))
        a.one('biteWood', { vol: 0.12, rate: 1.9 * a.vary(0.1), x, z, rank: 0 });
    },
    skates(a, { mode, x, z, figS }) {
      if (mode === 'glide' && a.apart('glide', 0.52))
        a.one('shear', { vol: 0.12, rate: 1.5 * a.vary(0.1), hold: 0.3, x, z, rank: 1 });
      if (mode === 'cut' && a.apart('skatescut', 0.16))
        a.one('scrape', { vol: 0.34, rate: 1 + 0.3 * figS, hold: 0.2, x, z, lane: 'tell', rank: 2 });
      if (mode === 'spill' && a.apart('spill', 0.3)) a.one('tick', { vol: 0.24, rate: 0.7 * a.vary(), x, z, rank: 0 });
    },
    /** It ticks. It would be worse if it didn't. */
    cuckoo(a, f, was) {
      const { mode, wind, x, z } = f;
      if (mode !== 'farewell' && mode !== 'spent' && mode !== 'midnight' && a.apart('cuckootick', 0.5)) {
        a.tock = !a.tock;
        a.one(a.tock ? 'tick' : 'tock', { vol: 0.2, rate: 0.8, x, z, rank: 1 });
      }
      if (f.back > 0 && a.apart('cuckooback', 0.13))
        a.one('biteWood', { vol: 0.3, rate: 1.2 * a.vary(0.1), x, z, lane: 'tell' });
      if (mode === 'swing' && a.apart('cuckooswing', 0.3))
        a.one('air', { vol: 0.35, rate: 0.6 * a.vary(), x, z, lane: 'tell', rank: 2 });
      if (mode === 'spent' && a.apart('cuckoospent', 0.42))
        a.one('spang', { vol: 0.2, rate: 0.9 * a.vary(0.2), x, z, rank: 1 });
      if (mode === was) return;
      if (mode === 'aim') {
        a.mixer.clear(1000, 0.6);
        run(a, 'tick', 7, {
          gap: 0.13,
          quicken: 0.05,
          vol: 0.24,
          swell: 0.03,
          rate: 1.1,
          climb: 0.05,
          x,
          z,
          lane: 'tell',
        }); // being wound
      } else if (mode === 'strike') {
        a.mixer.clear(700, 0.6);
        creaking(a, x, z, 0.5, 0.7, 'tell');
        run(a, 'tick', 5, { after: 0.3, gap: 0.15, vol: 0.3, rate: 0.8, x, z, lane: 'tell' });
      } else if (mode === 'vault') a.one('spang', { vol: 0.6, rate: 0.5, x, z, rank: 3 });
    },
    bird(a, { mode, x, z, id }, was) {
      if (mode === 'fly' && a.apart(habit(id, 1), 0.13))
        a.one('thup', { vol: 0.12, rate: 2.1 * a.vary(), x, z, rank: 0 });
      if (mode === 'dizzy' && was === mode && a.apart(habit(id, 2), 0.5))
        a.one('pin', { vol: 0.16, rate: 1.5 * a.vary(), x, z, rank: 0 });
    },
  },
  stings: {
    globe: { from: 57, steps: [7, 5, 6, 4, 5, 3], gap: 0.11 }, // it has been wound up
    skates: { from: 50, steps: [0, 2, 1, 3, 2, 5], gap: 0.09 }, // a run at it, and round
    cuckoo: { from: 57, steps: [4, 2, 4, 2], gap: 0.22 }, // what else
  },
  /** By the window, and then on the table. A slow air that keeps reaching for a note above the one it wants, over two open strings; and when things
      get out of hand the same air, twice as fast and with its boots on. */
  score: {
    roots: [26, 34, 36, 31, 29, 36, 33, 26],
    run: [38, 45, 50, 45, 53, 45, 52, 45],
    tune: [
      69, 0, 74, 72, 69, 0, 67, 65, 67, 0, 72, 69, 67, 0, 0, 0, 65, 0, 69, 67, 64, 0, 62, 60, 62, 0, 65, 64, 62, 0, 0,
      0,
    ],
    reel: [
      69, 62, 69, 72, 74, 72, 69, 67, 70, 65, 70, 74, 77, 74, 70, 69, 67, 64, 67, 72, 76, 72, 67, 64, 67, 70, 74, 70,
      67, 65, 64, 62, 65, 69, 72, 69, 77, 76, 74, 72, 72, 67, 64, 67, 76, 74, 72, 69, 69, 64, 69, 72, 74, 72, 69, 64,
      62, 65, 69, 65, 62, 0, 74, 0,
    ],
    drone: [50, 45], // on the one, and on the three
    tempo: [66, 84, 104, 124],
    roll: { with: ['step', 'thup'], rate: 0.7, vol: 0.24, gap: 0.24, quicken: 0.09 }, // boots on cabin boards
    carry: { note: 0.55, bows: 1, last: 1.1 },
  },
};
