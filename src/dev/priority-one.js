/** Local-only blind comparisons. Sources live in this tab and leave with it. */
import { createBot } from './bot/index.js';
import { decodePack, TAKE_LIMITS } from '../audio/priority-one.js';
import { MANIFEST } from '../audio/synthesis/manifest.js';
import { measure } from '../audio/physical/lab/level.js';

const rate = 48000;
const letter = i => String.fromCharCode(65 + i);
const target = name => MANIFEST.find(x => x.group === name).make(rate)[0];
function meter(samples) {
  const padded = new Float32Array(Math.max(rate, samples.length));
  padded.set(samples);
  return measure([padded, padded]);
}
function match(ctx, name, buffer) {
  if (buffer.duration > 6 || buffer.sampleRate !== rate) throw Error('Expected short WAV files decoded at 48 kHz.');
  const out = ctx.createBuffer(1, buffer.length, rate);
  const dst = out.getChannelData(0);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const src = buffer.getChannelData(c);
    for (let i = 0; i < src.length; i++) dst[i] += src[i] / buffer.numberOfChannels;
  }
  const level = meter(dst);
  if (!(level.peak > 0.0001) || !Number.isFinite(level.lufs)) throw Error('Silent or invalid take.');
  const gain = Math.min(0.95 / level.peak, 10 ** ((meter(target(name)).lufs - level.lufs) / 20));
  for (let i = 0; i < dst.length; i++) dst[i] *= gain;
  return out;
}
async function groupsFor(files) {
  const ctx = new OfflineAudioContext(1, 1, rate);
  const groups = {};
  if (files.length === 1 && /\.osp$/i.test(files[0].name)) {
    if (files[0].size >= 1_000_000) throw Error('Pack must be under 1 MB.');
    const bank = decodePack(await files[0].arrayBuffer(), ctx);
    for (const [name, takes] of Object.entries(bank))
      groups[name] = takes.map((buffer, i) => ({ buffer, label: name + ' #' + (i + 1) }));
  } else {
    if (!files.length || files.length > 96) throw Error('Choose up to 96 takes or one pack.');
    for (const file of files) {
      const name = /^([a-z]+)-[12]-[1-9]\d*\.wav$/i.exec(file.name)?.[1].toLowerCase();
      if (!Object.hasOwn(TAKE_LIMITS, name) || file.size > 4e6)
        throw Error('Use priority 1 WAV names such as crack-1-1.wav.');
      const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
      const takes = (groups[name] ??= []);
      if (takes.length >= 25) throw Error('Compare at most 25 takes per effect.');
      takes.push({ buffer: match(ctx, name, decoded), label: file.name });
    }
  }
  for (const [name, items] of Object.entries(groups)) {
    const x = target(name),
      buffer = ctx.createBuffer(1, x.length, rate);
    buffer.copyToChannel(x, 0);
    items.push({ label: 'Current game', buffer });
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
  }
  return groups;
}

