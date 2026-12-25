/** Compare a fresh start at every encounter with uninterrupted runs of the whole tour.
 * node tools/check-tour.mjs [seeds=12] [skill=.85] [firstSeed=1] [level=true] [--details] [--territory]
 * Level selects the fresh starts. Continuous tours try every difficulty on the same seeds.
 * --territory measures only floor challenges, from the announcement through the last claim.
 * These are bot runs, not estimates of how many people will finish. */
import { createBot } from '../src/dev/bot/index.js';
import { TOUR, BOSS_START, STOP_LENGTH } from '../src/shared/tour.js';
import { createWorld, step, DT } from '../src/sim/index.js';
import { LEVELS } from '../src/sim/tuning.js';

const args = process.argv.slice(2);
const details = args.includes('--details');
const floorsOnly = args.includes('--territory');
const [count = 12, skill = 0.85, first = 1, level = 'true', extra] = args
  .filter(a => a !== '--details' && a !== '--territory')
  .map((a, i) => (i < 3 ? Number(a) : a));
if (
  !Number.isSafeInteger(count) ||
  count < 1 ||
  !(skill >= 0 && skill <= 1) ||
  !Number.isSafeInteger(first) ||
  first < 0 ||
  first + count > 2 ** 32 ||
  !Object.hasOwn(LEVELS, level) ||
  extra !== undefined
)
  throw Error(
    'Usage: node tools/check-tour.mjs [seeds] [skill 0..1] [firstSeed] [gentle|true|fierce] [--details] [--territory]',
  );

const seeds = Array.from({ length: count }, (_, i) => first + i);
const last = BOSS_START + 1;
if (last !== TOUR.length * STOP_LENGTH) throw Error('Tour length and boss offset disagree');
// Bound each encounter separately so a longer tour cannot turn a steady run into a timeout.
const limit = Math.round(180 / DT);

function play(seed, difficulty, start) {
  const fresh = start !== undefined;
  const W = createWorld({ seed, level: difficulty, wave: start });
  const bot = createBot({ seed, skill });
  let frames = 0,
    since = 0,
    name = '',
    territory = false,
    claims = 0,
    bites = 0,
    cuts = 0,
    shotKills = 0;
  let wave = start ?? 0;
  let result;
  while (W.mode === 'play' && frames - since < limit) {
    step(W, bot(W));
    frames++;
    for (const e of W.events) {
      if (e.type === 'wave') {
        if (e.n !== wave + 1 || e.n > last || W.area !== TOUR[Math.floor((e.n - 1) / STOP_LENGTH)].id)
          throw Error(`Unexpected wave ${e.n} in ${W.area} after ${wave}, seed ${seed}`);
        if (floorsOnly && !name && !W.territory) return null;
        // The next announcement confirms the last group and the break both finished.
        if (fresh && name) {
          if (floorsOnly) throw Error(`Advanced past wave ${wave} without its final claim, seed ${seed}`);
          result = 'won';
          break;
        }
        wave = e.n;
        name = e.name;
        since = frames;
        territory = W.territory;
      }
      if (e.type === 'bite') bites++;
      if (e.type === 'cut') cuts++;
      if (e.type === 'claimed') {
        claims++;
        if (floorsOnly && claims === W.rounds) result = 'won';
      }
      if (e.type === 'die' && e.by === 'shot') shotKills++;
    }
    if (result) break;
  }
  if (W.mode === 'won' && wave !== last) throw Error(`Early victory at ${wave}, seed ${seed}`);
  result ??= W.mode === 'play' ? 'timeout' : W.mode;
  const { hurts, trapped, loosed } = W.tally;
  // Count real ticks including hitstop. Fresh times start at the announcement, full tours at input.
  const seconds = (frames - (fresh ? since : 0)) * DT;
  const run = {
    seed,
    difficulty,
    fresh,
    wave,
    name,
    territory,
    result,
    seconds,
    hurts,
    claims,
    bites,
    cuts,
    trapped,
    loosed,
    shotKills,
  };
  if (details) console.log(JSON.stringify(run));
  if (result === 'timeout') {
    process.exitCode = 1;
    console.error(
      'Never ended within 180s',
      run,
      W.enemies.map(f => [f.kind, f.mode, f.hp]),
    );
  }
  return run;
}

function report(label, runs) {
  const wins = runs.filter(r => r.result === 'won');
  const times = wins.map(r => r.seconds).sort((a, b) => a - b);
  const n = times.length;
  const median = n ? ((times[(n - 1) >> 1] + times[n >> 1]) / 2).toFixed(1) : '-';
  const p90 = n ? times[Math.ceil(n * 0.9) - 1].toFixed(1) : '-';
  const sum = key => runs.reduce((s, r) => s + r[key], 0);
  const mean = key => (sum(key) / runs.length).toFixed(2);
  const losses = runs.filter(r => r.result === 'lost');
  const claims = runs[0].fresh && !runs[0].territory ? '-' : sum('claims');
  const values = [
    n,
    losses.length,
    runs.length - losses.length - n,
    median,
    p90,
    mean('hurts'),
    claims,
    ...(floorsOnly ? [mean('bites'), mean('cuts')] : [mean('trapped'), mean('loosed'), mean('shotKills')]),
  ];
  console.log(label.padEnd(26), values.map(v => String(v).padStart(6)).join(' '));
  if (!runs[0].fresh && losses.length) {
    const lost = {};
    for (const r of losses) (lost[r.wave] ??= []).push(r.seed);
    for (const [wave, failed] of Object.entries(lost)) console.log(`  Lost at #${wave} on seeds ${failed.join(', ')}`);
  }
}

console.log(`Seeds ${first}–${first + count - 1}, skill ${skill}, fresh starts on ${level}.`);
console.log(
  floorsOnly
    ? 'Seconds to the final claim on wins. Bites and cuts count wire ends landed and wires snapped per attempt.'
    : 'Seconds for wins include hitstop and breaks. Traps, returned shots and shot kills are means across all attempts.',
);
console.log('Claims count individual rounds won. Hurt is the mean number of hits per attempt.');
console.log(
  'Encounter'.padEnd(26),
  '   won   lost  timed median    p90   hurt claims',
  floorsOnly ? ' bites   cuts' : ' traps  shots shotKO',
);
for (let start = 0; start < last; start++) {
  if (!floorsOnly && start % STOP_LENGTH === 0) console.log(TOUR[start / STOP_LENGTH].name);
  const firstRun = play(seeds[0], level, start);
  if (!firstRun) continue;
  const runs = [firstRun, ...seeds.slice(1).map(seed => play(seed, level, start))];
  report(`  ${start + 1}. ${runs[0].name}`, runs);
}
if (!floorsOnly) {
  console.log('Continuous tours');
  for (const difficulty of Object.keys(LEVELS))
    report(
      '  ' + difficulty,
      seeds.map(seed => play(seed, difficulty)),
    );
}
