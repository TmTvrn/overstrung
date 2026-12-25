/* How the game plays, in numbers, by letting the bot play it. For comparing one set of rules with another; it is not a person.
   node tools/measure-play.mjs [games=60] [skill=0.85] [habit,habit]     habits named are switched off: corner, arrow, catch... */
import { TOUR_TICKS } from './tour-limit.mjs';
import { createWorld, step } from '../src/sim/index.js';
import { createBot } from '../src/dev/bot/index.js';

const [games = 60, skill = 0.85, off = ''] = process.argv.slice(2);
const N = +games;
const habits = {};
for (const h of off.split(',')) if (h) habits[h] = false;
const add = (o, k, n = 1) => (o[k] = (o[k] || 0) + n);
const median = a => (a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : 0);
const got = { waves: {}, phases: {}, harm: {}, deaths: {}, hurts: {}, chords: {}, first: [], time: [], events: {} };
const lostAt = {};
let won = 0;
for (let seed = 1; seed <= N; seed++) {
  const W = createWorld({ seed });
  const bot = createBot({ skill: +skill, seed, habits });
  let wave = '';
  let since = 0;
  let phase = 0;
  let phaseAt = 0;
  let first = 0;
  for (let i = 0; W.mode === 'play' && i < TOUR_TICKS; i++) {
    const kinds = new Map(W.enemies.map(f => [f.id, f.kind]));
    const threat = W.shots.filter(q => !q.mine && !q.held);
    step(W, bot(W));
    const endWave = () => wave && (got.waves[wave] ??= []).push(W.t - since);
    const endPhase = () => phase && (got.phases[phase] ??= []).push(W.t - phaseAt);
    for (const e of W.events) {
      add(got.events, e.type);
      if (e.type === 'wave') {
        endWave();
        [wave, since] = [e.name, W.t];
        if (e.name === 'The Metronome') [phase, phaseAt] = [1, W.t];
      } else if (e.type === 'phase') {
        endPhase();
        [phase, phaseAt] = [e.n, W.t];
      } else if (e.type === 'won') {
        endWave();
        endPhase();
      } else if (e.type === 'hit') add((got.harm[kinds.get(e.enemy)] ??= {}), e.by, e.dmg);
      else if (e.type === 'die') add((got.deaths[e.kind] ??= {}), e.by);
      else if (e.type === 'chord') {
        add(got.chords, e.cause || 'any');
        first ||= W.t;
      } else if (e.type === 'hurt') {
        const q = threat.find(q => q.dead);
        add(got.hurts, `${wave}: ${q?.from ? kinds.get(q.from) || 'gone' : 'body or rod'}`);
      }
    }
  }
  if (W.mode === 'won') {
    won++;
    got.time.push(W.t);
  } else add(lostAt, W.mode === 'lost' ? wave : `${wave} (never ended)`);
  got.first.push(first);
}
const each = (o, f) =>
  Object.entries(o)
    .map(([k, v]) => `${k} ${f(v)}`)
    .join('   ');
const seconds = a => `${median(a).toFixed(1)}s`;
const share = o => {
  const all = Object.values(o).reduce((a, b) => a + b, 0);
  return `{${each(o, n => `${Math.round((n / all) * 100)}%`)}}`;
};
const mean = n => (n / N).toFixed(2);
console.log(`won ${won}/${N}, median ${seconds(got.time)}; lost at: ${each(lostAt, n => n)}`);
console.log(`waves     ${each(got.waves, seconds)}`);
console.log(`phases    ${each(got.phases, seconds)}`);
console.log(`deaths by ${each(got.deaths, share)}`);
console.log(`harm by   ${each(got.harm, share)}`);
console.log(`a game    chords ${each(got.chords, mean)}   first at ${seconds(got.first)}`);
console.log(`          ${each(got.events, mean)}`);
console.log(`hurts     ${each(got.hurts, mean)}`);
