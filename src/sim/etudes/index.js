// Études: little pieces, each about one thing. A page of its own is all one is (piano.js and the others): who stands where, what is wanted, what
// ends it at once, and what earns the second star and the third. Nothing about the fight is different. This puts everybody in their places, counts
// (facts.js), and says when it is over.
//
//   floor, home     where, and where on it you begin
//   hp              turns of wire you have (3)
//   cast            [{ kind, x, z, at?, ...anything else that is so of it }]; `at`: seconds in, for whoever comes later
//   lying           [{ ammo, x, z }] what is on the floor already
//   goal            [fact, how many]
//   most            { fact: n } more than that, and it is over
//   well, best      the second star and the third: { most: { fact: n }, least: { fact: n } }
//   set(W)          a last touch before it begins; turn(W, facts), one every tick
import { useFloor } from '../../shared/arena.js';
import { createPlayer } from '../player.js';
import { leave } from '../enemies/ukulele/coconut.js';
import { spawnEnemy } from '../enemies/spawn.js';
import { findSpaces } from '../strings/chords.js';
import { DT, LEVELS } from '../tuning.js';
import { count, createFacts } from './facts.js';
import { piano } from './piano.js';
import { ukulele } from './ukulele.js';
import { shamisen } from './shamisen.js';
import { hollow } from './hollow.js';
import { fiddle } from './fiddle.js';

/** By instrument, in order of difficulty. An instrument may be without. */
export const BOOKS = [piano, ukulele, shamisen, hollow, fiddle];
export const ETUDES = BOOKS.flatMap((book, instrument) => book.map((piece, i) => ({ ...piece, instrument, n: i + 1 })));
export const etudeOf = id => ETUDES.find(piece => piece.id === id);

const DROP = 0.45; // seconds: nobody hangs about in the air, or a restart would not be one
const HP = 3;
const LAST_WORD = 0.7; // seconds between the last of them going and it being held against you: something thrown may still be on its way

/** `tries`: how many times running you have begun it. The rules don't care; whoever writes its name up does. */
export function openEtude(W, id, tries = 0) {
  const piece = etudeOf(id);
  W.etude = {
    id,
    piece,
    tries,
    n: createFacts(),
    due: piece.cast.filter(one => one.at).sort((a, b) => a.at - b.at),
    alone: 0, // seconds with nobody left
    why: '', // the fact that ended it
    stars: 0, // a bit for each: 1, 2, 4
    said: false,
  };
  W.instrument = piece.instrument;
  W.area = piece.floor;
  W.finale = !!piece.finale;
  W.rules = { ...LEVELS.true, ...piece.rules, hp: piece.hp || HP };
  W.strings.length = 0;
  useFloor(W.area);
  W.player = createPlayer(W.rules.hp);
  [W.player.x, W.player.z] = piece.home;
  W.cells = findSpaces(W);
  for (const one of piece.cast) if (!one.at) enter(W, one);
  for (const { ammo, x, z, ...more } of piece.lying || []) leave(W, x, z, 0, 0, ammo, { stay: true, ...more });
  piece.set?.(W);
}
function enter(W, { kind, x, z, at, ...more }) {
  const f = spawnEnemy(W, kind, x, z);
  if (f.enter) f.enter = DROP;
  Object.assign(f, more);
  return f;
}

/** Whoever comes later, comes. Instead of the waves. */
export function stepArrivals(W) {
  const E = W.etude;
  if (!E.said) {
    E.said = true;
    W.events.push({ type: 'etude', id: E.id, tries: E.tries, n: E.piece.n });
  }
  while (E.due.length && W.t >= E.due[0].at) enter(W, E.due.shift());
}

const over = ({ most, least }, n) => {
  for (const fact in most) if (n[fact] > most[fact]) return fact;
  for (const fact in least) if (n[fact] < least[fact]) return fact;
  return '';
};

/** After everything else in a tick, and before what is spent is swept away. */
export function judge(W) {
  const E = W.etude;
  if (E.stars || E.why) return;
  const { piece, n } = E;
  const [wanted, many] = piece.goal;
  if (W.mode === 'lost') return void (E.why = 'hp');
  count(W, n);
  piece.turn?.(W, n);
  if (n[wanted] >= many || W.mode === 'won') return win(W, E);
  const broken = piece.most ? over(piece, n) : '';
  if (broken) return lose(W, E, broken);
  E.alone = W.enemies.some(f => !f.dead) || E.due.length ? 0 : E.alone + DT;
  if (E.alone > LAST_WORD) lose(W, E, 'nobody');
}
function win(W, E) {
  const { well, best } = E.piece;
  E.stars = 1 + (over(well, E.n) ? 0 : 2) + (over(best, E.n) ? 0 : 4);
  for (const q of W.shots) if (!q.mine && !q.held && !q.lies) q.dead = true;
  if (W.mode === 'won') return; // a boss has said so already
  W.mode = 'won';
  W.events.push({ type: 'won' });
}
function lose(W, E, why) {
  E.why = why;
  W.mode = 'lost';
  W.events.push({ type: 'lost' });
}
/** Could it still be had, as things stand? For the stars at the head of the page: 0, 1 (the second), 2 (the third). */
export function inReach(E, star) {
  const { most } = star === 1 ? E.piece.well : E.piece.best;
  for (const fact in most) if (E.n[fact] > most[fact]) return false;
  return true;
}
/** What you came to in whichever part of a star you fell short of, or '' if in none. */
export function cameTo(E, star) {
  const { most, least } = star === 1 ? E.piece.well : E.piece.best;
  const fact =
    Object.keys(most || {}).find(fact => E.n[fact] > most[fact]) ||
    Object.keys(least || {}).find(fact => E.n[fact] < least[fact]);
  return fact ? String(+E.n[fact].toFixed(1)) : '';
}
