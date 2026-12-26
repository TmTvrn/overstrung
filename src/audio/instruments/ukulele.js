/** What is heard at a beach. The shape of this is in ./index.js. Everything here is the piano's own workshop put to other uses: a crab is
    pins on wood, a balloon is a finger along a winding, a horn is a bowed bass string and a good deal of air. */
const tell = (x, z, rank = 2) => ({ x, z, lane: 'tell', rank });

/** The same recording a few times over: `gap` seconds apart and `up` higher (or lower) each time. */
function run(a, name, count, { after = 0, gap, up = 0, rate = 1, vol, fade = 1, ...rest }) {
  for (let i = 0; i < count; i++)
    a.one(name, { ...rest, at: a.now + after + i * gap, rate: Math.max(0.3, rate + i * up), vol: vol * fade ** i });
}
/** Hollow, and no harm done. */
const tock = (a, o, rate = 1.5) => a.one('biteWood', { ...o, rate });
/** One breath. */
const puff = (a, x, z, vol, rate, more) => a.one('air', { vol, rate, x, z, rank: 2, ...more });

/** How often each kind puts a foot down, by whose it is. */
const paces = new Map();
function every(f, seconds, dt) {
  const left = (paces.get(f.kind) ?? 0) - dt;
  paces.set(f.kind, left > 0 ? left : seconds);
  return left <= 0;
}
const moving = f => f.vx * f.vx + f.vz * f.vz > 1;

