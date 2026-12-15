// Capture the numbered screenshot suite plus telemetry.json.
//   node qa/capture.mjs [outDir]       (default: qa/out/latest)
import fs from 'node:fs';
import path from 'node:path';
import { openGame, SHOTS, ROOT } from './lib.mjs';

const out = path.resolve(ROOT, process.argv[2] || 'qa/out/latest');
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) if (/\.(png|json)$/.test(f)) fs.unlinkSync(path.join(out, f));

const game = await openGame();
const { page, log } = game;
const scenarios = {};
for (const [file, name] of SHOTS) {
  const t = await page.evaluate(n => QA.run(n), name);
  await page.screenshot({ path: path.join(out, file + '.png') });
  scenarios[file] = t;
  console.log(`${file.padEnd(24)} state=${t.state.padEnd(8)} newErrors=${t.newErrors}`);
}
const perf = await page.evaluate(() => QA.perf());

// Run the real requestAnimationFrame loop for three seconds as a live check.
const live = await page.evaluate(() => QA.live());
const inPage = await page.evaluate(() => ({ errors: QA.errors, violations: QA.violations }));
await game.close();

const telemetry = {
  generatedAt: new Date().toISOString(),
  viewport: '1200x900 @1x, headless Chromium (software canvas)',
  note: 'Each scenario is driven by a seeded fixed-timestep simulation (?qa=1). Screenshot NN pairs with scenarios[NN].',
  images: game.images,
  scenarios,
  perf: { offline: perf, liveLoop: live, note: 'liveLoop = real requestAnimationFrame frames in headless Chromium with a bot firing walls; offline = amortized cost of back-to-back renders.' },
  totals: {
    consoleErrors: log.consoleErrors.length, pageErrors: log.pageErrors.length + inPage.errors.page.length,
    invariantViolations: inPage.violations.length, failedRequests: log.failedRequests.length,
    externalRequests: log.externalRequests.length, bytesTransferred: log.bytes,
  },
  consoleErrors: [...new Set([...log.consoleErrors, ...inPage.errors.console])],
  pageErrors: [...new Set([...log.pageErrors, ...inPage.errors.page])],
  invariantViolations: inPage.violations,
  failedRequests: log.failedRequests,
  externalRequests: log.externalRequests,
};
fs.writeFileSync(path.join(out, 'telemetry.json'), JSON.stringify(telemetry, null, 2));
console.log('totals', JSON.stringify(telemetry.totals), 'perf', JSON.stringify(perf), 'live', JSON.stringify(live));
console.log('wrote', out);
