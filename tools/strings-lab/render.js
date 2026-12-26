import { AudioEngine } from '../../src/audio/index.js';
import { STRING_EVENTS } from '../../src/audio/reactions/string-events.js';
import { Frame } from '../../src/audio/physical/frame.js';
import { GRIT, LEVEL } from '../../src/audio/physical/controller.js';
import { match } from '../../src/dev/level.js';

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
async function render(trial, model) {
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
    physical(trial).forEach((c, i) => buffer.copyToChannel(c, i));
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const output = a.mixer.level(LEVEL, a.mixer.lanes.wire.in); // joined up as the game joins it
    source.connect(output);
    output.connect(a.mixer.level(GRIT, a.mixer.grit));
    source.start();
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
