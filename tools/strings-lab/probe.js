import { connectStrings } from '../../src/audio/physical/port.js';
import { Frame } from '../../src/audio/physical/frame.js';

// Compare a real OfflineAudioContext to the same 120 contacts rendered locally.
// A missing or one-quantum-late message must change the samples in that tick.
export async function probe(sr = 48000, liveMessages = false) {
  const ctx = new OfflineAudioContext(2, sr * 2 + 128, sr);
  const timeline = [];
  const frame = new Frame(sr);
  const left = new Float32Array(ctx.length),
    right = left.slice();
  const tick = i => Math.floor((i * sr) / 60 / 128) * 128;
  const jobs = [];
  for (let i = 0; i < 120; i++) {
    const event = { type: 'twang', id: 1, note: 50, u: 0.09 + 0.07 * (i % 12), speed: 5 + (i % 10) };
    const data = [{ type: 'reset' }, event];
    timeline.push({ frame: tick(i), commands: data });
    frame.reset();
    frame.send(event);
    for (let j = tick(i); j < tick(i + 1); j += 128) frame.render(left, right, j, j + 128);
  }
  const node = await connectStrings(ctx, ctx.destination, liveMessages ? {} : { timeline });
  if (!node || (liveMessages && !ctx.suspend)) return { worklet: !!node, suspend: !!ctx.suspend };
  if (liveMessages) {
    for (const item of timeline) {
      jobs.push(
        ctx.suspend(item.frame / sr).then(() => {
          node.port.postMessage(item.commands);
          return ctx.resume();
        }),
      );
    }
  }
  const result = await ctx.startRendering();
  await Promise.all(jobs);
  let exact = 0,
    error = 0;
  for (let i = 0; i < 120; i++) {
    let d = 0;
    for (let j = tick(i); j < tick(i + 1); j++) {
      d = Math.max(
        d,
        Math.abs(result.getChannelData(0)[j] - left[j]),
        Math.abs(result.getChannelData(1)[j] - right[j]),
      );
    }
    error = Math.max(error, d);
    if (d < 1e-6) exact++;
  }
  return { sr, exact, error };
}
