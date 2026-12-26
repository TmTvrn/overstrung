// What each floor does. Every stop of the tour has one thing of its own that the place itself gets up to, whoever happens to be fighting there: a
// key goes down, the surf comes in, a spotlight looks round for somebody. It is never a hurt with a fence round it: each of them does something to
// your wire, your traps or your throws, and to them as much as to you.
// They all keep the same manners. The place is quiet; then it says that something is coming, for a clear second at least; then it happens; then it is
// quiet again. The first time you come to a stop it shows itself on an empty floor before anybody lands, and all through that first encounter it
// shoves you and does no harm. A floor being divided keeps still, and so does the road between two stops.
//
// All of it is in W.place, for whoever draws it or plays the sound:
//   id      whose floor this is                      mode    'quiet', 'tell' or 'on'
//   t       seconds of that                          k       0..1 through the warning, and then through what it warned of
//   times   how often it has happened here           gentle  it does you no harm yet
//   x, z    where, and the rest is each one's own: see its file.
// It speaks in four events, with `place` for whose: placetell, placeon, placehit (it has hold of somebody) and placeoff.
import { STOP_LENGTH } from '../../shared/tour.js';
import { DT } from '../tuning.js';
import { atCrossroads } from '../road/index.js';
import { bouts } from './bouts.js';
import { velvet } from './case.js';
import { concert } from './concert.js';
import { cutaway } from './cutaway.js';
import { drum } from './drum.js';
import { hammers } from './hammers.js';
import { keys } from './keys.js';
import { koa } from './koa.js';
import { path } from './path.js';
import { pedals } from './pedals.js';
import { pegs } from './pegs.js';
import { plectrum } from './plectrum.js';
import { scroll } from './scroll.js';
import { shag } from './shag.js';
import { soundboard } from './soundboard.js';
import { soundhole } from './soundhole.js';
import { trapeze } from './trapeze.js';

/** By stop. What one is:
      tell      seconds of warning, before the level has had its say; never under one
      on        seconds it lasts, at most
      rest      seconds of quiet between two of them, from and to
      shows     it does its turn before the first encounter, on an empty floor
      init(P)   what it keeps besides the above
      pick(W, P)     where, or which. False: nothing worth doing, ask again soon
      warns(W, P)    every tick of the warning
      begins(W, P)   the first tick of it
      runs(W, P)     every tick of it. True when it has finished early
      ends(W, P)     and the last; also if it is cut short */
export const PLACES = {
  soundboard,
  hammers,
  keys,
  pedals,
  concert,
  koa,
  pegs,
  soundhole,
  drum,
  plectrum,
  path,
  cutaway,
  trapeze,
  shag,
  bouts,
  scroll,
  case: velvet,
};

const FIRST = [3.5, 5.5]; // seconds into an encounter before anything stirs
const AGAIN = 0.8; // seconds before it asks again, if there was nothing for it to do

/** A new floor, and nothing has happened on it yet. */
export function openPlace(W) {
  const P = {
    id: W.area,
    mode: 'quiet',
    t: 0,
    k: 0,
    wait: W.odds(FIRST[0], FIRST[1]),
    times: 0,
    gentle: true,
    shown: false,
    x: 0,
    z: 0,
    you: 0, // seconds you are out of sight, under it
  };
  PLACES[W.area].init?.(P);
  W.place = P;
}

/** Which encounter of its stop this is, from 1. An encore is for people who know their way about. */
function encounter(W) {
  if (W.encore) return 2;
  if (W.road) return W.place.times ? 2 : 1;
  return ((Math.max(1, W.wave) - 1) % STOP_LENGTH) + 1;
}
/** The boss of a stop has enough to say for itself. */
const PATIENCE = 1.25;

export function stepPlaces(W) {
  if (W.place.id !== W.area) openPlace(W);
  const P = W.place;
  const what = PLACES[P.id];
  if (W.playing.fermata) return; // held, like everybody else
  if (W.mode !== 'play' || W.territory || (W.road && !W.enemies.length && W.script.fresh && atCrossroads(W)))
    return hush(W, P, what);
  P.gentle = encounter(W) === 1;
  what.always?.(W, P);
  P.t += DT;
  if (P.mode === 'quiet') return wait(W, P, what);
  if (P.mode === 'tell') {
    P.k = Math.min(1, P.t / P.long);
    what.warns?.(W, P);
    if (P.k < 1) return;
    turn(W, P, 'on', 'placeon');
    P.long = what.on;
    what.begins?.(W, P);
    return;
  }
  P.k = Math.min(1, P.t / P.long);
  if (what.runs(W, P) || P.k >= 1) settle(W, P, what);
}

function wait(W, P, what) {
  if (what.shows && !P.shown && encounter(W) === 1 && !W.road && callsNow(W)) {
    // Up go the lights, and before anybody comes the floor does its turn.
    P.shown = true;
    W.script.wait = Math.max(1, what.tell) + (what.shows === true ? what.on : what.shows) + 0.3;
    return warn(W, P, what);
  }
  const here = W.enemies.some(f => !f.dead && !(f.enter > 0));
  if (!here || (P.wait -= DT) > 0) return;
  warn(W, P, what);
}
/** The name of the first encounter has just gone up, and nobody has landed. */
const callsNow = W => W.wave > 0 && !W.enemies.length && !W.script.fresh && W.script.group === 0;

function warn(W, P, what) {
  if (what.pick && what.pick(W, P) === false) {
    P.wait = AGAIN;
    return;
  }
  P.long = Math.max(1, what.tell * W.rules.tell);
  turn(W, P, 'tell', 'placetell');
}
function turn(W, P, mode, says) {
  P.mode = mode;
  P.t = P.k = 0;
  W.events.push({ type: says, place: P.id, x: P.x, z: P.z, long: P.long });
}
function settle(W, P, what) {
  what.ends?.(W, P);
  P.times++;
  P.long = 0;
  turn(W, P, 'quiet', 'placeoff');
  P.wait = W.odds(what.rest[0], what.rest[1]) * (W.finale ? PATIENCE : 1);
}
/** Whatever it was in the middle of, that is enough. */
function hush(W, P, what) {
  what.always?.(W, P, true);
  if (P.mode === 'quiet') return;
  what.ends?.(W, P);
  P.long = 0;
  turn(W, P, 'quiet', 'placeoff');
  P.wait = W.odds(FIRST[0], FIRST[1]);
}
