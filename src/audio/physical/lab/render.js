import { AudioEngine } from '../../index.js';
import { STRING_EVENTS } from '../../reactions/string-events.js';
import { Frame } from '../frame.js';
import { REFINED } from '../wire.js';
import { StudyFrame, prepareZones } from '../study.js';
import { GRIT, LEVEL } from '../controller.js';
import { match } from './level.js';

export const SR = 48000;
const sample = time => 128 * Math.floor((time * SR) / 128);

export function physical(trial, solo = 0, frame = new Frame(SR)) {
  const len = Math.round(trial.seconds * SR);
  const l = new Float32Array(len),
    r = new Float32Array(len);
  frame.open(1, trial.note, trial.neighbor ? -0.56 : 0);
  if (trial.neighbor) frame.open(2, trial.neighbor, 0.62);
  let next = 0;
  for (let i = 0; i < len; i += 128) {
    while (next < trial.events.length && sample(trial.events[next].time) <= i) {
      frame.send({ ...trial.events[next++], id: 1 });
    }
    frame.render(l, r, i, Math.min(len, i + 128), solo);
  }
  return [l, r];
}

// Lab only. Both versions use the shipping mixer, stock creak, impact, air and lead layers.
// Only the old note, strain loop and stock severed wire give way. No score or game loop.
async function render(trial, model, piano = null) {
  const ctx = new OfflineAudioContext(2, Math.round(trial.seconds * SR), SR);
  // A lab clock lets the original handlers schedule their starts even on Firefox
  // (no OfflineAudioContext.suspend). Never reuse an occupied strip before rendering.
  let now = 0;
  const clock = new Proxy(ctx, {
    get(target, key) {
      if (key === 'currentTime') return now;
      const value = target[key];
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  const a = new AudioEngine(clock);
  let used = 0;
  a.voices.strip = name => a.voices.lanes[name][used++];
  a.pitches.set(1, trial.note);
  if (model) {
    const buffer = ctx.createBuffer(2, ctx.length, SR);
    const instant = model === 'instant';
    const refined = model === 'refined' || model === 'offline';
    const frame = instant
      ? new StudyFrame(SR, { zones: prepareZones([{ buffer: piano, root: 41 }]) })
      : new Frame(SR, refined ? { piano: REFINED } : {});
    physical(trial, 0, frame).forEach((c, i) => buffer.copyToChannel(c, i));
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    // III is joined up as the game joins it. II keeps the routing it was heard with.
    const output = refined || instant ? ctx.createGain() : source;
    if (output !== source) {
      output.gain.value = refined ? 0.52 * LEVEL : LEVEL;
      source.connect(output);
    }
    output.connect(a.mixer.lanes.wire.in);
    output.connect(a.mixer.level(output === source ? 0.42 : GRIT, a.mixer.grit));
    source.start();
    if (model === 'offline') addPiano(ctx, trial, buffer, output, piano);
    // Keep both draws on identical seeded creak takes, including the dice that note() would use.
    a.note = (kind, note, options) => {
      a.dice();
      if (options.lp) a.dice();
      return null;
    };
    const one = a.one.bind(a);
    a.one = (name, options) => (name === 'spang' ? null : one(name, options));
    // The new grip replaces both the old loop and its repeated stock creak.
    a.lasting.drawing = () => {};
  }
  const player = { mode: 'free', string: 1, draw: 0, x: trial.neighbor ? -8 : 0, z: 0 };
  for (const e of trial.events) {
    now = sample(e.time) / SR;
    const take = e.type === 'hold' && player.mode !== 'hold';
    if (e.type === 'hold') {
      player.mode = 'hold';
      player.draw = e.draw;
    } else if (e.type === 'loose' || e.type === 'cut') {
      player.mode = 'free';
      player.draw = 0;
    }
    const event = { ...e, string: 1, x: player.x, z: 0 };
    if (take) STRING_EVENTS.pluck(a, { ...event, amp: 0.12 }, { player });
    if (e.type !== 'hold') STRING_EVENTS[e.type](a, event, { player });
    a.lasting.drawing(player, a.now, 1 / 60);
  }
  const rendered = await ctx.startRendering();
  return [rendered.getChannelData(0), rendered.getChannelData(1)];
}

export async function comparison(trial) {
  return match([await render(trial, false), await render(trial, true)]);
}

// III reference only. Reads the next 150 ms of rendered wire and the next stop.
// For the immediate path use StudyFrame, which knows only the current event.
function addPiano(ctx, trial, wire, bus, piano) {
  const rate = 2 ** ((trial.note - 41) / 12);
  function rms(buffer, start, speed) {
    let energy = 0;
    for (const channel of [0, 1]) {
      const x = buffer.getChannelData(channel);
      for (let i = 0; i < 7200; i++) energy += (x[start + Math.floor(i * speed)] || 0) ** 2;
    }
    return Math.sqrt(energy / 14400);
  }
  for (const e of trial.events) {
    if (!['loose', 'twang', 'catch', 'pluck'].includes(e.type)) continue;
    const start = sample(e.time) / SR;
    const stop = trial.events.find(x => x.time > e.time && ['hold', 'cut', 'gone'].includes(x.type));
    const t = stop ? sample(stop.time) / SR : trial.seconds;
    const src = ctx.createBufferSource(),
      gain = ctx.createGain();
    src.buffer = piano;
    src.playbackRate.value = rate;
    const mix = e.type === 'loose' ? 1.52 : e.type === 'twang' ? 1.05 : 0.46;
    const level = (mix * rms(wire, sample(e.time), 1)) / rms(piano, 0, rate);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.004);
    const tail = Math.min(t - start, e.type === 'loose' ? 2.6 : 0.34);
    gain.gain.exponentialRampToValueAtTime(level * Math.exp(-tail / (e.type === 'loose' ? 1.7 : 0.12)), start + tail);
    gain.gain.linearRampToValueAtTime(0, start + tail + (stop ? 0.035 : 0.3));
    src.connect(gain).connect(bus);
    src.start(start);
  }
}

export async function audition(trial, piano, instant = false) {
  if (!piano || piano.sampleRate !== SR) throw new Error('Decode the upright at 48 kHz first.');
  return match([await render(trial, 'refined'), await render(trial, instant ? 'instant' : 'offline', piano)]);
}