export const ukulele = {
  lands: {
    gecko(a, x, z) {
      a.one('slap', { vol: 0.18, rate: 1.9, x, z });
      a.one('step', { vol: 0.2, rate: 1.3, x, z });
    },
    coconut(a, x, z) {
      a.one('thump', { vol: 0.6, rate: 1.1, x, z });
      run(a, 'biteWood', 3, { gap: 0.1, vol: 0.4, fade: 0.5, rate: 0.8, x, z });
    },
    husk: (a, x, z) => tock(a, { vol: 0.35, x, z }, 1.1),
    puffer(a, x, z) {
      a.one('thump', { vol: 0.55, rate: 1.3, x, z });
      run(a, 'thump', 3, { after: 0.14, gap: 0.13, vol: 0.3, fade: 0.6, rate: 1.7, x, z });
      puff(a, x, z, 0.3, 1.2);
    },
    hermit(a, x, z) {
      a.one('knock', { vol: 0.4, rate: 1.5, x, z });
      run(a, 'pin', 5, { after: 0.05, gap: 0.03, vol: 0.16, rate: 1.2, x, z });
    },
    octopus(a, x, z) {
      a.one('slap', { vol: 0.35, rate: 0.7, x, z });
      run(a, 'spit', 4, { after: 0.06, gap: 0.06, vol: 0.2, rate: 0.7, up: 0.12, x, z });
    },
    jelly(a, x, z) {
      a.one('glass', { vol: 0.45, rate: 0.6, x, z });
      a.one('creak', { vol: 0.2, rate: 1.3, x, z });
    },
    conch(a, x, z) {
      a.one('thump', { vol: 0.9, rate: 0.6, x, z, rank: 3 });
      a.one('knock', { at: a.now + 0.03, vol: 0.7, rate: 0.7, x, z, rank: 3 });
      run(a, 'pin', 9, { after: 0.12, gap: 0.05, vol: 0.24, rate: 0.7, x, z });
    },
  },
  falls: {
    gecko(a, x, z) {
      a.one('slap', { vol: 0.35, rate: 1.5, x, z, rank: 2 });
      run(a, 'spit', 3, { after: 0.08, gap: 0.09, vol: 0.24, rate: 1.7, up: -0.25, x, z });
    },
    coconut(a, x, z) {
      a.one('crack', { vol: 0.45, rate: 1.4, x, z, rank: 2 });
      run(a, 'biteWood', 5, { after: 0.12, gap: 0.11, vol: 0.34, fade: 0.75, rate: 1.1, up: 0.08, x, z });
    },
    husk: (a, x, z) => run(a, 'biteWood', 4, { gap: 0.09, vol: 0.32, fade: 0.7, rate: 1.4, up: 0.1, x, z }),
    puffer(a, x, z) {
      a.one('crack', { vol: 0.6, rate: 1.8, x, z, rank: 3 });
      run(a, 'air', 6, { after: 0.05, gap: 0.1, vol: 0.4, fade: 0.8, rate: 1.9, up: -0.22, x, z });
    },
    hermit(a, x, z) {
      run(a, 'pin', 6, { gap: 0.045, vol: 0.32, fade: 0.85, rate: 1.5, up: -0.1, x, z });
      a.one('knock', { at: a.now + 0.2, vol: 0.3, rate: 1.7, x, z });
    },
    octopus(a, x, z) {
      run(a, 'spit', 8, { gap: 0.075, vol: 0.4, fade: 0.88, rate: 1.4, up: -0.1, x, z, rank: 2 });
      a.one('slap', { at: a.now + 0.1, vol: 0.5, rate: 0.6, x, z, rank: 2 });
    },
    jelly(a, x, z) {
      a.one('glass', { vol: 0.6, rate: 1.3, x, z, rank: 2 });
      run(a, 'glass', 6, { after: 0.07, gap: 0.06, vol: 0.32, fade: 0.8, rate: 1.7, up: 0.12, x, z });
    },
    conch(a, x, z) {
      a.one('crack', { vol: 0.9, rate: 0.8, x, z, rank: 3 });
      a.one('thump', { vol: 0.9, rate: 0.6, x, z, rank: 3 });
      run(a, 'knock', 8, { after: 0.3, gap: 0.12, vol: 0.5, fade: 0.82, rate: 1, up: 0.09, x, z });
      run(a, 'air', 4, { after: 0.7, gap: 0.3, vol: 0.4, fade: 0.8, rate: 0.9, up: -0.12, x, z });
    },
  },
  struck: {
    gecko: (a, o) => a.one('slap', { ...o, vol: o.vol * 0.6, rate: 1.7 }),
    coconut: (a, o) => tock(a, o, 0.8),
    husk: (a, o) => tock(a, o, 1.2),
    puffer: (a, o) => a.one('thump', { ...o, rate: 1.9 }),
    hermit: (a, o) => a.one('knock', { ...o, rate: 1.6 }),
    octopus: (a, o) => a.one('slap', { ...o, vol: o.vol * 0.7, rate: 0.75 }),
    jelly: (a, o) => a.one('glass', { ...o, rate: 0.75 }),
    conch: (a, o) => a.one('knock', { ...o, vol: o.vol * 1.2, rate: 0.75 }),
  },
  events: {
    /** The tongue: out, and back with something on it. */
    geckolick(a, { x, z }) {
      a.one('zip', { vol: 0.24, rate: 2.2, hold: 0.07, x, z, rank: 2 });
      a.one('spit', { at: a.now + 0.07, vol: 0.4, rate: 1.7, x, z, rank: 2 });
    },
    geckoflung(a, { x, z }) {
      a.one('whip', { vol: 0.5, rate: 1.4, x, z, rank: 2 });
      run(a, 'spit', 3, { after: 0.1, gap: 0.08, vol: 0.26, rate: 1.9, up: -0.2, x, z });
    },
    cococrack(a, { x, z, left }) {
      a.one('crack', { vol: 0.55, rate: 1.5 - 0.2 * (2 - left), x, z, rank: 3 });
      a.one('biteWood', { vol: 0.6, rate: 0.7, x, z, rank: 2 });
    },
    /** Clop. */
    bowlcap(a, { x, z }) {
      a.one('biteWood', { vol: 0.75, rate: 0.62, x, z, rank: 3 });
      a.one('thump', { vol: 0.35, rate: 1.3, x, z, rank: 2 });
    },
    hermitout(a, { x, z }) {
      a.one('spit', { vol: 0.55, rate: 0.8, x, z, rank: 3 });
      run(a, 'pin', 6, { after: 0.16, gap: 0.04, vol: 0.22, rate: 1.6, x, z });
    },
    hermithome(a, { x, z }) {
      a.one('knock', { vol: 0.42, rate: 1.7, x, z, rank: 2 });
      a.one('spit', { at: a.now + 0.05, vol: 0.3, rate: 0.6, x, z });
    },
    pufferboing: (a, { x, z }) => a.one('thump', { vol: 0.45, rate: 1.8, x, z, rank: 2 }),
    pufferjump(a, { x, z }) {
      a.one('thump', { vol: 0.5, rate: 1.4, ...tell(x, z) });
      puff(a, x, z, 0.4, 1.4, { lane: 'tell' });
      // How long till it is down: a whistle, falling.
      run(a, 'glass', 5, { after: 0.12, gap: 0.12, vol: 0.07, rate: 2, up: -0.14, ...tell(x, z, 1) });
    },
    /** Pop. And then the sound of somebody not looking back. */
    /** The water going out, and then the whole width of it coming back. */
    conchtide(a, { x }) {
      for (let i = 0; i < 5; i++)
        a.one('air', {
          at: a.now + i * 0.22,
          vol: 0.16 + 0.09 * i,
          rate: 1.1 - i * 0.12,
          ...tell(x * (1 - i * 0.2), 0, 3),
        });
      for (let i = 0; i < 6; i++)
        a.one('air', {
          at: a.now + 1.2 + i * 0.3,
          vol: 0.6 - i * 0.06,
          rate: 0.5 + 0.05 * (i % 2),
          ...tell(x * (1 - i * 0.35), 0, 3),
        });
      a.one('thump', { at: a.now + 1.2, vol: 0.6, rate: 0.5, ...tell(x, 0, 3) });
      a.mixer.clear(600, 0.6, 8, 2);
    },
    geckowhole(a, { x, z }) {
      a.one('thup', { vol: 0.6, rate: 1.6, x, z, rank: 3 });
      run(a, 'spit', 3, { after: 0.08, gap: 0.06, vol: 0.34, rate: 1.7, up: 0.25, x, z, rank: 2 });
    },
    geckotail(a, { x, z }) {
      a.one('crack', { vol: 0.7, rate: 1.4, x, z, rank: 3 });
      run(a, 'spit', 5, { after: 0.06, gap: 0.05, vol: 0.4, rate: 1.4, up: 0.25, x, z, rank: 2 });
      a.score.stir(0.3);
    },
    /** Out comes the stopper: the rude noise is the whole point of a balloon. */
    pufferpop(a, { x, z }) {
      a.one('crack', { vol: 0.4, rate: 2, x, z, rank: 3 });
      run(a, 'spit', 13, { after: 0.04, gap: 0.075, vol: 0.4, fade: 0.93, rate: 1.9, up: -0.1, x, z, rank: 2 });
      run(a, 'air', 5, { gap: 0.2, vol: 0.42, fade: 0.8, rate: 1.8, up: -0.2, x, z, rank: 2 });
      a.score.stir(0.3);
    },
    /** One long raspberry, and it means it. */
    pufferjet(a, { x, z }) {
      a.one('thump', { vol: 0.5, rate: 1.7, ...tell(x, z, 3) });
      run(a, 'spit', 11, { gap: 0.05, vol: 0.46, fade: 0.95, rate: 0.9, up: 0.05, ...tell(x, z, 3) });
      a.one('air', { vol: 0.5, rate: 1.3, ...tell(x, z) });
    },
    pufferflat(a, { x, z }) {
      a.one('slap', { vol: 0.35, rate: 0.6, x, z, rank: 2 });
      puff(a, x, z, 0.3, 0.6);
    },
    octopeep(a, { x, z }) {
      run(a, 'spit', 3, { gap: 0.13, vol: 0.3, rate: 0.6, up: 0.14, ...tell(x, z) });
    },
    octohop(a, { x, z }) {
      a.one('slap', { vol: 0.4, rate: 0.85, x, z, rank: 2 });
      puff(a, x, z, 0.3, 1.1);
    },
    octoink(a, { x, z }) {
      a.one('spit', { vol: 0.8, rate: 0.55, ...tell(x, z, 3) });
      a.one('air', { vol: 0.3, rate: 1.6, ...tell(x, z) });
      a.mixer.clear(1000, 0.2, 8, 2);
    },
    octograb(a, { x, z }) {
      a.one('spit', { vol: 0.5, rate: 0.7, ...tell(x, z) });
      run(a, 'creak', 4, { after: 0.12, gap: 0.3, vol: 0.32, rate: 0.7, up: 0.2, ...tell(x, z) });
    },
    /** Eight suckers, one after another. */
    octoslip(a, { x, z }) {
      run(a, 'spit', 8, { gap: 0.04, vol: 0.42, rate: 1, up: 0.12, x, z, rank: 2 });
    },
    octoboing: (a, { x, z }) => a.one('slap', { vol: 0.4, rate: 0.8, x, z, rank: 2 }),
    inksplat(a, { x, z }) {
      a.one('slap', { vol: 0.55, rate: 0.55, x, z, rank: 2 });
      a.one('spit', { vol: 0.4, rate: 0.5, x, z });
    },
    jellylive(a, { x, z }) {
      a.one('spang', { vol: 0.5, rate: 1.5, hold: 0.25, ...tell(x, z, 3) });
      run(a, 'shear', 4, { after: 0.05, gap: 0.09, vol: 0.2, rate: 1.7, hold: 0.06, ...tell(x, z) });
    },
    jellyspark: (a, { x, z }) => a.one('spang', { vol: 0.4, rate: 2, hold: 0.1, x, z, rank: 2 }),
    jellyearth(a, { x, z }) {
      a.one('spang', { vol: 0.45, rate: 1.1, hold: 0.16, x, z, rank: 2 });
      a.one('thump', { vol: 0.3, rate: 1.4, x, z });
    },
    jellysting(a, { x, z }) {
      a.one('spang', { vol: 0.6, rate: 1.2, hold: 0.2, ...tell(x, z, 3) });
      a.one('glass', { vol: 0.4, rate: 1.6, ...tell(x, z) });
      a.mixer.clear(1800, 0.2, 8, 2);
    },
    /** A horn: the winding for the note, the bowed string under it, and all that wind. */
    conchblow(a, { x, z, small }) {
      const loud = tell(x, z, 3),
        k = small ? 1.9 : 1;
      a.one('air', { ...loud, vol: small ? 0.4 : 0.7, rate: 0.6 * k });
      a.one('shear', { ...loud, vol: small ? 0.3 : 0.5, rate: 0.36 * k, hold: small ? 0.3 : 0.8 });
      a.one('thump', { ...loud, vol: 0.55, rate: 0.6 * k });
      a.mixer.clear(small ? 1400 : 500, 0.4, 8, 2);
      a.score.stir(0.2);
    },
    conchspin(a, { x, z }) {
      a.one('air', { vol: 0.6, rate: 0.8, ...tell(x, z, 3) });
      a.one('gears', { vol: 0.3, rate: 1.4, ...tell(x, z) });
    },
    conchcarom(a, { x, z }) {
      a.one('knock', { vol: 0.65, rate: 0.9, x, z, rank: 2 });
      a.one('biteWood', { vol: 0.35, rate: 0.7, x, z });
    },
    conchcrack(a, { x, z }) {
      a.one('crack', { vol: 0.8, rate: 1, x, z, rank: 3 });
      a.one('knock', { vol: 0.8, rate: 0.6, x, z, rank: 3 });
      a.score.stir(0.4);
    },
    conchbare(a, { x, z }) {
      a.one('crack', { vol: 0.95, rate: 0.75, x, z, rank: 3 });
      run(a, 'glass', 7, { after: 0.06, gap: 0.07, vol: 0.4, fade: 0.85, rate: 0.7, up: 0.13, x, z });
      a.one('spit', { at: a.now + 0.5, vol: 0.5, rate: 0.8, x, z, rank: 3 });
    },
    conchwash(a, { x, z }) {
      puff(a, x, z, 0.24, 0.6);
      a.one('glass', { at: a.now + 0.2, vol: 0.2, rate: 1.2, x, z });
    },
  },
  lasting: {
    gecko(a, f, was, dt) {
      if (f.mode === 'aim' && was !== 'aim') {
        a.mixer.clear(1500, 0.3);
        run(a, 'spit', 3, { gap: 0.13, vol: 0.24, rate: 0.7, up: 0.2, ...tell(f.x, f.z) });
      } else if (f.mode === 'walk' && moving(f) && every(f, 0.11, dt))
        a.one(f.road > 0 ? 'pin' : 'step', {
          vol: 0.08,
          rate: a.vary(0.15) * (f.road > 0 ? 1.8 : 1.5),
          x: f.x,
          z: f.z,
          rank: 0,
        });
    },
    coconut(a, f, was, dt) {
      if (f.mode === 'aim' && was !== 'aim') {
        // Rock, rock, rock, quicker.
        a.mixer.clear(700, 0.5);
        run(a, 'biteWood', 4, { gap: 0.2, vol: 0.28, rate: 0.7, up: 0.12, ...tell(f.x, f.z) });
      } else if (f.mode === 'roll' && every(f, 0.09, dt))
        a.one('thump', { vol: 0.2, rate: a.vary(0.1) * 1.5, x: f.x, z: f.z, lane: 'tell', rank: 1 });
    },
    husk(a, f, was, dt) {
      if (f.mode === 'tip' && was !== 'tip')
        run(a, 'biteWood', 7, { gap: 0.1, vol: 0.2, fade: 0.9, rate: 1.1, up: 0.07, x: f.x, z: f.z });
      else if (f.mode === 'aim' && was !== 'aim') a.one('zip', { vol: 0.3, rate: 1.3, hold: 0.25, ...tell(f.x, f.z) });
      else if (f.mode === 'walk' && every(f, 0.16, dt))
        a.one('air', { vol: 0.07, rate: a.vary(0.06) * 2.2, x: f.x, z: f.z, rank: 0 });
    },
    puffer(a, f, was) {
      if (f.mode === 'aim' && was !== 'aim') {
        // Four lungfuls, and the skin creaking.
        a.mixer.clear(900, 0.6);
        run(a, 'air', 5, { gap: 0.22, vol: 0.2, fade: 1.16, rate: 0.9, up: 0.16, ...tell(f.x, f.z) });
        run(a, 'creak', 4, { after: 0.4, gap: 0.2, vol: 0.16, fade: 1.2, rate: 1.3, up: 0.2, ...tell(f.x, f.z) });
      } else if (f.mode === 'squat' && was !== 'squat') a.one('creak', { vol: 0.3, rate: 1.9, ...tell(f.x, f.z) });
    },
    hermit(a, f, was, dt) {
      if (f.mode === 'aim' && was !== 'aim') {
        a.mixer.clear(1200, 0.4);
        a.one('knock', { vol: 0.3, rate: 1.8, ...tell(f.x, f.z) });
        run(a, 'zip', 4, {
          after: 0.12,
          gap: 0.14,
          vol: 0.2,
          fade: 1.12,
          rate: 0.7,
          up: 0.24,
          hold: 0.12,
          ...tell(f.x, f.z),
        });
      } else if (f.mode === 'slide' && every(f, 0.1, dt))
        a.one('shear', { vol: 0.09, rate: a.vary(0.05) * 0.8, hold: 0.09, x: f.x, z: f.z, lane: 'tell', rank: 1 });
      else if (f.mode === 'walk' && moving(f) && every(f, f.bare ? 0.06 : 0.1, dt))
        a.one('pin', { vol: f.bare ? 0.14 : 0.09, rate: a.vary(0.12) * (f.bare ? 1.9 : 1.3), x: f.x, z: f.z, rank: 0 });
    },
    octopus(a, f, was, dt) {
      if (f.mode === 'aim' && was !== 'aim') {
        a.mixer.clear(700, 0.4);
        run(a, 'air', 3, { gap: 0.2, vol: 0.22, rate: 1.1, up: -0.12, ...tell(f.x, f.z) });
        run(a, 'spit', 4, { after: 0.1, gap: 0.14, vol: 0.16, rate: 0.6, up: 0.1, ...tell(f.x, f.z) });
      } else if (f.mode === 'walk' && every(f, 0.2, dt))
        a.one('spit', { vol: 0.12, rate: a.vary(0.2) * 1.2, x: f.x, z: f.z, rank: 0 });
    },
    jelly(a, f, was, dt) {
      if (f.mode === 'aim' && was !== 'aim') {
        a.mixer.clear(2000, 0.4);
        run(a, 'glass', 6, { gap: 0.13, vol: 0.12, fade: 1.12, rate: 0.9, up: 0.16, ...tell(f.x, f.z) });
      } else if (f.mode === 'walk' && every(f, 1.85, dt))
        a.one('air', { vol: 0.09, rate: 0.7, x: f.x, z: f.z, rank: 0 });
    },
    conch(a, f, was, dt) {
      if (f.mode === 'aim' && was !== 'aim') {
        const k = f.dress === 'hat' ? 1.7 : 1;
        a.mixer.clear(700, 0.7);
        run(a, 'air', 4, { gap: 0.24 / k, vol: 0.22, fade: 1.2, rate: 0.6 * k, up: 0.14, ...tell(f.x, f.z) });
      } else if (f.mode === 'wind' && was !== 'wind') {
        a.mixer.clear(900, 0.7);
        a.one('knock', { vol: 0.5, rate: 1.1, ...tell(f.x, f.z) });
        run(a, 'zip', 5, {
          after: 0.12,
          gap: 0.17,
          vol: 0.24,
          fade: 1.12,
          rate: 0.5,
          up: 0.18,
          hold: 0.16,
          ...tell(f.x, f.z),
        });
      } else if (f.mode === 'spin' && every(f, 0.1, dt))
        a.one('air', { vol: 0.22, rate: a.vary(0.06) * 1.2, x: f.x, z: f.z, lane: 'tell', rank: 1 });
      else if (f.mode === 'pant' && every(f, 0.6, dt)) puff(a, f.x, f.z, 0.2, a.vary(0.1) * 1.1, { rank: 1 });
      else if (f.mode === 'walk' && moving(f) && every(f, f.dress === 'shell' ? 0.14 : 0.07, dt))
        a.one('pin', { vol: 0.13, rate: a.vary(0.12) * (f.dress === 'shell' ? 0.8 : 1.4), x: f.x, z: f.z, rank: 0 });
    },
  },
  /** Slack tuning and no hurry: D, B minor, G, A, and nothing in the tune that isn't on the black notes a semitone away. */
  score: {
    roots: [26, 26, 35, 35, 31, 31, 33, 26],
    run: [50, 57, 62, 66, 64, 62, 57, 59],
    tune: [
      69, 0, 66, 69, 71, 0, 69, 0, 66, 0, 64, 62, 64, 0, 0, 0, 62, 0, 64, 66, 69, 0, 71, 74, 71, 0, 69, 66, 62, 0, 0, 0,
    ],
    tempo: [72, 84, 98, 112],
  },
};
