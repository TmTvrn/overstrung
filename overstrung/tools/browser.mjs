// A little server, a browser with software WebGL, and a list of everything that went wrong.
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const need = createRequire(import.meta.url);
let pw;
try {
  pw = need('playwright');
} catch {
  pw = need(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
}
export const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const TYPE = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};
export async function openGame() {
  const problems = [],
    server = http.createServer((q, r) => {
      let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
      if (f.endsWith('/')) f += 'index.html';
      if (!f.startsWith(ROOT) || !fs.existsSync(f)) {
        r.writeHead(404);
        return r.end();
      }
      r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(r);
    });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/`,
    browsers = [];
  return {
    url,
    problems,
    async open(query = '', { width = 1280, height = 720 } = {}) {
      const b = await pw.chromium.launch({
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
      });
      browsers.push(b);
      const p = await b.newPage({ viewport: { width, height } });
      p.on('pageerror', e => problems.push(e.message));
      p.on('console', m => {
        if (m.type() === 'error') problems.push(m.text());
      });
      p.on('response', r => {
        if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) problems.push(`${r.status()} ${r.url()}`);
      });
      await p.goto(url + query);
      await p.waitForFunction('window.ready', null, { timeout: 90000 });
      return p;
    },
    async close() {
      for (const b of browsers) await b.close();
      server.close();
    },
  };
}
