import { StudyFrame, prepareZones } from '../study.js';
import { connectStrings } from '../port.js';

// Browser console. Same gestures and event splits in the direct renderer and
// AudioWorklet, including one grab inside a quantum. No output to speakers.
export async function probePiano(sr = 48000) {
  const ctx = new OfflineAudioContext(2, 128 * Math.ceil((sr * 1.8) / 128), sr);
  const response = await fetch(new URL('./knight.wav', import.meta.url));
  if (!response.ok) throw Error('Prepare lab/knight.wav before running this probe.');
  const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
  const zones = prepareZones([{ buffer, root: 41 }]);
  const timeline = [
    [0, 'loose', 1],
    [0.13, 'loose', 2],
    [0.265, 'hold', 1],
    [0.3, 'hold', 1],
    [0.4, 'cut', 2],
    [0.49, 'catch', 1],
    [0.66, 'loose', 1],
    [0.89, 'twang', 1],
    [1, 'gone', 1],
    [1.24, 'reset', 1],
    [1.36, 'loose', 2],
  ].map(([time, type, id]) => ({
    frame: Math.round(time * sr),
    commands: [
      { type, id, note: 41, pan: id === 1 ? -0.4 : 0.4, u: 0.38, draw: 0.55, power: 0.78, heavy: true, count: 1 },
    ],
  }));
  const node = await connectStrings(ctx, ctx.destination, { study: true, zones, timeline });
  if (!node) throw Error('The browser could not start the string worklet');
  const out = await ctx.startRendering();
  const left = new Float32Array(ctx.length),
    right = left.slice();
  const direct = new StudyFrame(sr, { zones });
  let next = 0;
  for (let i = 0; i < ctx.length; i += 128) {
    let from = i;
    while (next < timeline.length && timeline[next].frame < i + 128) {
      const entry = timeline[next++];
      if (from < entry.frame) direct.render(left, right, from, entry.frame);
      for (const e of entry.commands) direct.send(e);
      from = entry.frame;
    }
    direct.render(left, right, from, i + 128);
  }
  let error = 0,
    peak = 0;
  for (const [c, ref] of [left, right].entries()) {
    const actual = out.getChannelData(c);
    for (let i = 0; i < ref.length; i++) {
      error = Math.max(error, Math.abs(ref[i] - actual[i]));
      peak = Math.max(peak, Math.abs(actual[i]));
    }
  }
  if (!(peak > 0 && isFinite(peak) && error < 1e-6)) throw Error('Worklet mismatch ' + error + ' peak ' + peak);
  return { sr, events: next, frames: ctx.length, peak, error };
}
