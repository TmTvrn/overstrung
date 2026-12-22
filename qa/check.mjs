// The gate. Fails on any console or page error, missing asset, outside
// request, or broken invariant.   node qa/check.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { lab, SCENES, ROOT } from './lib.mjs';

for (const f of fs.readdirSync(path.join(ROOT, 'js'))) execFileSync(process.execPath, ['--check', path.join(ROOT, 'js', f)], { stdio: 'inherit' });
const L = await lab(), faults = [], totals = {};
const collect = async p => { const r = await p.evaluate(() => ({ e: QA.errors, f: QA.faults })); faults.push(...r.f); L.problems.push(...r.e); };
await Promise.all([
  (async () => { const p = await L.open(); for (const s of SCENES) await p.evaluate(n => QA.show(n), s); await collect(p); })(),
  ...[[0, 4], [5, 8], [9, 13]].map(async ([a, b]) => {
    const p = await L.open({ width: 800, height: 600 }), s = await p.evaluate(([a, b]) => QA.soak(a, b), [a, b]);
    if (s.clears !== b - a + 1) faults.push(`lands ${a + 1}–${b + 1}: only ${s.clears} cleared`);
    for (const k in s) totals[k] = (totals[k] || 0) + s[k]; await collect(p);
  }),
]);
await L.close();
const bad = [...new Set([...L.problems, ...faults])];
console.log(`${SCENES.length} scenes; bot over 14 lands: ${JSON.stringify(totals)}`);
console.log(bad.length ? `FAIL\n  ${bad.join('\n  ')}` : 'PASS');
process.exit(bad.length ? 1 : 0);
