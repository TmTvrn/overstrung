// Screenshots of every scene.   node qa/capture.mjs [outDir] [scene…]
import fs from 'node:fs';
import path from 'node:path';
import { lab, SCENES, ROOT } from './lib.mjs';

const [dir = 'qa/out/latest', ...only] = process.argv.slice(2), out = path.resolve(ROOT, dir), list = only.length ? only : SCENES;
fs.mkdirSync(out, { recursive: true });
const L = await lab();
// a few pages side by side; each scene is seeded, so order doesn't matter
await Promise.all([0, 1, 2].map(async k => {
  const page = await L.open();
  for (let i = k; i < list.length; i += 3) {
    const r = await page.evaluate(n => QA.show(n), list[i]); if (r.errors) L.problems.push(`${list[i]}: ${r.errors} error(s)`);
    await page.waitForTimeout(80);
    await page.screenshot({ path: path.join(out, `${String(SCENES.indexOf(list[i])).padStart(2, '0')}_${list[i]}.png`) });
  }
}));
await L.close();
console.log(L.problems.length ? L.problems.join('\n') : `${list.length} scenes, no problems → ${out}`);
