/** What the floors sound like. Each has a warning you would know with your eyes shut, as long as the warning is, and then the thing itself.
    The shape of this is `events` in ./index.js. A floor speaks in four events; each is passed on to whose it is, by `place`. */
const tell = (x, z, rank = 2) => ({ x, z, lane: 'tell', rank });

/** The same recording a few times over: `gap` seconds apart and `up` higher (or lower) each time. */
function run(a, name, count, { after = 0, gap, up = 0, rate = 1, vol, fade = 1, ...rest }) {
  for (let i = 0; i < count; i++)
    a.one(name, { ...rest, at: a.now + after + i * gap, rate: Math.max(0.3, rate + i * up), vol: vol * fade ** i });
}
/** As many as fit in the warning, a little louder each time. */
function mount(a, name, { x, z, long = 1 }, { gap, vol, up = 0, rate = 1, ...rest }) {
  const count = Math.max(1, Math.floor((long * 0.94) / gap));
  for (let i = 0; i < count; i++)
    a.one(name, {
      ...tell(x, z),
      ...rest,
      at: a.now + i * gap,
      rate: Math.max(0.3, rate + (i * up) / count),
      vol: vol * (0.35 + (0.65 * (i + 1)) / count),
    });
}
const heavy = (a, x, z, vol = 0.8, rate = 0.8) => a.one('thump', { vol, rate, x, z, rank: 3 });

/** One stroke of a very large bow. */
const scrape = (a, x, midi, after) =>
  a.note('felt', midi, { vol: 0.6, at: a.now + after, x, z: 0, rank: 3, hold: 1.05 });
const LIGHTS = [0, 7, 3, 10, 14]; // semitones over a high D

