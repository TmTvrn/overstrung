// What an étude is judged by: plain numbers, counted from what each tick says. A piece asks for so much of one and not too much of another
// by name, and what each of them is called on the page is in ui/words/etudes.js.
import { hyp } from '../../shared/math.js';
import { DT } from '../tuning.js';
import { stringOf } from '../strings/wire.js';

const FACTS = {
  time: 0, // seconds
  hurts: 0,
  walked: 0, // units, on foot
  dashes: 0,
  arrows: 0, // ...off a drawn string
  wires: 0, // fired
  traps: 0, // closed on somebody
  chimes: 0, // ...and rung again by hand
  throws: 0, // of anything
  thrown: 0, // how much, in all
  handful: 0, // most in one throw,
  load: 0, // and in the wire just now
  catches: 0,
  bats: 0, // turned back by a wire
  parries: 0, // ...at the last instant
  // who has gone, and how
  downed: 0,
  trapped: 0,
  shot: 0,
  arrowed: 0,
  stray: 0, // not by the arrow
  bowled: 0, // glass, by glass
  banked: 0, // off a wall
  direct: 0, // by a throw that met no wall
  far: 0, // from a long way off
  near: 0, // and from not so far
  spree: 0, // most downed by one throw
  crowd: 0, // most in one trap
  // things only somebody does
  slid: 0, // caught at one end of a wire and thrown from the other
  skipped: 0, // times over the Metronome's arm,
  side: 0, // ...and which side of it you are
  flung: 0,
  popped: 0,
  hatted: 0, // heads that have had a bowl on them,
  hats: 0, // and most at once
  out: 0, // 1: nothing left to throw
  homeless: 0, // most hermits without a shell at once
  lit: 0, // downed by what went through a live wire
  inked: 0,
  flipped: 0, // times an umbrella has gone inside out
  gales: 0,
  tripped: 0,
  trio: 0, // traps with three of your wires round them
  lulled: 0, // how far gone the lion is, in fifths
  lets: 0, // times you let a wire go
  yanked: 0,
  roasted: 0, // hot ones let go at the very last
  nerve: 0, // most seconds one was carried
  answers: 0, // throws that hit somebody
  snags: 0, // times the dice have caught their cord
  burnt: 0, // gone off in your hands
  buzzed: 0, // downed by a throw off a buzzing wire
  plain: 0, // ...and by one off a wire that wasn't
  borrowed: 0, // traps with a side that isn't yours
  missed: 0, // shots that got to the wall behind you
  jolts: 0,
  howls: 0,
  snapped: 0, // icicles, by a wire
  iced: 0, // shut in while they were frozen
  rattled: 0,
  bitten: 0, // wires cracked
  clapped: 0, // mittens, on a wire
  tipped: 0,
  headed: 0, // struck by somebody's head,
  headless: 0, // how many are without one just now,
  bareheaded: 0, // and times that has come to two
  spilled: 0,
  strokes: 0, // of twelve
};
export const createFacts = () => ({ ...FACTS });

