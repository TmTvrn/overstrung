/** What there is to say about a run once it is over. ./menus/results.js prints it. */
import { startOf } from '../shared/tour.js';
import { encoreRecord, roadRecord, tourRecord } from './records.js';
import { TEXT } from './words/index.js';

const words = TEXT.results;
const UNKNOWN = 1; // turns lost, when nobody counted
const upTo = (named, n) => named[Object.keys(named).find(most => n <= most)];

/** `F.tally`, or as much of it as there is. How far down the road is counted over every lap: the stop you fell at isn't one you have
    passed, but you got there. */
function runOf(F) {
  const { time = F.t, score, trapped, parries, best, hurts } = F.tally || {};
  if (F.road) {
    const { lap, stops, stop } = F.road;
    return { stops: lap * stops.length + stop + 1, score, trapped, parries, hurts };
  }
  return { wave: F.encore ? F.wave : undefined, time, score, trapped, parries, best, hurts };
}
/** `level`: the difficulty. `prize`: tonight's medals, and the watch that was kept. */
export function reportOf(F, won, level, records, { cleared, watch }) {
  const run = runOf(F);
  // Checkpoint attempts have their own times and scores.
  const against = F.road
    ? roadRecord(level, F.day)
    : F.encore
      ? encoreRecord(level, F.instrument)
      : tourRecord(level, F.startWave);
  return {
    won,
    run,
    encore: !!F.encore,
    road: F.road,
    day: F.day,
    wave: F.wave,
    instrument: F.instrument,
    passed: cleared,
    trap: watch.trap,
    best: watch.throw,
    ...(F.review ? { before: {}, fresh: [] } : records.add(against, won, run)),
  };
}
/** The one word stamped across it. */
export function verdict({ won, encore, run, wave, instrument = 0, road }) {
  if (road) return upTo(words.travelled, road.lap || !won ? run.stops - (won ? 0 : 1) : run.stops);
  if (encore) return upTo(words.encored, wave);
  return won ? upTo(words.won, run.hurts ?? UNKNOWN) : upTo(words.lost, wave - startOf(instrument));
}
