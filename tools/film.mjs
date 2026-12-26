/* Films a bot's run at a steady 60 pictures a second, whatever this machine can manage, and scores it.
   node tools/film.mjs <out.mp4> [--seed 7] [--skill .85] [--wave 0] [--title 4] [--from s] [--to s] [--size 1280x720] [--workers 4] [--fps 60] [--stills 3.2,8,...] */
import { instrumentAt } from '../src/shared/tour.js';
import { TOUR_TICKS } from './tour-limit.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { openGame } from './browser.mjs';
import { createWorld, step } from '../src/sim/index.js';
import { createBot } from '../src/dev/bot/index.js';
const A = process.argv.slice(2),
  out = path.resolve(A[0]),
  opt = (k, d) => (A.includes(`--${k}`) ? A[A.indexOf(`--${k}`) + 1] : d),
  num = (k, d) => Number(opt(k, d));
const seed = num('seed', 7),
  skill = num('skill', 0.85),
  wave = num('wave', 0),
  fps = num('fps', 60),
  every = 60 / fps,
  title = Math.round(num('title', 0) * 60),
  workers = num('workers', 4),
  [width, height] = opt('size', '1280x720').split('x').map(Number),
  stills = opt('stills', '')
    .split(',')
    .filter(Boolean)
    .map(s => Math.round(s * 60));
// Play it once in the dark to learn how long it runs.
const W = createWorld({ seed, wave }),
  bot = createBot({ skill, seed });
let n = 0,
  tail = 0;
const tailTicks = Math.round(60 * num('tail', 6.5));
if (!Number.isSafeInteger(tailTicks) || tailTicks < 0) throw Error('Expected nonnegative --tail seconds');
while (W.mode === 'play' || tail < tailTicks) {
  if (W.mode === 'play' && n >= TOUR_TICKS) throw Error(`Bot stalled at wave ${W.wave}, seed ${seed}`);
  step(W, bot(W));
  n++;
  if (W.mode !== 'play') tail++;
}
const from = Math.round(num('from', 0) * 60),
  total = Math.min(title + n, Math.round(num('to', 1e6) * 60));
console.log(
  `${W.mode} after ${(n / 60 - tail / 60).toFixed(1)} s with ${W.player.hp} left; filming ${((total - from) / 60).toFixed(1)} s`,
);
const dir = fs.mkdtempSync(path.join(path.dirname(out), 'film-')),
  L = await openGame();
let done = 0;
const t0 = Date.now();
const want = i => (stills.length ? stills.includes(i) : i >= from && i % every === 0),
  list = Array.from({ length: total }, (_, i) => i).filter(want),
  crew = Math.min(workers, list.length);
await Promise.all(
  Array.from({ length: crew }, async (_, k) => {
    const p = await L.open(`?film&instrument=${instrumentAt(wave + 1)}`, { width, height });
    await p.evaluate(o => film.start(o), { seed, skill, wave, title: title > 0 });
    let at = 0;
    for (let j = k; j < list.length; j += crew) {
      await p.evaluate(
        async ([a, b, cut, o, every]) => {
          for (let i = a; i <= b; i++) {
            if (cut && i === cut) await film.start(o);
            film.tick();
            if (i % every === every - 1 || i === b) film.pose(every / 60);
          }
          film.show();
        },
        [at, list[j], title, { seed, skill, wave }, every],
      );
      at = list[j] + 1;
      fs.writeFileSync(
        path.join(dir, `${String(stills.length ? list[j] : j).padStart(5, '0')}.jpg`),
        await p.screenshot({ type: 'jpeg', quality: 94 }),
      );
      if (++done % 200 === 0) console.log(done, '/', list.length, `${((Date.now() - t0) / done).toFixed(0)} ms each`);
    }
  }),
);
await L.close();
if (L.problems.length) console.log('PROBLEMS', [...new Set(L.problems)]);
if (stills.length) {
  fs.rmSync(out.replace(/\.\w+$/, ''), { recursive: true, force: true });
  fs.renameSync(dir, out.replace(/\.\w+$/, ''));
  console.log('stills in', out.replace(/\.\w+$/, ''));
  process.exit();
}
const args = ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(dir, '%05d.jpg')];
const wav = opt('sound', '');
if (wav) args.push('-ss', String(from / 60), '-i', wav, '-c:a', 'aac', '-b:a', '192k', '-shortest');
execFileSync('ffmpeg', [
  ...args,
  '-c:v',
  'libx264',
  '-crf',
  '18',
  '-preset',
  'medium',
  '-pix_fmt',
  'yuv420p',
  '-movflags',
  '+faststart',
  out,
]);
fs.rmSync(dir, { recursive: true });
console.log(
  'made',
  out,
  (fs.statSync(out).size / 1e6).toFixed(1) + ' MB',
  `${((Date.now() - t0) / 60000).toFixed(1)} min`,
);
