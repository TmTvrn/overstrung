/* The sound of the same run, rendered offline: node tools/render-audio.mjs <out.wav> [--seed 7] [--skill .85] [--wave 0] [--title 4] [--tail 6.5]
     [--strings live|classic|hybrid|first] [--fine high|low]   who speaks for the wires, and how finely
     [--alone]                                                 without the piano playing itself */
import fs from 'node:fs';
import { openGame } from './browser.mjs';
const A = process.argv.slice(2),
  text = (k, d) => (A.includes(`--${k}`) ? A[A.indexOf(`--${k}`) + 1] : d),
  num = (k, d) => Number(text(k, d)),
  o = {
    seed: num('seed', 7),
    skill: num('skill', 0.85),
    wave: num('wave', 0),
    title: num('title', 0),
    tail: num('tail', 6.5),
    strings: text('strings', 'live'),
    fine: text('fine', 'high'),
    alone: A.includes('--alone'),
  };
const L = await openGame(),
  p = await L.open('?film', { width: 320, height: 180 });
const [b64, peak, rms, secs] = await p.evaluate(async o => {
  const { createWorld, step } = await import('./src/sim/index.js'),
    { createBot } = await import('./src/dev/bot/index.js'),
    { AudioEngine } = await import('./src/audio/index.js'),
    { commands } = await import('./src/audio/physical/port.js');
  const T = Math.round(o.title * 60),
    SR = 48000,
    // The last block to begin before a tick is over: where the sound of that tick starts.
    frameOf = tick => Math.floor((tick * SR) / 60 / 128) * 128,
    timeline = [];
  let W = createWorld(o),
    bot = createBot(o),
    n = 0,
    tail = 0;
  while (tail < 60 * o.tail && n < 18000) {
    step(W, bot(W));
    n++;
    if (W.mode !== 'play') tail++;
    const batch = commands(W, []);
    if (batch.length) timeline.push({ frame: frameOf(T + n), commands: batch });
  }
  const total = T + n,
    ctx = new OfflineAudioContext(2, Math.ceil((total / 60 + 0.2) * SR), SR),
    audio = new AudioEngine(ctx, ctx.destination);
  if (o.alone) audio.mixer.set({ master: 0.9, music: 0, effects: 1 });
  if (o.strings !== 'classic' && !(await audio.wires.start({ way: o.strings, quality: o.fine, timeline })))
    throw new Error(`no ${o.strings} wires to be had here`);
  W = createWorld(o);
  bot = createBot(o);
  const idle = { ...createWorld(o), mode: 'title', enemies: [], events: [] };
  for (let i = 0; i < total; i++)
    ctx.suspend(frameOf(i + 1) / SR).then(() => {
      if (i < T) {
        idle.t += 1 / 60;
        audio.hear(idle, 1 / 60);
      } else {
        step(W, bot(W));
        audio.hear(W, 1 / 60);
      }
      ctx.resume();
    });
  const r = await ctx.startRendering(),
    l = r.getChannelData(0),
    R = r.getChannelData(1),
    pcm = new Int16Array(l.length * 2);
  let pk = 0,
    sq = 0;
  for (let i = 0; i < l.length; i++) {
    pk = Math.max(pk, Math.abs(l[i]), Math.abs(R[i]));
    sq += l[i] * l[i];
    pcm[i * 2] = Math.max(-1, Math.min(1, l[i])) * 32767;
    pcm[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767;
  }
  const u = new Uint8Array(pcm.buffer);
  let s = '';
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
  return [btoa(s), pk, Math.sqrt(sq / l.length), l.length / SR];
}, o);
await L.close();
const pcm = Buffer.from(b64, 'base64'),
  h = Buffer.alloc(44);
h.write('RIFF', 0);
h.writeUInt32LE(36 + pcm.length, 4);
h.write('WAVEfmt ', 8);
h.writeUInt32LE(16, 16);
h.writeUInt16LE(1, 20);
h.writeUInt16LE(2, 22);
h.writeUInt32LE(48000, 24);
h.writeUInt32LE(192000, 28);
h.writeUInt16LE(4, 32);
h.writeUInt16LE(16, 34);
h.write('data', 36);
h.writeUInt32LE(pcm.length, 40);
fs.writeFileSync(A[0], Buffer.concat([h, pcm]));
console.log(
  A[0],
  o.strings,
  secs.toFixed(1) + ' s, peak',
  peak.toFixed(2),
  'rms',
  (20 * Math.log10(rms)).toFixed(1) + ' dB',
  L.problems.length ? L.problems : '',
);
