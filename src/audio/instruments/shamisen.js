/** What is heard at Japan: wood on wood, paper, and little bells. The shape of this is in ./index.js. */
import { run } from '../figures.js';

const KNOCK = [1, 1.12, 1.33]; // the wooden clappers, as they quicken

/** Everything here climbs a little as it goes on. */
const roll = (a, name, n, o) => run(a, name, n, { climb: 0.07, ...o });
/** Two sticks of hard wood, struck together. */
const clap = (a, x, z, vol, rate, at = 0) => {
  a.one('knock', { at: a.now + at, vol, rate: rate * 1.7, x, z, lane: 'tell', rank: 3 });
  a.one('biteWood', { at: a.now + at, vol: vol * 0.6, rate: rate * 1.25, x, z, lane: 'tell', rank: 2 });
};
/** Paper, all at once. */
const snap = (a, x, z, vol, rate = 1) => {
  a.one('card', { vol, rate, x, z, lane: 'tell', rank: 3 });
  a.one('whip', { vol: vol * 0.5, rate: rate * 1.5, x, z, rank: 2 });
};
const bells = (a, x, z, n, vol) => {
  for (let i = 0; i < n; i++)
    a.one('pin', {
      at: a.now + i * 0.035 + a.dice() * 0.02,
      vol: vol * (1 - (0.5 * i) / n),
      rate: a.vary(0.25) * 1.5,
      x,
      z,
      rank: 2,
    });
};
/** One breath of something that goes on: again each time the last has nearly gone. Timers by id, so that two don't share one. */
const next = new Map();
function going(a, id, gap, say) {
  if (a.now < (next.get(id) || 0) && next.get(id) - a.now < 1) return;
  next.set(id, a.now + gap);
  say();
}

