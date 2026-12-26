// Charms: little brass signs off a page of music. A trap shakes them out of whoever it was; walk over one and it is played.
//   fermata  𝄐  hold: everyone but you stands still
//   dacapo   𝄇  from the top: what comes near you turns round and goes back
//   forte    f   louder: a trap may be far bigger and still ring
//   marcato  >   six lead, struck into the next string you take hold of
//   coda     𝄌  a turn of wire back, or a shield if you have them all
import { keepIn } from '../shared/arena.js';
import { hyp } from '../shared/math.js';
import { isBoss } from '../shared/tour.js';
import { mend } from './combat.js';
import { shoot } from './shots.js';
import { stringOf } from './strings/wire.js';
import { DT, TUNE } from './tuning.js';

export const CHARMS = ['fermata', 'forte', 'marcato', 'dacapo', 'coda'];
export const LASTS = { fermata: 3.2, forte: 12, dacapo: 6 }; // seconds, once played
export const LIFE = 11; // seconds one lies there,
export const GOING = 3; // the last of which it spends saying so
const EVERY = 4; // trapped ones to a charm. Two in one trap always leave one
const REACH = 1.25; // from its middle to yours
const LEANS = 3; // and nearer than this it comes to meet you
const LEAD = 6; // to a marcato
const TURNS = 2.7; // how near a shot has to come before a da capo sends it back
const BACK = 21; // and how fast

/** The largest space that rings. */
export const trapSize = W => TUNE.tuned * (W.playing.forte > 0 ? 1.7 : 1) * (W.fittings.longscale ? 1.6 : 1);

export function stepCharms(W) {
  const { playing } = W;
  for (const name in playing) {
    if (!playing[name]) continue;
    playing[name] = Math.max(0, playing[name] - DT);
    if (!playing[name]) W.events.push({ type: 'charmOver', kind: name, x: W.player.x, z: W.player.z });
  }
  shaken(W);
  for (const c of W.charms) lie(W, c);
  let n = 0;
  for (const c of W.charms) if (!c.gone) W.charms[n++] = c;
  W.charms.length = n;
  if (playing.dacapo > 0) sendBack(W);
  if (W.marcato) strike(W);
}

/** Who has been trapped, and has it shaken anything loose? */
function shaken(W) {
  if (W.mode !== 'play' || W.territory) return;
  let last = null;
  let n = 0;
  for (const e of W.events)
    if (e.type === 'die' && e.by === 'chord' && !isBoss(e.kind)) {
      last = e;
      n++;
    }
  if (!n) return;
  W.owed += n;
  const { plate } = W.fittings;
  if ((W.owed < (plate ? 1 : EVERY) && n < 2) || W.charms.length > (plate ? 2 : 0)) return;
  W.owed = 0;
  const kind = choose(W);
  const a = Math.atan2(W.player.z - last.z, W.player.x - last.x);
  W.charms.push({ id: W.id++, kind, x: last.x, z: last.z, vx: Math.cos(a) * 5, vz: Math.sin(a) * 5, r: 0.6, age: 0 });
  W.events.push({ type: 'charm', kind, x: last.x, z: last.z });
}
/** What a champion leaves behind: wire, or a shield, or if you have all of that, something loud. */
export function gift(W, x, z) {
  if (W.mode !== 'play') return;
  const kind = W.player.hp >= W.player.maxHp && W.shield ? 'forte' : 'coda';
  W.charms.push({ id: W.id++, kind, x, z, vx: 0, vz: 2, r: 0.6, age: 0 });
  W.events.push({ type: 'charm', kind, x, z });
}
/** Each once before any comes again, in an order of its own, passing over what would be wasted. */
function choose(W) {
  const p = W.player;
  const boss = W.enemies.some(f => isBoss(f.kind));
  const wasted = kind => (kind === 'fermata' ? boss : kind === 'coda' && p.hp >= p.maxHp && W.shield);
  if (p.hp <= 2 && W.deck.includes('coda')) return W.deck.splice(W.deck.indexOf('coda'), 1)[0];
  for (let turn = 0; turn < 2; turn++) {
    const open = W.deck.filter(kind => !wasted(kind));
    if (open.length) return W.deck.splice(W.deck.indexOf(open[Math.floor(W.luck() * open.length)]), 1)[0];
    W.deck = CHARMS.slice();
  }
  return 'forte';
}

function lie(W, c) {
  const p = W.player;
  c.age += DT;
  const d = hyp(p.x - c.x, p.z - c.z);
  if (W.mode === 'play' && d < LEANS && c.age > 0.35) {
    const k = (24 * DT * (1.2 - d / LEANS)) / (d || 1);
    c.vx += (p.x - c.x) * k;
    c.vz += (p.z - c.z) * k;
  }
  c.vx *= 1 - 3.2 * DT;
  c.vz *= 1 - 3.2 * DT;
  c.x += c.vx * DT;
  c.z += c.vz * DT;
  keepIn(c);
  if (W.mode === 'play' && d < REACH && c.age > 0.2) return play(W, c);
  if (c.age < LIFE) return;
  c.gone = true;
  W.events.push({ type: 'charmLost', kind: c.kind, x: c.x, z: c.z });
}
function play(W, c) {
  c.gone = true;
  W.tally.score += 50;
  W.tally.charms++;
  if (c.kind in LASTS) W.playing[c.kind] = LASTS[c.kind];
  else if (c.kind === 'marcato') W.marcato = LEAD;
  else if (W.player.hp < W.player.maxHp) mend(W);
  else W.shield = true;
  W.events.push({ type: 'charmPlayed', kind: c.kind, x: c.x, z: c.z });
}

function sendBack(W) {
  const p = W.player;
  for (const q of W.shots) {
    if (q.mine || q.held || q.lies || q.spent || q.riding || hyp(q.x - p.x, q.z - p.z) > TURNS) continue;
    let to = Math.atan2(-q.vz, -q.vx);
    let near = Infinity;
    for (const f of W.enemies) {
      const d = hyp(f.x - q.x, f.z - q.z);
      if (f.ghost || f.dead || d >= near) continue;
      near = d;
      to = Math.atan2(f.z - q.z, f.x - q.x);
    }
    q.vx = Math.cos(to) * BACK;
    q.vz = Math.sin(to) * BACK;
    q.mine = true;
    q.age = 0;
    W.events.push({ type: 'charmTurns', x: q.x, z: q.z, dir: to });
  }
}
/** The next string you take hold of is loaded already. */
function strike(W) {
  const s = stringOf(W, W.player.string);
  if (W.player.mode !== 'hold' || s?.mode !== 'hold') return;
  for (; W.marcato && s.loads < TUNE.hold; W.marcato--) {
    shoot(W, W.player.x, W.player.z, W.player.aim, 0, { held: s.id });
    s.loads++;
  }
  W.marcato = 0;
  W.events.push({ type: 'catch', string: s.id, x: s.bend[0], z: s.bend[1], count: s.loads });
}