export function review(session) {
  const host = document.createElement('aside');
  host.style.cssText = 'position:fixed;z-index:10000;top:8px;left:8px;max-width:calc(100vw - 16px);pointer-events:auto';
  document.body.append(host);
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
 details{font:14px/1.45 system-ui;text-align:left;letter-spacing:normal;color:#f7ebdb;background:#191816f5;border:1px solid #987347;border-radius:8px;padding:10px;width:min(330px,85vw);max-height:85vh;overflow:auto}
 details:not([open]){width:auto;opacity:.8} summary{color:#ffcc82;cursor:pointer;font-weight:bold}
 button,select,input{max-width:100%;padding:6px;margin:3px 1px;background:#322c23;border:1px solid #786449;color:inherit;font:inherit;border-radius:4px;cursor:pointer}
 button[aria-pressed=true]{background:#ffcf83;color:#221f17} button:disabled{opacity:.5}
 p{margin:8px 0}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:12px monospace}
 </style><details open><summary>Overstrung · Private listening</summary>
 <p>Choose local priority 1 WAVs or a single .osp pack. Each row includes the current sound.</p>
 <input id="files" type="file" multiple accept=".wav,.osp" aria-label="Local effects">
 <p role="status" id="status">Waiting for files</p>
 <div id="controls" hidden>
 <select id="row" aria-label="Effect"></select>
 <div id="items"></div>
 <p>Select a letter to hear it alone. Replay runs the same encounter with only this choice changed.</p>
 <button id="play">Replay</button><button id="stop">Stop</button><button id="pack">Play pack</button>
 <p id="now"></p><button id="reveal">Reveal key</button><pre id="key"></pre>
 </div></details>`;
  const $ = id => root.getElementById(id);
  let groups = {},
    solo,
    choice,
    run,
    packed = false;
  const stop = () => {
    solo?.stop();
    solo = null;
    if (run && session.W === run.world) session.quit();
    run = null;
    session.sound?.installPriorityOne(null);
    $('now').textContent = '';
  };
  function start(all) {
    stop();
    session.wake();
    if (!session.sound) {
      $('status').textContent = 'Audio unavailable';
      return;
    }
    const bank = {};
    const name = $('row').value;
    if (all) {
      for (const [k, list] of Object.entries(groups))
        bank[k] = list.filter(t => t.label !== 'Current game').map(t => t.buffer);
    } else bank[name] = [groups[name][choice].buffer];
    session.sound.installPriorityOne(bank);
    const seed = 2,
      wave = all || ['snip', 'blades'].includes(name) ? 3 : 4;
    session.start({ seed, wave });
    run = { world: session.W, bot: createBot({ seed, skill: 0.85 }) };
    $('now').textContent =
      (all ? 'Pack' : name + ' · ' + letter(choice)) + ' · ' + (wave === 3 ? 'Scissors' : 'Metronome');
  }
  function row() {
    stop();
    choice = null;
    $('play').disabled = true;
    const items = $('items');
    items.replaceChildren();
    for (const [i, item] of groups[$('row').value].entries()) {
      const button = document.createElement('button');
      button.textContent = letter(i);
      button.onclick = () => {
        stop();
        session.wake();
        const ctx = session.sound?.ctx;
        if (!ctx) return;
        choice = i;
        $('play').disabled = false;
        for (const b of items.children) b.setAttribute('aria-pressed', String(b === button));
        solo = ctx.createBufferSource();
        solo.buffer = item.buffer;
        const gain = ctx.createGain();
        gain.gain.value = 0.32;
        solo.connect(gain).connect(session.sound.mixer.lanes.ui.in);
        solo.start();
      };
      items.append(button);
    }
  }
  $('files').onchange = async () => {
    const files = [...$('files').files];
    if (!files.length) return;
    stop();
    $('controls').hidden = true;
    $('key').textContent = '';
    $('files').disabled = true;
    $('status').textContent = 'Preparing…';
    try {
      groups = await groupsFor(files);
      packed = /\.osp$/i.test(files[0].name);
      $('pack').hidden = !packed;
      $('row').replaceChildren(...Object.keys(groups).map(k => new Option(k, k)));
      row();
      $('controls').hidden = false;
      $('status').textContent = Object.keys(groups).length + ' of 6 effects · reloading shuffles letters';
    } catch (e) {
      $('status').textContent = e.message;
    } finally {
      $('files').disabled = false;
      $('files').value = '';
    }
  };
  $('row').onchange = row;
  $('play').onclick = () => start(false);
  $('pack').onclick = () => start(true);
  $('stop').onclick = stop;
  $('reveal').onclick = () => {
    $('key').textContent = Object.entries(groups)
      .map(([k, list]) => k + ' · ' + list.map((x, i) => letter(i) + ' ' + x.label).join(' / '))
      .join('\n');
  };
  return () => {
    if (run && run.world !== session.W) stop();
    return run && run.world.mode === 'play' ? run.bot(run.world) : undefined;
  };
}
