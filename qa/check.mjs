// Unified verification gate. Exits non-zero on any failure.
//   node qa/check.mjs
// 1. Syntax-checks every script.  2. Loads the game headlessly (?qa=1) and
// requires: all backdrops load, no external/failed requests.  3. Runs every
// capture scenario.  4. Soaks an autoplay bot through all 9 stages and into
// Endless (forcing progress when it stalls), rendering at ~10 Hz and checking
// invariants after every fixed tick.  Any console/page error fails the gate.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { openGame, SHOTS, ROOT } from './lib.mjs';

let failed = false;
const fail = msg => { failed = true; console.log('  FAIL ' + msg); };
const ok = msg => console.log('  ok   ' + msg);

console.log('syntax');
for (const f of fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js'))) {
  try { execFileSync(process.execPath, ['--check', path.join(ROOT, 'js', f)], { stdio: 'pipe' }); ok(f); }
  catch (e) { fail(`${f}\n${e.stderr}`); }
}
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
for (const m of html.matchAll(/<script src="([^"]+)"/g)) if (!fs.existsSync(path.join(ROOT, m[1]))) fail(`index.html references missing ${m[1]}`);

console.log('load');
const game = await openGame();
const { page, log } = game;
const bad = game.images.filter(i => !i.ok);
bad.length ? fail(`backdrops not loaded: ${bad.map(b => b.src).join(', ')}`) : ok(`${game.images.length} backdrops loaded`);

console.log('scenarios');
for (const [file, name] of SHOTS) {
  const t = await page.evaluate(n => QA.run(n), name);
  t.newErrors ? fail(`${name}: ${t.newErrors} new error(s)`) : ok(`${name} (${t.state}, ${t.capturedPct}%)`);
}

console.log('soak');
const t0 = Date.now();
const stats = await page.evaluate(() => QA.soak(40, 14));
ok(`${JSON.stringify(stats)} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
if (stats.reachedLevel < 9) fail(`soak only reached level index ${stats.reachedLevel}`);
if (!stats.bossKills) fail('soak never killed the boss');

const inPage = await page.evaluate(() => ({ errors: QA.errors, violations: QA.violations }));
await game.close();

console.log('totals');
const pageErrors = [...new Set([...log.pageErrors, ...inPage.errors.page])];
const consoleErrors = [...new Set([...log.consoleErrors, ...inPage.errors.console])];
pageErrors.length ? fail(`page errors:\n    ${pageErrors.join('\n    ')}`) : ok('0 page errors');
consoleErrors.length ? fail(`console errors:\n    ${consoleErrors.join('\n    ')}`) : ok('0 console errors');
inPage.violations.length ? fail(`invariant violations:\n    ${inPage.violations.join('\n    ')}`) : ok('0 invariant violations');
log.failedRequests.length ? fail(`failed requests: ${log.failedRequests.join(', ')}`) : ok('0 failed requests');
log.externalRequests.length ? fail(`external requests: ${log.externalRequests.join(', ')}`) : ok('0 external requests');

console.log(failed ? '\nGATE: FAIL' : '\nGATE: PASS');
process.exit(failed ? 1 : 0);
