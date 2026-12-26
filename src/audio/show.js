/** The band in the pit. A roll while the lights go down for somebody, a chord in the instrument's own voice as they land; and when a night is
    won, your strings ringing one after another by themselves and a last flourish. Same clock as the picture's: shared/entrance.js. */
import { Entrance } from '../shared/entrance.js';
import { above } from './scale.js';

/** Each instrument's drum roll, on whatever it has to hand: what is struck, how it is pitched, and how it hurries. */
const ROLLS = [
  { with: ['thump', 'thup'], rate: 1.15, vol: 0.2, gap: 0.13, quicken: 0.07 }, // felt mallets on the case
  { with: ['biteWood', 'step'], rate: 0.8, vol: 0.2, gap: 0.15, quicken: 0.08 }, // knuckles on koa
  { with: ['knock', 'biteWood'], rate: 1.8, vol: 0.26, gap: 0.3, quicken: 0.17 }, // the two sticks that call a theatre to order
  { with: ['shear', 'pin'], rate: 1.5, vol: 0.1, gap: 0.12, quicken: 0.05, hold: 0.07 }, // brushes on a ride
  { with: ['step', 'thup'], rate: 0.7, vol: 0.24, gap: 0.24, quicken: 0.09 }, // boots on cabin boards
];
/** What is played as each of them lands: scale notes over `from`, and how far apart. */
const STINGS = {
  mother: { from: 38, steps: [0, 1, 0, 3], gap: 0.13 }, // short of breath
  metronome: { from: 38, steps: [0, 0, 0, 5], gap: 0.25 }, // in time, naturally
  puffer: { from: 57, steps: [0, 2, 4, 7], gap: 0.07 },
  octopus: { from: 50, steps: [0, 1, 2, 3, 4, 5, 6, 7], gap: 0.04 }, // one for each
  conch: { from: 43, steps: [0, 3, 2, 5], gap: 0.12 },
  daruma: { from: 45, steps: [0, 5, 0], gap: 0.2 }, // down, and up again
  kasa: { from: 57, steps: [6, 4, 3, 1, 0], gap: 0.06 }, // drops
  lion: { from: 43, steps: [0, 2, 3, 5, 7], gap: 0.09 },
  dice: { from: 50, steps: [0, 3], gap: 0.17 }, // one each
  wah: { from: 50, steps: [0, 4, 0], gap: 0.16 },
  amp: { from: 38, steps: [0, 3, 5], gap: 0 }, // to see whether it is on
  globe: { from: 57, steps: [7, 5, 6, 4, 5, 3], gap: 0.11 }, // it has been wound up
  skates: { from: 50, steps: [0, 2, 1, 3, 2, 5], gap: 0.09 }, // a run at it, and round
  cuckoo: { from: 57, steps: [4, 2, 4, 2], gap: 0.22 }, // what else
};
const COMING = 1.35; // seconds of roll: a breath, and the fall
// As in view/show.js, seconds after the last blow
const RINGS = 0.5;
const APART = 0.17;
const MANY = 12;
const CARRIES = [1, 1.5, 5.5, 1.2, 1.1]; // a shamisen's notes are gone before they have crossed the room
const WORD = 3.4;

export class Show {
  constructor(audio) {
    this.audio = audio;
    this.entrance = new Entrance();
  }
  reset() {
    this.entrance.reset();
  }
  hear(W, dt) {
    const { entrance } = this;
    const was = entrance.kind;
    const cue = entrance.step(W, W.events, dt);
    if (entrance.kind && !was) this.roll(W);
    if (cue) this.sting(entrance);
    if (entrance.over && was && !entrance.dark) entrance.kind = '';
    for (let i = 0; i < W.events.length; i++) if (W.events[i].type === 'won' && !W.etude) this.flourish(W);
  }
  roll(W) {
    const { audio } = this;
    const r = ROLLS[W.instrument] || ROLLS[0];
    let after = 0.25;
    let gap = r.gap;
    for (let i = 0; after < COMING; i++) {
      const k = after / COMING;
      const rate = r.rate * (i % 2 ? 1.06 : 1) * (0.92 + 0.16 * k);
      audio.one(r.with[i % 2], {
        at: audio.now + after,
        vol: r.vol * (0.35 + 1.1 * k),
        rate,
        hold: r.hold,
        lane: 'score',
        x: i % 2 ? 3 : -3,
      });
      after += gap;
      gap *= 1 - r.quicken;
    }
    audio.mixer.dip(0.6, 1.2);
  }
  sting({ kind, x, z }) {
    const { audio } = this;
    const { from, steps, gap } = STINGS[kind];
    const root = above(from - 1, 1);
    // The last of them is a chord, and it is let ring.
    steps.forEach((k, i) => {
      const last = i === steps.length - 1;
      this.play(above(root, k), 0.06 + i * gap, last ? 0.5 : 0.36, last ? 1.6 : 0.3, x, z);
    });
    const end = 0.06 + (steps.length - 1) * gap;
    for (const down of [0, 12]) this.play(root - 12 + down < 26 ? root : root - 12 + down, end, 0.42, 1.8, x, z);
    this.play(above(above(root, steps.at(-1)), 2), end + 0.012, 0.3, 1.5, x, z);
  }
  play(note, after, vol, hold, x = 0, z = 0) {
    const { audio } = this;
    audio.note('felt', note, {
      at: audio.now + after,
      vol,
      lp: 4600,
      hold,
      lane: 'tell',
      rank: 3,
      x,
      z,
      grit: note < 45 ? 0.6 : 0,
    });
  }
  /** Nobody is touching them. Then, with the word, the instrument has the last of it to itself. */
  flourish(W) {
    const { audio } = this;
    let n = 0;
    for (const s of W.strings) {
      if (s.mode !== 'set' || n >= MANY) continue;
      const at = audio.now + RINGS + n++ * APART;
      audio.note('wire', audio.pitch(s.id), {
        at,
        vol: 0.2,
        lp: 2600,
        hold: 1.4,
        lane: 'last',
        rank: 2,
        x: (s.a[0] + s.b[0]) / 2,
      });
    }
    const root = above(49, 1);
    [0, 2, 3, 5, 7].forEach((k, i) => {
      const at = audio.now + WORD + 0.24 + i * 0.09;
      audio.note('felt', above(root, k), {
        at,
        vol: (0.2 + 0.03 * i) * (CARRIES[W.instrument] || 1),
        lp: 3400,
        hold: 2.4,
        lane: 'last',
        rank: 3,
        x: i * 3 - 6,
      });
    });
  }
}