export const shamisen = {
  lands: {
    top(a, x, z) {
      a.one('biteWood', { vol: 0.42, rate: 1.4, x, z });
      a.one('pin', { vol: 0.3, rate: 0.8, x, z });
    },
    fan(a, x, z) {
      a.one('card', { vol: 0.4, rate: 0.8, x, z });
      a.one('biteWood', { vol: 0.25, rate: 1.6, x, z });
    },
    lantern(a, x, z) {
      a.one('air', { vol: 0.25, rate: 1.4, x, z });
    },
    daruma(a, x, z) {
      a.one('thump', { vol: 0.9, rate: 0.6, x, z, rank: 3 });
      a.one('knock', { at: a.now + 0.16, vol: 0.35, rate: 0.6, x, z });
      a.one('knock', { at: a.now + 0.36, vol: 0.2, rate: 0.62, x, z });
    },
    kasa(a, x, z) {
      a.one('knock', { vol: 0.5, rate: 1.1, x, z });
      a.one('card', { at: a.now + 0.05, vol: 0.4, rate: 0.7, x, z });
    },
    lion(a, x, z) {
      a.one('thump', { vol: 0.9, rate: 0.7, x, z, rank: 3 });
      clap(a, x, z, 0.6, 1, 0.1);
      bells(a, x, z, 9, 0.3);
    },
  },
  falls: {
    top(a, x, z) {
      a.one('crack', { vol: 0.3, rate: 1.7, x, z, rank: 2 });
      roll(a, 'biteWood', 6, {
        after: 0.12,
        gap: 0.15,
        quicken: 0.22,
        vol: 0.34,
        swell: -0.045,
        rate: 1.4,
        x,
        z,
        rank: 1,
      });
    },
    fan(a, x, z) {
      snap(a, x, z, 0.5, 0.8);
      roll(a, 'biteWood', 8, { after: 0.1, gap: 0.05, vol: 0.24, swell: -0.02, rate: 1.7, x, z, rank: 1 });
    },
    lantern(a, x, z) {
      a.one('air', { vol: 0.45, rate: 1.3, x, z, rank: 2 });
      a.one('card', { at: a.now + 0.12, vol: 0.4, rate: 0.6, x, z, rank: 2 });
      a.one('biteWood', { at: a.now + 0.4, vol: 0.25, rate: 1.1, x, z });
    },
    /** Hollow, and full of small change. */
    daruma(a, x, z) {
      a.one('crack', { vol: 0.8, rate: 0.8, x, z, rank: 3 });
      a.one('thump', { vol: 0.8, rate: 0.6, x, z, rank: 3 });
      roll(a, 'lead', 8, { after: 0.25, gap: 0.09, vol: 0.34, swell: -0.03, rate: 1.1, x, z, rank: 1 });
    },
    kasa(a, x, z) {
      snap(a, x, z, 0.7, 0.6);
      a.one('crack', { at: a.now + 0.08, vol: 0.5, rate: 1.3, x, z, rank: 3 });
      roll(a, 'biteWood', 7, {
        after: 0.3,
        gap: 0.1,
        quicken: 0.1,
        vol: 0.32,
        swell: -0.035,
        rate: 1.3,
        x,
        z,
        rank: 1,
      });
    },
    /** A yawn, a sigh, and every bell on it. */
    lion(a, x, z) {
      a.one('air', { vol: 0.6, rate: 0.5, x, z, rank: 3 });
      a.one('thump', { at: a.now + 0.3, vol: 0.8, rate: 0.6, x, z, rank: 3 });
      clap(a, x, z, 0.7, 0.8, 0.34);
      run(a, 'pin', 5, { after: 0.5, gap: 0.22, vol: 0.3, swell: -0.04, rate: 1.2, x, z });
      [50, 51, 55, 57, 62].forEach((note, i) => a.note('felt', note, { at: a.now + 0.7 + i * 0.24, vol: 0.3 }));
    },
  },
  struck: {
    top: (a, o) => a.one('biteWood', { ...o, rate: 1.4 }),
    fan: (a, o) => a.one('card', { ...o, rate: 0.9 }),
    lantern: (a, o) => a.one('card', { ...o, rate: 0.65 }),
    daruma: (a, o) => a.one('knock', { ...o, rate: 0.55 }),
    kasa: (a, o) => a.one('card', { ...o, rate: 0.6 }),
    lion: (a, o) => a.one('knock', { ...o, rate: 0.8 }),
  },
  events: {
    topWhip(a, { x, z }) {
      a.one('whip', { vol: 0.34, rate: 1.4, x, z, rank: 2 });
    },
    topSkip(a, { x, z }) {
      a.one('tock', { vol: 0.3, rate: a.vary(0.1) * 1.7, x, z, rank: 1 });
    },
    topNap(a, { x, z }) {
      roll(a, 'biteWood', 4, { gap: 0.13, quicken: 0.2, vol: 0.24, swell: -0.04, rate: 1.3, x, z });
    },
    topDizzy(a, { x, z }) {
      roll(a, 'tock', 3, { gap: 0.08, vol: 0.3, rate: 1.9, x, z, rank: 2 });
    },
    topYours(a, { x, z }) {
      a.one('whip', { vol: 0.5, rate: 1.1, x, z, rank: 3 });
      a.one('spang', { vol: 0.3, rate: 1.5, x, z, rank: 2 });
      a.score.stir(0.15);
    },
    darumaRock(a, { x, z }) {
      a.one('knock', { vol: 0.4, rate: 0.6, x, z, rank: 2 });
      a.one('lead', { vol: 0.3, rate: 0.8, x, z });
    },
    darumaRoll(a, { x, z }) {
      a.one('thump', { vol: 0.7, rate: 0.75, x, z, lane: 'tell', rank: 3 });
      a.mixer.clear(700, 0.3);
    },
    darumaDown(a, { x, z, tripped }) {
      a.one('thump', { vol: 0.9, rate: tripped ? 0.6 : 0.8, x, z, rank: 3 });
      a.one('crack', { vol: tripped ? 0.45 : 0.25, rate: 0.8, x, z, rank: 2 });
      // rocking on his back, slower and slower
      if (tripped)
        [0.35, 0.75, 1.25, 1.85].forEach((at, i) =>
          a.one('knock', { at: a.now + at, vol: 0.3 - i * 0.06, rate: 0.55, x, z }),
        );
    },
    fanBlow(a, { x, z }) {
      snap(a, x, z, 0.6, 0.7);
      a.one('air', { vol: 0.65, rate: 0.75, x, z, lane: 'tell', rank: 3 });
    },
    fanTurn(a, { x, z }) {
      a.one('whip', { vol: 0.4, rate: 1.8, x, z, lane: 'tell', rank: 2 });
    },
    fanStab(a, { x, z }) {
      a.one('whip', { vol: 0.5, rate: 1.2, x, z, lane: 'tell', rank: 3 });
    },
    kasaPat(a, { x, z }) {
      a.one('card', { vol: 0.3, rate: 0.6, x, z });
    },
    kasaWhirl(a, { x, z }) {
      snap(a, x, z, 0.7, 0.55);
      roll(a, 'air', 5, { gap: 0.2, vol: 0.26, rate: 1.1, x, z, lane: 'tell' });
    },
    /** Over the top, with a flourish on the way. */
    fanOver(a, { x, z }) {
      snap(a, x, z, 0.8, 0.8);
      roll(a, 'air', 3, { gap: 0.16, vol: 0.45, rate: 1.1, x, z, lane: 'tell' });
      bells(a, x, z, 8, 0.4);
    },
    /** Up it goes, one wing beat after another. */
    kasaFloat(a, { x, z }) {
      snap(a, x, z, 0.6, 0.7);
      roll(a, 'air', 7, { gap: 0.36, vol: 0.3, rate: 0.75, x, z, lane: 'tell' });
    },
    kasaRide(a, { x, z }) {
      a.one('air', { vol: 0.6, rate: 0.7, x, z, lane: 'tell', rank: 3 });
    },
    kasaScrape(a, { x, z }) {
      a.one('scrape', { vol: 0.24, rate: 1.4, hold: 0.09, x, z, rank: 1 });
    },
    /** Every rib goes, one after another, very fast. */
    kasaFlip(a, { x, z }) {
      a.one('whip', { vol: 0.8, rate: 0.7, x, z, rank: 3 });
      roll(a, 'biteWood', 9, { gap: 0.022, vol: 0.3, rate: 1.2, x, z, rank: 2 });
      a.score.stir(0.2);
    },
    dropSplash(a, { x, z }) {
      a.one('slap', { vol: 0.4, rate: 1.5, x, z, rank: 2 });
      a.one('air', { vol: 0.35, rate: 1.9, x, z, rank: 2 });
    },
    lanternLow(a, { x, z }) {
      a.one('card', { vol: 0.25, rate: 0.6, x, z });
      a.one('thump', { vol: 0.2, rate: 1.6, x, z });
    },
    emberDrop(a, { x, z }) {
      a.one('spit', { vol: 0.34, rate: 1.6, x, z, lane: 'tell', rank: 2 });
    },
    emberSinge(a, { x, z }) {
      a.one('scrape', { vol: 0.12, rate: 2.4, hold: 0.07, x, z, rank: 1 });
    },
    emberOut(a, { x, z }) {
      a.one('air', { vol: 0.35, rate: 2.3, x, z, rank: 2 });
    },
    emberBurst(a, { x, z }) {
      a.one('crack', { vol: 0.6, rate: 1.2, x, z, rank: 3 });
      a.one('thump', { vol: 0.7, rate: 0.8, x, z, rank: 3 });
      for (let i = 0; i < 9; i++)
        a.one('tick', {
          at: a.now + 0.08 + a.dice() * 0.4,
          vol: 0.26,
          rate: a.vary(0.4) * 1.9,
          x: x + (a.dice() - 0.5) * 6,
          z,
          rank: 1,
        });
      a.score.stir(0.2);
    },
    /** One, two, and the one to look out for. */
    lionClack(a, { x, z, n }) {
      clap(a, x, z, 0.5 + 0.13 * n, KNOCK[n - 1]);
      a.mixer.clear(1400, 0.16);
    },
    lionLunge(a, { x, z }) {
      a.one('air', { vol: 0.6, rate: 0.8, x, z, lane: 'tell', rank: 3 });
      bells(a, x, z, 6, 0.3);
    },
    lionPounce(a, { x, z }) {
      a.one('air', { vol: 0.5, rate: 1.1, x, z, lane: 'tell', rank: 3 });
      a.one('thump', { vol: 0.4, rate: 1.2, x, z, rank: 2 });
    },
    lionBite(a, { x, z }) {
      clap(a, x, z, 0.8, 0.85);
      a.one('biteIron', { vol: 0.5, rate: 0.7, x, z, rank: 3 });
      a.one('strain', { at: a.now + 0.08, vol: 0.4, x, z, rank: 2 });
      a.score.stir(0.3);
    },
    lionChase(a, { x, z }) {
      for (let i = 0; i < 6; i++)
        a.one('air', { at: a.now + i * 0.42, vol: 0.4, rate: 1 + 0.12 * (i % 2), x, z, lane: 'tell', rank: 2 });
      clap(a, x, z, 0.4, 1.4);
    },
    lionPop(a, { x, z }) {
      a.one('spang', { vol: 0.7, rate: 0.7, x, z, rank: 3 });
      a.one('thump', { at: a.now + 0.1, vol: 0.9, rate: 0.6, x, z, rank: 3 });
      bells(a, x, z, 12, 0.4);
      a.score.stir(0.3);
    },
    lionPinned(a, { x, z }) {
      a.one('strain', { vol: 0.5, rate: 1.2, x, z, rank: 3 });
      a.one('thump', { vol: 0.6, rate: 1.1, x, z, rank: 3 });
      bells(a, x, z, 8, 0.35);
      a.score.stir(0.3);
    },
    lionPat(a, { x, z }) {
      if (a.apart('lionPat', 0.08)) a.one('knock', { vol: 0.26, rate: 1.2, x, z });
    },
    lionSneeze(a, { x, z }) {
      a.one('air', { vol: 0.35, rate: 1.7, x, z, rank: 3 });
      a.one('spit', { at: a.now + 0.12, vol: 0.9, rate: 0.6, x, z, rank: 3 });
      a.one('air', { at: a.now + 0.12, vol: 0.7, rate: 0.9, x, z, rank: 3 });
      bells(a, x, z, 10, 0.4);
    },
    lionShake(a, { x, z }) {
      for (let i = 0; i < 3; i++) bells(a, x, z, 7, 0.45);
      a.one('thump', { vol: 0.5, rate: 1, x, z, lane: 'tell', rank: 3 });
    },
    lionOut(a, { x, z }) {
      a.one('air', { vol: 0.5, rate: 0.9, x, z, rank: 3 });
      clap(a, x, z, 0.5, 1.2);
    },
    lionWiser(a, { x, z }) {
      clap(a, x, z, 0.6, 0.9, 0.9);
      clap(a, x, z, 0.7, 1, 1.05);
    },
    /** The lullaby: a note for every time it nods. */
    lionNod(a, { x, z, drowse }) {
      a.one('air', { vol: 0.4, rate: 0.6, x, z, rank: 2 });
      const n = Math.min(4, 1 + Math.floor(drowse * 3));
      for (let i = 0; i < n; i++) a.note('felt', [62, 63, 67, 69][i], { at: a.now + 0.3 + i * 0.26, vol: 0.34 });
    },
  },
  lasting: {
    /** A hum on the edge of hearing, and a tumble of ticks before it comes at you. */
    top(a, f, was) {
      if (f.mode === 'wind' && was !== 'wind') {
        a.mixer.clear(1800, 0.3);
        roll(a, 'tock', 5, {
          gap: 0.11,
          quicken: 0.16,
          vol: 0.2,
          swell: 0.05,
          rate: 1.3,
          x: f.x,
          z: f.z,
          lane: 'tell',
        });
      } else if (f.mode === 'roll' && f.rev > 0.35)
        going(a, f.id, 0.26 - 0.1 * f.rev, () =>
          a.one('tick', { vol: 0.05 + 0.07 * f.rev, rate: 0.8 + 0.8 * f.rev, x: f.x, z: f.z, rank: 0 }),
        );
    },
    daruma(a, f, was) {
      if (f.mode === 'aim' && was !== 'aim') {
        a.mixer.clear(800, 0.4);
        a.one('creak', { vol: 0.6, rate: 0.7, x: f.x, z: f.z, lane: 'tell', rank: 3 });
        roll(a, 'lead', 3, { after: 0.12, gap: 0.17, vol: 0.3, swell: 0.08, rate: 0.7, x: f.x, z: f.z, lane: 'tell' });
      } else if (f.mode === 'roll')
        going(a, f.id, 0.12, () =>
          a.one('knock', { vol: 0.34, rate: a.vary(0.08) * 0.6, x: f.x, z: f.z, lane: 'tell' }),
        );
    },
    fan(a, f, was) {
      if (f.mode === 'aim' && was !== 'aim') {
        // Snap, and then she fills her cheeks.
        snap(a, f.x, f.z, 0.55, 1.1);
        a.mixer.clear(1500, 0.4);
        a.one('air', { at: a.now + 0.12, vol: 0.3, rate: 1.4, x: f.x, z: f.z, lane: 'tell' });
      } else if (f.mode === 'poise' && was !== 'poise') {
        snap(a, f.x, f.z, 0.4, 1.7);
        roll(a, 'tick', 3, { after: 0.1, gap: 0.12, vol: 0.28, swell: 0.07, rate: 1.5, x: f.x, z: f.z, lane: 'tell' });
      } else if (f.mode === 'blow')
        going(a, f.id, 0.17, () =>
          a.one('air', { vol: 0.16 + 0.24 * f.blow, rate: a.vary(0.08) * 0.85, x: f.x, z: f.z, lane: 'tell' }),
        );
      else if (f.mode === 'gasp' && was !== 'gasp')
        roll(a, 'air', 4, { after: 0.1, gap: 0.32, vol: 0.18, swell: -0.03, rate: 1.7, x: f.x, z: f.z });
    },
    kasa(a, f, was) {
      if (f.mode === 'aim' && was !== 'aim') {
        a.mixer.clear(1200, 0.4);
        a.one('creak', { vol: 0.5, rate: 1.2, x: f.x, z: f.z, lane: 'tell', rank: 3 });
        roll(a, 'biteWood', 4, { gap: 0.13, vol: 0.2, swell: 0.07, rate: 1.1, x: f.x, z: f.z, lane: 'tell' });
      } else if (f.mode === 'lean' && was !== 'lean')
        roll(a, 'air', 3, { gap: 0.15, vol: 0.24, swell: 0.1, rate: 1, x: f.x, z: f.z, lane: 'tell' });
      else if (f.mode === 'hop')
        // A wooden sandal, twice a second.
        going(a, f.id, 0.5, () => a.one('biteWood', { vol: 0.2, rate: a.vary(0.05) * 0.9, x: f.x, z: f.z, rank: 1 }));
    },
    lantern(a, f, was) {
      if (f.mode !== 'dip' || was === 'dip') return;
      a.mixer.clear(1700, 0.4);
      // Sinking: the same small bell, lower each time.
      run(a, 'pin', 3, { gap: 0.2, vol: 0.36, rate: 1.5, up: -0.28, x: f.x, z: f.z, lane: 'tell' });
    },
    lion(a, f, was) {
      if (f.mode === 'shake') going(a, f.id, 0.14, () => bells(a, f.x, f.z, 4, 0.3));
      else if (f.mode === 'bite')
        going(a, f.id, 0.4, () =>
          a.one('creak', { vol: 0.24 + 0.3 * f.haul, rate: 1 + 0.5 * f.haul, x: f.x, z: f.z, rank: 2 }),
        );
      else if (f.mode === 'pinned')
        going(a, f.id, 0.16, () => a.one('step', { vol: 0.3, rate: a.vary(0.1) * 1.3, x: f.x, z: f.z, rank: 1 }));
      else if (f.mode === 'doze' && was !== 'doze') a.one('air', { vol: 0.5, rate: 0.55, x: f.x, z: f.z, rank: 3 });
      else if (f.mode === 'prowl')
        going(a, f.id, 0.33, () => a.one('pin', { vol: 0.1, rate: a.vary(0.15) * 1.6, x: f.x, z: f.z, rank: 0 }));
    },
  },
  stings: {
    daruma: { from: 45, steps: [0, 5, 0], gap: 0.2 }, // down, and up again
    kasa: { from: 57, steps: [6, 4, 3, 1, 0], gap: 0.06 }, // drops
    lion: { from: 43, steps: [0, 2, 3, 5, 7], gap: 0.09 },
  },
  // Its own scale on D: D, E flat, G, A, B flat. The tune leans on the half step and lets it down again.
  score: {
    roots: [26, 26, 31, 31, 34, 33, 27, 26], // D, G, B flat, A, E flat, home
    run: [38, 45, 50, 51, 50, 45, 46, 45],
    tune: [
      74, 0, 0, 75, 74, 0, 70, 69, 67, 0, 69, 0, 0, 0, 62, 0, 67, 69, 70, 0, 74, 0, 70, 69, 63, 0, 62, 0, 0, 0, 0, 0,
    ],
    tempo: [60, 74, 94, 108],
    roll: { with: ['knock', 'biteWood'], rate: 1.8, vol: 0.26, gap: 0.3, quicken: 0.17 }, // the two sticks that call a theatre to order
    carry: { note: 2.6, bows: 2.6, last: 5.5 }, // gone before it has crossed the room
  },
};
