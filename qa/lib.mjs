// Shared helpers for the headless QA scripts: a tiny static server and a
// Chromium page wired to collect console errors, page errors and any
// request that tries to leave localhost.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon',
};

export function serve(root = ROOT) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = path.join(root, url === '/' ? 'index.html' : url);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => {
    resolve({ url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() });
  }));
}

export async function openGame({ width = 1200, height = 900, query = '?qa=1' } = {}) {
  const { chromium } = require('playwright');
  const srv = await serve();
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const log = { consoleErrors: [], pageErrors: [], failedRequests: [], externalRequests: [], bytes: 0 };
  page.on('console', m => { if (m.type() === 'error') log.consoleErrors.push(m.text()); });
  page.on('pageerror', e => log.pageErrors.push(String(e && e.message || e)));
  page.on('requestfailed', r => { if (!r.url().startsWith(srv.url)) return; log.failedRequests.push(r.url().replace(srv.url, '')); });
  page.on('response', async r => { if (r.status() >= 400) log.failedRequests.push(`${r.status()} ${r.url().replace(srv.url, '')}`); try { const b = await r.body(); log.bytes += b.length; } catch { } });
  await page.route('**/*', route => {
    const u = route.request().url();
    if (u.startsWith(srv.url) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue();
    log.externalRequests.push(u); return route.abort();
  });
  await page.goto(srv.url + '/' + query, { waitUntil: 'load' });
  const images = await page.evaluate(() => QA.ready());
  return { page, browser, log, images, close: async () => { await browser.close(); srv.close(); } };
}

export const SHOTS = [
  ['00_title', 'title'],
  ['01_stage_intro', 'intro'],
  ['02_wall_build', 'build'],
  ['03_capture_burst', 'capture'],
  ['04_volatile_fuse', 'fuse'],
  ['05_volatile_detonation', 'detonation'],
  ['06_boss_phase1', 'bossPhase1'],
  ['07_boss_windup', 'bossWindup'],
  ['08_boss_volley', 'bossVolley'],
  ['09_boss_defeat', 'bossDefeat'],
  ['10_final_clear', 'finalClear'],
];
