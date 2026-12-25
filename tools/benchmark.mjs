/* What a frame costs. Run one part at a time, or name several.
   node tools/benchmark.mjs cpu     milliseconds of script a frame, over a whole fight
   node tools/benchmark.mjs heap    rubbish made a frame, and who makes it
   node tools/benchmark.mjs gpu     draw calls, triangles, programs, and software-rendered milliseconds (compare, don't quote)
   node tools/benchmark.mjs warm    shaders compiled after loading has finished: each one is a hitch, so there should be none
   Options: --quality low|medium|high|ultra   --size 1280x720 */
import { TOUR_TICKS } from './tour-limit.mjs';
import { openGame } from './browser.mjs';

const args = process.argv.slice(2);
const opt = (name, otherwise) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : otherwise);
const [width, height] = opt('size', '1280x720').split('x').map(Number);
const quality = opt('quality', 'high');
const parts = args.filter(a => ['cpu', 'heap', 'gpu', 'warm'].includes(a));
const L = await openGame();

async function open() {
  const page = await L.open(`?film&dpr=1&quality=${quality}`, { width, height });
  await page.waitForFunction('window.ready', null, { timeout: 60000 });
  await page.evaluate(() => film.start({ seed: 185 }));
  return page;
}

const run = {
  async cpu(page) {
    const rows = await page.evaluate(limit => {
      const time = { rules: [], view: [], lettering: [] };
      const timed = (list, f) => {
        const t = performance.now();
        f();
        list.push(performance.now() - t);
      };
      for (let i = 0; i < limit && film.W.mode === 'play'; i++) {
        timed(time.rules, () => film.tick());
        const F = film.see();
        timed(time.view, () => film.stage.pose(F, 1 / 60));
        timed(time.lettering, () => film.ui.update(F, 1 / 60));
        film.seen();
      }
      return Object.entries(time).map(([who, a]) => {
        const s = a.slice().sort((x, y) => x - y);
        return [who, a.reduce((x, y) => x + y, 0) / a.length, s[(s.length * 0.99) | 0], s[(s.length * 0.999) | 0]];
      });
    }, TOUR_TICKS);
    console.log('cpu, ms a frame        mean    p99   p99.9');
    for (const [who, ...ms] of rows)
      console.log(`  ${who.padEnd(18)}${ms.map(v => v.toFixed(3).padStart(7)).join('')}`);
  },

  async heap(page) {
    const cdp = await page.context().newCDPSession(page);
    const frames = 900;
    const play = n =>
      page.evaluate(n => {
        for (let i = 0; i < n; i++) {
          film.tick();
          film.pose(1 / 60);
        }
      }, n);
    await play(1500);
    await cdp.send('HeapProfiler.enable');
    await cdp.send('HeapProfiler.collectGarbage');
    await cdp.send('HeapProfiler.startSampling', {
      samplingInterval: 4096,
      includeObjectsCollectedByMajorGC: true,
      includeObjectsCollectedByMinorGC: true,
    });
    await play(frames);
    const { profile } = await cdp.send('HeapProfiler.stopSampling');
    const by = new Map();
    let total = 0;
    (function walk(node) {
      const { url, functionName } = node.callFrame;
      const who = `${url.split('/src/')[1] || url.split('/').at(-1) || '(engine)'} ${functionName || '(top)'}`;
      by.set(who, (by.get(who) || 0) + node.selfSize);
      total += node.selfSize;
      node.children.forEach(walk);
    })(profile.head);
    const kb = v => (v / frames / 1024).toFixed(2);
    console.log(`heap, KB a frame ${kb(total)}`);
    for (const [who, v] of [...by].sort((a, b) => b[1] - a[1]).slice(0, 16))
      console.log(`  ${kb(v).padStart(7)}  ${who}`);
  },

  async gpu(page) {
    const rows = await page.evaluate(limit => {
      const r = film.stage.renderer,
        gl = r.getContext(),
        px = new Uint8Array(4),
        rows = [];
      const done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      r.info.autoReset = false;
      for (let i = 0; i < limit && film.W.mode === 'play'; i++) {
        film.tick();
        film.pose(1 / 60);
        if (i % 1100 !== 700) continue;
        film.show(); // the first look at a scene may compile; the ones after are the cost
        done();
        let best = 1e9;
        for (let k = 0; k < 3; k++) {
          r.info.reset();
          const t = performance.now();
          film.show();
          done();
          best = Math.min(best, performance.now() - t);
        }
        rows.push([(i / 60).toFixed(0), r.info.render.calls, r.info.render.triangles, Math.round(best)]);
      }
      return { rows, programs: r.info.programs.length, ...r.info.memory };
    }, TOUR_TICKS);
    console.log(
      `gpu at ${width}x${height}, ${quality}: ${rows.programs} programs, ${rows.geometries} geometries, ${rows.textures} textures`,
    );
    console.log('   at s   draws   triangles   ms (software)');
    for (const [s, d, t, ms] of rows.rows)
      console.log(`  ${s.padStart(5)}${String(d).padStart(8)}${String(t).padStart(12)}${String(ms).padStart(8)}`);
  },

  async warm(page) {
    const late = await page.evaluate(limit => {
      const r = film.stage.renderer,
        seen = new Set(r.info.programs.map(p => p.cacheKey)),
        late = [];
      const at = r.info.programs.length;
      for (let i = 0; i < limit && film.W.mode === 'play'; i++) {
        film.tick();
        film.pose(1 / 60);
        const news = film.W.events.length && i % 3 === 0;
        if (i % 120 && !news) continue;
        if (i % 40 && i % 120) continue;
        film.show();
        for (const p of r.info.programs)
          if (!seen.has(p.cacheKey)) {
            seen.add(p.cacheKey);
            late.push(`${(i / 60).toFixed(1)} s ${p.name || p.type}`);
          }
      }
      return { at, late };
    }, TOUR_TICKS);
    console.log(`warm: ${late.at} programs after loading, ${late.late.length} compiled in play`);
    for (const l of late.late) console.log(`  ${l}`);
  },
};

for (const part of parts.length ? parts : ['cpu']) {
  const page = await open();
  await run[part](page);
  await page.close();
}
if (L.problems.length) console.log('PROBLEMS', [...new Set(L.problems)]);
await L.close();
