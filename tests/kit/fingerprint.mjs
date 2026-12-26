/** Plays whole games with the bot and boils everything that happened down to a line. */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createBot } from '../../src/dev/bot/index.js';
import { createWorld, step } from '../../src/sim/index.js';
import { TOUR_TICKS } from '../../tools/tour-limit.mjs';

/** @param games what to play: [options for createWorld, how well] */
export function fingerprint(games, limit = TOUR_TICKS) {
  const print = createHash('sha256');
  let ticks = 0;
  for (const [options, skill] of games) {
    const W = createWorld(options);
    const bot = createBot({ skill, seed: options.seed });
    for (let i = 1; i < limit && (W.mode === 'play' || i % 600); i++) {
      step(W, bot(W));
      ticks++;
      if (i % 6 && !W.events.length) continue;
      const { x, z, hp } = W.player;
      print.update(
        JSON.stringify([
          [
            W.t,
            W.mode,
            x,
            z,
            hp,
            W.area,
            W.finale,
            W.round,
            W.rounds,
            W.percent,
            W.floorBonus,
            W.overdrive,
            W.shield,
            W.tally.score,
          ],
          W.strings.map(s => [s.id, s.mode, s.bend, s.amp]),
          W.shots.map(q => [q.id, q.x, q.z]),
          W.enemies.map(f => [f.id, f.x, f.z, f.hp, f.mode]),
          W.events,
        ]),
      );
    }
  }
  return `${ticks} ${print.digest('hex').slice(0, 24)}`;
}

/** The same as last time? Exact floating-point traces can differ across runtimes, so a machine may have a `<name>-<platform>...txt` of its own:
    `--keep` renews the one in use, `--keep --here` makes one for this machine and leaves the shared one alone. */
export function compare(name, now) {
  const file = more => new URL(`../replay/${name}${more}.txt`, import.meta.url);
  const own = file(`-${process.platform}-${process.arch}-${process.version}`);
  const kept = fs.existsSync(own) || process.argv.includes('--here') ? own : file('');
  if (process.argv.includes('--keep')) fs.writeFileSync(kept, now + '\n');
  const was = fs.readFileSync(kept, 'utf8').trim();
  console.log(now === was ? `ok   the same game, tick for tick  (${now})` : `CHANGED  was ${was}, now ${now}`);
  process.exit(now === was ? 0 : 1);
}
