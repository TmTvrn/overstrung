// A tiny static server and a Chromium page that records everything that goes wrong.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };

export async function lab() {
  const server = http.createServer((req, res) => {
    const file = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch(), problems = [];
  return {
    problems, base, browser,
    async open({ width = 1200, height = 900, scale = 1, query = '?qa=1', ...ctx } = {}) {
      const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, ...ctx })).newPage();
      page.on('console', m => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
      page.on('pageerror', e => problems.push(`page: ${e.message}`));
      page.on('response', r => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
      await page.route('**/*', r => { const u = r.request().url(); if (u.startsWith(base) || u.startsWith('data:')) return r.continue(); problems.push(`external request: ${u}`); return r.abort(); });
      await page.goto(base + '/' + query, { waitUntil: 'load' });
      if (query.includes('qa=1')) { const a = await page.evaluate(() => QA.ready()); if (!a.fonts || a.paintings.includes(false)) problems.push(`assets missing: ${JSON.stringify(a)}`); }
      return page;
    },
    async close() { await browser.close(); server.close(); },
  };
}
export const SCENES = ['title', 'glimpse', 'meet', 'lesson', 'build', 'capture', 'broken', 'fuse', 'blast', 'warden', 'rage', 'volley', 'fall', 'clear', 'over', 'paused', 'victory'];