/** What each kind of news adds. */
const NEWS = {
  hurt: n => n.hurts++,
  dash(n, e) {
    n.dashes++;
    if (e.arrow) n.arrows++;
  },
  fire: n => n.wires++,
  chord(n, e, W) {
    if (e.cause !== 'close') return n.chimes++;
    n.traps++;
    for (const f of W.enemies) if (f.iced > W.t && e.enemies.includes(f.id)) n.iced++;
    n.crowd = Math.max(n.crowd, e.enemies.length);
    const cell = W.cells[e.cell];
    if (cell?.strings.some(id => stringOf(W, id)?.cable)) n.borrowed++;
    if (cell?.strings.length > 2) n.trio++;
  },
  catch(n, e, W) {
    n.catches++;
    const s = stringOf(W, e.string);
    if (s) s.from = [e.x, e.z];
  },
  loose(n, e, W) {
    n.lets++;
    if (!e.count) return;
    n.throws++;
    n.thrown += e.count;
    n.handful = Math.max(n.handful, e.count);
    const s = stringOf(W, e.string);
    if (s?.from && hyp(e.x - s.from[0], e.z - s.from[1]) > SLIDE) n.slid++;
    for (const q of W.shots)
      if (q.fuse > 0 && q.mine && !q.held && !q.told) {
        q.told = true;
        n.nerve = Math.max(n.nerve, q.fuse);
        if (q.fuse > LATE) n.roasted++;
      }
    if (s?.buzz > 0) for (const { volley } of W.shots) if (volley?.x === e.x) volley.buzz = true;
  },
  twang(n, e) {
    n.bats++;
    if (e.parry) n.parries++;
  },
  die(n, e, W) {
    if (e.by === 'end') return;
    n.downed++;
    if (e.by === 'chord') n.trapped++;
    if (e.by === 'arrow') n.arrowed++;
    else n.stray++;
    if (e.by !== 'shot') return;
    n.shot++;
    const q = struckBy(W, e);
    if (!q) return;
    if (q.heavy) n.bowled++;
    if (q.banked) n.banked++;
    else n.direct++;
    if (hyp(e.x - W.player.x, e.z - W.player.z) > FAR) n.far++;
    else n.near++;
    const { volley } = q;
    if (!volley) return;
    n.spree = Math.max(n.spree, volley.downed || 0);
    if (volley.lit) n.lit++;
    if (volley.buzz) n.buzzed++;
    else n.plain++;
  },
  geckoflung: n => n.flung++,
  pufferpop: n => n.popped++,
  bowlcap: hat,
  jellyspark(n, e, W) {
    for (const q of W.shots) if (q.charged && q.volley) q.volley.lit = true;
  },
  octoink: n => n.inked++,
  kasaFlip: n => n.flipped++,
  fanBlow(n, e, W) {
    if (W.player.mode === 'hold') n.gales++;
  },
  darumaDown(n, e) {
    if (e.tripped) n.tripped++;
  },
  lionNod(n, e) {
    n.lulled = Math.floor(e.drowse * 5 + 0.01);
  },
  jackyank: n => n.yanked++,
  valveburst(n, e) {
    if (e.held) n.burnt++;
  },
  dicesnag: n => n.snags++,
  ampjolt: n => n.jolts++,
  amphowl: n => n.howls++,
  iciclesnap: n => n.snapped++,
  nutrattle: n => n.rattled++,
  nutcrack: n => n.bitten++,
  mittenwire: n => n.clapped++,
  globetip: n => n.tipped++,
  snowmansplat(n, e) {
    if (e.big) n.headed++;
  },
  skatesover: n => n.spilled++,
  cuckoostrike(n, e) {
    if (e.twelve) n.strokes = e.n;
  },
};
const LATE = 2.4; // seconds in the hand, of the 3.4 there are
const SLIDE = 9; // units along the wire, to be a slide
const FAR = 13; // units, as tricks.js has it

/** The shot that has just finished somebody: the nearest of yours to where they were. */
function struckBy(W, e) {
  let best = null;
  let least = 4;
  for (const q of W.shots) {
    if (!q.mine || q.held || q.lies) continue;
    const d = hyp(q.x - e.x, q.z - e.z);
    if (d < least) [best, least] = [q, d];
  }
  return best;
}

function hat(n, e, W) {
  let now = 0;
  for (const f of W.enemies) {
    if (f.id === e.enemy && !f.hatted) {
      f.hatted = true;
      n.hatted++;
    }
    if (f.capped > W.t) now++;
  }
  n.hats = Math.max(n.hats, now);
}

export function count(W, n) {
  const p = W.player;
  n.time += DT;
  if (p.mode !== 'dash') {
    const v = hyp(p.vx, p.vz);
    if (v > 0.3) n.walked += v * DT;
  }
  for (const e of W.events) NEWS[e.type]?.(n, e, W);
  for (const q of W.shots) {
    if (q.volley?.hits && !q.volley.told) {
      q.volley.told = true;
      n.answers++;
    }
    if (q.spent && !q.mine && !q.told) {
      q.told = true;
      n.missed++;
    }
  }
  skip(W, n, p);
  n.load = (p.mode === 'hold' && stringOf(W, p.string)?.loads) || 0;
  let bare = 0;
  for (const f of W.enemies) if (f.bare && !f.dead) bare++;
  n.homeless = Math.max(n.homeless, bare);
  let without = 0;
  for (const f of W.enemies) if (f.head === false && !f.dead) without++;
  if (without > 1 && n.headless < 2) n.bareheaded++;
  n.headless = without;
}

/** Over the Metronome's arm: it was coming, and now it is behind you, and you were off the floor in between. */
function skip(W, n, p) {
  const f = W.enemies[0];
  if (f?.kind !== 'metronome') return;
  const side = Math.sign(Math.atan2(p.z - f.z, p.x - f.x) - f.arm);
  if (side !== n.side && p.mode === 'dash' && !f.resting && side !== Math.sign(f.armV)) n.skipped++;
  n.side = side;
}

/** For a piece with only so many of something to throw: have they all gone? */
export function empty(W, n, ammo) {
  if (!W.shots.some(q => q.ammo === ammo && !q.dead)) n.out = 1;
}
