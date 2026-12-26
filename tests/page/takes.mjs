// Defaults to the public CC0 files. Two arguments select a local pair instead.
import assert from 'node:assert/strict';
import { openGame } from '../../tools/browser.mjs';

const [wav = 'audio/computed/crack-1-1.wav', pack = 'audio/computed.osp'] = process.argv.slice(2);
assert(wav && pack, 'Supply one named WAV and one pack');
const g = await openGame();
try {
  const p = await g.open('?test&reviewP1&quality=low', { width: 900, height: 550 });
  p.setDefaultTimeout(8000);
  const el = id => p.locator('aside #' + id);
  await el('examples').click();
  await el('controls').waitFor();
  assert.equal(await el('row').locator('option').count(), 6);
  await el('pack').click();
  assert.match(await el('now').textContent(), /Pack.*Last Stand/);
  await el('stop').click();
  for (const path of [wav, pack]) {
    await el('files').setInputFiles(path);
    await el('controls').waitFor();
    assert.equal(await el('key').textContent(), '');
    await el('items').locator('button').first().click();
    await el('play').click();
    await el('now').waitFor();
    await el('stop').click();
    await el('reveal').click();
    assert.match(await el('key').textContent(), /Current game/);
  }
  await el('pack').click();
  assert.match(await el('now').textContent(), /Pack/);
  await el('stop').click();
  await el('files').setInputFiles({ name: 'bad.osp', mimeType: 'application/octet-stream', buffer: Buffer.alloc(2) });
  await el('status')
    .getByText(/Invalid OSP1/)
    .waitFor();
  assert.equal(await el('controls').isVisible(), false);
  assert.deepEqual(g.problems, []);
  console.log('PASS bundled CC0 effects, WAV and pack review');
} finally {
  console.log(g.problems);
  await g.close();
}
