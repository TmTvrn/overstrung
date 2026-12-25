// Full wire-only simulation capture. Console entry point from piano.html.
// The score, rewards, backing sounds and other effects stay out of the measurement.
import { createWorld, step } from '../../../sim/index.js';
import { createBot } from '../../../dev/bot/index.js';
import { commands, connectStrings } from '../port.js';
import { prepareZones } from '../study.js';

export function capture(options = { seed: 7, skill: 0.85, wave: 0 }, titleTicks = 0) {
  const w = createWorld(options),
    bot = createBot(options),
    timeline = [],
    seen = {};
  let ticks = 0,
    tail = 0;
  while (tail < 390 && ticks < 18000) {
    step(w, bot(w));
    ticks++;
    if (w.mode !== 'play') tail++;
    const batch = commands(w, []);
    for (const e of batch) seen[e.type] = (seen[e.type] || 0) + 1;
    if (batch.length) timeline.push({ frame: Math.floor(((titleTicks + ticks) * 800) / 128) * 128, commands: batch });
  }
  return { ticks, seen, timeline, frames: (ticks + titleTicks) * 800 + 9600 };
}

export async function replay() {
  const { ticks, seen, timeline, frames } = capture();
  const response = await fetch(new URL('./knight.wav', import.meta.url));
  if (!response.ok) throw Error('Prepare the Knight sample first.');
  const ctx = new OfflineAudioContext(2, 1, 48000);
  const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
  const zones = prepareZones([{ root: 41, buffer }]);
  const hashes = [];
  let peak = 0,
    energy = 0;
  for (let pass = 0; pass < 2; pass++) {
    const out = new OfflineAudioContext(2, frames, 48000);
    const node = await connectStrings(out, out.destination, { study: true, timeline, zones });
    if (!node) throw Error('Could not create the worklet');
    let failed = false;
    node.onprocessorerror = () => {
      failed = true;
    };
    const audio = await out.startRendering();
    if (failed) throw Error('Processor failed');
    for (let c = 0; c < 2; c++) {
      const x = audio.getChannelData(c);
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', x));
      const hash = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
      if (pass && hash !== hashes[c]) throw Error('Replay mismatch on channel ' + c);
      if (!pass) {
        hashes.push(hash);
        for (let i = 0; i < x.length; i++) {
          peak = Math.max(peak, Math.abs(x[i]));
          energy += x[i] * x[i];
        }
      }
    }
  }
  if (!(peak > 0 && Number.isFinite(peak))) throw Error('Invalid output');
  return { ticks, seen, frames, peak, rms: Math.sqrt(energy / frames / 2), hashes };
}