const PLACES = {
  /** Steel on spruce, going round behind you. */
  soundboard: {
    tell: (a, e) => mount(a, 'thump', e, { gap: 0.11, vol: 0.5, rate: 1.7, up: 0.5 }),
    on(a, { x, z }) {
      a.one('knock', { vol: 0.7, rate: 0.75, x, z, rank: 3 });
      run(a, 'thump', 5, { after: 0.08, gap: 0.09, vol: 0.4, fade: 0.8, rate: 2, x, z });
    },
    hit(a, { x, z, kick }) {
      a.one('lead', { vol: 0.6, rate: kick ? 0.8 : 0.6, x, z, rank: 3 });
      a.one('clunk', { vol: 0.5, rate: kick ? 1.5 : 1, x, z, rank: 2 });
    },
  },
  /** Five shanks going back, and then the row. */
  hammers: {
    tell(a, e) {
      run(a, 'creak', 2, { gap: 0.3, vol: 0.3, rate: 1.1, up: 0.2, ...tell(e.x, e.z) });
      run(a, 'tick', 5, { after: 0.1, gap: 0.07, vol: 0.4, rate: 0.7, up: 0.08, ...tell(e.x, e.z) });
    },
    hit(a, { x, z, i = 0, enemy, wire }) {
      heavy(a, x, z, enemy ? 0.95 : 0.7, 1.05 + i * 0.07);
      a.note('felt', 43 + [0, 3, 7, 10, 12][i % 5], { vol: 0.5, x, z, rank: 2, hold: 0.7 });
      if (wire) a.score.stir(0.2);
    },
  },
  /** Wood sinking, and the bottom of the key bed. */
  keys: {
    tell(a, e) {
      a.one('creak', { ...tell(e.x, e.z), vol: 0.4, rate: 0.8 });
      a.one('creak', { ...tell(e.x, e.z), at: a.now + 0.45, vol: 0.3, rate: 0.95 });
    },
    on: (a, { x, z }) => a.one('knock', { vol: 0.5, rate: 1.1, x, z, rank: 2 }),
    hit(a, { x, z, key = 0, many }) {
      heavy(a, x, z, 0.7, 1);
      a.one('whip', { vol: many ? 0.5 : 0.3, rate: 0.9, x, z, rank: 2 });
      for (const up of [0, 12])
        a.note('felt', 48 + ((key * 2) % 12) + up, { vol: 0.6 - up * 0.02, x, z, rank: 3, hold: 1.4 });
    },
  },
  /** The whole instrument breathes in when its dampers lift. */
  pedals: {
    tell(a, e) {
      a.one('creak', { ...tell(e.x, e.z), vol: 0.35, rate: 0.6 });
      a.one('air', { ...tell(e.x, e.z), at: a.now + 0.35, vol: 0.35, rate: 0.5 });
    },
    on(a, { x, z }) {
      a.one('clunk', { vol: 0.6, rate: 0.6, x, z, rank: 3 });
      [31, 43, 50, 55].forEach((m, i) =>
        a.note('wire', m, { at: a.now + i * 0.03, vol: 0.18, x, z, rank: 1, hold: 3 }),
      );
    },
    hit: (a, { x, z, i = 1 }) => a.note('felt', [43, 50, 55, 58, 62][i % 5], { vol: 0.3, x, z, rank: 1, hold: 1.6 }),
    off: (a, { x, z }) => a.one('clunk', { vol: 0.35, rate: 0.85, x, z, rank: 1 }),
  },
  /** A big switch, and the lamp warming up. */
  concert: {
    tell(a, e) {
      a.one('clunk', { ...tell(e.x, e.z), vol: 0.45, rate: 1.2 });
      mount(a, 'air', e, { gap: 0.3, vol: 0.2, rate: 1.4, up: 0.4 });
    },
    on(a, { x, z }) {
      a.one('knock', { vol: 0.35, rate: 1.4, x, z, rank: 2 });
      [62, 67, 71].forEach((m, i) => a.note('felt', m, { at: a.now + i * 0.06, vol: 0.28, x, z, rank: 2, hold: 0.8 }));
    },
    hit: (a, { x, z }) =>
      [67, 74].forEach((m, i) => a.note('felt', m, { at: a.now + i * 0.05, vol: 0.4, x, z, rank: 2, hold: 0.9 })),
    off: (a, { x, z }) => a.one('clunk', { vol: 0.3, rate: 1, x, z, rank: 1 }),
  },
  /** Water is air, a good deal of it, one after another. */
  koa: {
    tell: (a, e) => mount(a, 'air', e, { gap: 0.24, vol: 0.4, rate: 0.55, up: 0.25 }),
    on(a, { x, z }) {
      run(a, 'air', 7, { gap: 0.2, vol: 0.7, fade: 0.84, rate: 0.95, up: -0.08, x, z, rank: 3 });
      run(a, 'spit', 6, { after: 0.15, gap: 0.13, vol: 0.2, rate: 0.6, up: 0.05, x, z });
      heavy(a, x, z, 0.4, 0.6);
    },
    hit(a, { x, z }) {
      if (a.apart('surf', 0.12)) a.one('slap', { vol: 0.4, rate: 0.7, x, z, rank: 2 });
    },
    off: (a, { x, z }) => run(a, 'spit', 4, { gap: 0.1, vol: 0.22, fade: 0.8, rate: 1.2, up: 0.1, x, z }),
  },
  /** A tuning peg, that nobody has oiled. */
  pegs: {
    tell: (a, e) => mount(a, 'creak', e, { gap: 0.3, vol: 0.55, rate: 0.9, up: 0.5 }),
    on(a, { x, z }) {
      run(a, 'step', 8, { gap: 0.055, vol: 0.45, rate: 1.1, up: 0.06, x, z, rank: 2 });
      a.one('creak', { vol: 0.5, rate: 1.7, x, z, rank: 3 });
    },
    hit(a, { x, z }) {
      a.one('spang', { vol: 0.5, rate: 1.5, x, z, rank: 3 });
      a.note('wire', 67, { vol: 0.5, x, z, rank: 3, hold: 1.2 });
    },
    off: (a, { x, z }) => a.one('knock', { vol: 0.35, rate: 1.3, x, z }),
  },
  /** Out, and in. */
  soundhole: {
    tell: (a, e) => mount(a, 'air', e, { gap: 0.33, vol: 0.45, rate: 0.7, up: 0.3 }),
    on(a, { x, z }) {
      run(a, 'air', 4, { gap: 0.22, vol: 0.7, fade: 0.85, rate: 1, up: -0.1, x, z, rank: 3 });
      heavy(a, x, z, 0.5, 0.55);
    },
    /** Hic. */
    hit(a, { x, z }) {
      a.one('biteWood', { vol: 0.7, rate: 0.6, x, z, rank: 3 });
      a.one('zip', { vol: 0.3, rate: 1.8, hold: 0.09, x, z, rank: 2 });
      a.note('felt', 57, { vol: 0.5, x, z, rank: 2, hold: 0.4 });
    },
  },
  /** Something falling a long way, and what it falls on. */
  drum: {
    tell: (a, e) => mount(a, 'glass', e, { gap: 0.12, vol: 0.12, rate: 2, up: -1.1 }),
    hit(a, { x, z, small }) {
      if (small) return a.one('biteWood', { vol: 0.35, rate: 1.4, x, z });
      heavy(a, x, z, 1, 0.55);
      a.one('knock', { vol: 0.7, rate: 0.5, x, z, rank: 3 });
      run(a, 'thump', 3, { after: 0.2, gap: 0.18, vol: 0.4, fade: 0.55, rate: 0.7, x, z });
      a.score.stir(0.15);
    },
  },
  /** Turtleshell and ivory along silk. */
  plectrum: {
    tell(a, e) {
      a.one('whip', { ...tell(e.x, e.z), vol: 0.35, rate: 0.6 });
      mount(a, 'air', e, { gap: 0.36, vol: 0.3, rate: 0.8, up: 0.3 });
    },
    on(a, { x, z }) {
      a.one('snip', { vol: 0.5, rate: 0.7, x, z, rank: 3 });
      a.one('scrape', { vol: 0.45, rate: 0.8, x, z, rank: 2 });
    },
    hit(a, { x, z, string, enemy }) {
      if (string) {
        a.one('snip', { vol: 0.6, rate: 0.9, x, z, rank: 3 });
        a.note('wire', 55 + 5 * Math.floor(a.dice() * 3), { vol: 0.7, x, z, rank: 3, hold: 1 });
      } else if (enemy) a.one('slap', { vol: 0.5, rate: 0.8, x, z, rank: 2 });
    },
  },
  /** Lanterns, then rope and a wooden lid. */
  path: {
    tell: (a, e) => mount(a, 'biteWood', e, { gap: 0.25, vol: 0.4, rate: 1.4, up: 0.5 }),
    hit(a, { x, z, creak, drops, up, you }) {
      if (creak) return a.one('creak', { ...tell(x, z), vol: 0.6, rate: 1 });
      if (up) {
        a.one('creak', { vol: 0.35, rate: 1.5, x, z, rank: 2 });
        return a.one('knock', { at: a.now + 0.12, vol: 0.6, rate: 0.9, x, z, rank: 3 });
      }
      heavy(a, x, z, 0.75, 0.75);
      a.one('knock', { vol: 0.6, rate: 0.7, x, z, rank: 3 });
      if (drops) run(a, 'air', 3, { after: 0.05, gap: 0.1, vol: 0.4, fade: 0.7, rate: 1.1, up: -0.25, x, z, rank: 2 });
      if (you) a.mixer.clear(500, 0.5);
    },
    off: (a, { x, z }) => a.one('biteWood', { vol: 0.3, rate: 1, x, z }),
  },
  /** Blown across, like a bottle. */
  cutaway: {
    tell(a, e) {
      mount(a, 'air', e, { gap: 0.3, vol: 0.4, rate: 0.6, up: -0.15 });
      a.note('felt', 38, { ...tell(e.x, e.z), vol: 0.35, hold: 1 });
    },
    on: (a, { x, z }) => a.one('air', { vol: 0.5, rate: 0.5, x, z, rank: 2 }),
    hit(a, { x, z, shot, stuck, you, out }) {
      if (stuck) return run(a, 'biteWood', 3, { gap: 0.07, vol: 0.5, rate: 0.9, x, z, rank: 2 });
      if (shot) {
        if (a.apart('through', 0.05)) a.one('thup', { vol: 0.45, rate: 0.9, x, z, rank: 2 });
        return;
      }
      a.one('thup', { vol: 0.7, rate: out ? 1.2 : 0.7, x, z, rank: 3 });
      a.one('air', { vol: 0.5, rate: out ? 1.4 : 0.8, x, z, rank: 2 });
      if (you && !out) a.mixer.clear(500, 0.35);
    },
  },
  /** A spring giving, and everything going with it. */
  trapeze: {
    tell(a, e) {
      mount(a, 'creak', e, { gap: 0.36, vol: 0.45, rate: 0.55, up: 0.2 });
      a.note('wire', 40, { ...tell(e.x, e.z), vol: 0.3, fall: -5, tau: 0.6, hold: 1.2 });
    },
    on(a, { x, z }) {
      a.one('creak', { vol: 0.6, rate: 0.45, x, z, rank: 3 });
      a.note('wire', 47, { vol: 0.5, fall: -7, tau: 0.35, x, z, rank: 3, hold: 1.6 });
    },
    hit(a, { x, z }) {
      if (a.apart('slid', 0.08)) a.one('thump', { vol: 0.5, rate: 1.3, x, z, rank: 2 });
    },
    off: (a, { x, z }) => a.one('clunk', { vol: 0.4, rate: 0.9, x, z }),
  },
  /** Static, and where it goes. */
  shag: {
    tell: (a, e) => mount(a, 'tick', e, { gap: 0.055, vol: 0.42, rate: 1.5, up: 0.9 }),
    hit(a, { x, z, string }) {
      a.one('crack', { vol: 0.7, rate: 1.9, x, z, rank: 3 });
      a.one('spang', { vol: 0.45, rate: 2, x, z, rank: 2 });
      if (string) run(a, 'tick', 8, { after: 0.06, gap: 0.05, vol: 0.35, fade: 0.88, rate: 2, x, z });
    },
    off: (a, { x, z }) => run(a, 'tick', 3, { gap: 0.09, vol: 0.2, fade: 0.7, rate: 1.6, x, z }),
  },
  /** Creaking down out of the dark, and then a down-bow and an up-bow, as loud as a door. */
  bouts: {
    tell(a, e) {
      run(a, 'creak', 3, { gap: 0.42, vol: 0.3, rate: 0.7, up: 0.12, ...tell(e.x, e.z) });
      a.one('air', { ...tell(e.x, e.z), at: a.now + 0.6, vol: 0.4, rate: 0.7 });
    },
    on(a, { x, z }) {
      a.one('knock', { vol: 0.45, rate: 1.3, x, z, rank: 3 });
      scrape(a, x, 38, 0);
      scrape(a, x, 45, 1.25);
    },
    hit(a, { x, z, string, stroke = 0 }) {
      if (string) a.note('felt', 62 + stroke * 5, { vol: 0.5, x, z, rank: 3, hold: 0.7 });
      else if (a.apart('bowed', 0.08)) heavy(a, x, z, 0.7, 1.2);
    },
    off: (a, { x, z }) => a.one('whip', { vol: 0.25, rate: 0.7, x, z }),
  },
  /** Drips, closer and closer together. Then a crack that runs from one end of the sill to the other. */
  scroll: {
    tell: (a, e) => mount(a, 'pin', e, { gap: 0.13, vol: 0.34, rate: 1.7, up: -0.6 }),
    on(a, { x, z }) {
      a.one('crack', { vol: 0.8, rate: 0.6, x, z, rank: 3 });
      run(a, 'crack', 4, { after: 0.07, gap: 0.09, vol: 0.4, fade: 0.75, rate: 1.1, up: 0.25, x, z, rank: 2 });
      run(a, 'glass', 3, { after: 0.12, gap: 0.12, vol: 0.2, fade: 0.8, rate: 1.7, up: 0.2, x, z });
    },
    hit(a, { x, z }) {
      if (!a.apart('skidded', 0.08)) return;
      a.one('thump', { vol: 0.6, rate: 1.4, x, z, rank: 3 });
      a.one('glass', { vol: 0.3, rate: 1.5, x, z, rank: 2 });
    },
    off: (a, { x, z }) => run(a, 'pin', 3, { gap: 0.16, vol: 0.2, fade: 0.8, rate: 1.4, x, z }),
  },
  /** Two hinges in the wind. A roof's worth of snow. And then hardly anything: something very high, a long way up. */
  case: {
    tell(a, e) {
      a.one('creak', { ...tell(e.x, e.z), vol: 0.45, rate: 0.55 });
      a.one('creak', { ...tell(e.x, e.z), at: a.now + 0.85, vol: 0.6, rate: 0.45 });
      a.one('air', { ...tell(e.x, e.z), at: a.now + 0.3, vol: 0.45, rate: 0.5 });
    },
    on(a, { x, z }) {
      a.one('slab', { vol: 0.75, rate: 0.6, x, z, rank: 3 });
      heavy(a, x, z, 0.95, 0.55);
      run(a, 'thump', 5, { after: 0.06, gap: 0.07, vol: 0.45, fade: 0.8, rate: 0.9, up: 0.1, x, z });
      for (let i = 0; i < 5; i++)
        a.note('felt', 74 + LIGHTS[i], { vol: 0.16, at: a.now + 1.1 + i * 0.85, x: 0, z: -2 + i * 2, hold: 3 });
    },
    hit(a, { x, z, string, bolt }) {
      if (bolt) {
        if (a.apart('lit', 0.1)) a.one('spang', { vol: 0.35, rate: 1.8, x, z, rank: 2 });
      } else if (string) a.note('felt', 74 + LIGHTS[string % 5], { vol: 0.4, x, z, rank: 3, hold: 1.4 });
      else heavy(a, x, z, 0.8, 0.9);
    },
    off: (a, { x, z }) => a.one('creak', { vol: 0.3, rate: 0.7, x, z }),
  },
};
const says = what => (a, e, W) => PLACES[e.place][what]?.(a, e, W);
export const places = {
  events: { placetell: says('tell'), placeon: says('on'), placehit: says('hit'), placeoff: says('off') },
};
