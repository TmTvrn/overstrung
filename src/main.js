/** Puts the pieces together and starts them. */
import { Stage } from './view/stage.js';
import { AudioEngine, prepare } from './audio/index.js';
import { UserInterface } from './ui/index.js';
import { motion } from './ui/calm.js';
import { Settings } from './game/settings.js';
import { Input } from './game/input.js';
import { Rumble } from './game/rumble.js';
import { GameLoop } from './game/loop.js';
import { Session } from './game/session.js';
import { TOUR } from './shared/tour.js';
import { floorStarts } from './sim/index.js';

const ask = new URLSearchParams(location.search);
const filming = ask.has('film');
const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const practice = local && ask.has('practice') && !ask.has('reviewP1') ? floorStarts : null;
const $ = id => document.getElementById(id);
const box = $('stage');
const fixed = filming ? { quality: 'high' } : {};
for (const key of ['quality', 'strings']) if (ask.has(key)) fixed[key] = ask.get(key);
const settings = new Settings(fixed, motion.calm ? { shake: 0.3 } : {});

/** It can't go on: say so in words, not with a line that never fills. */
function sorry(words, e) {
  $('sorry').textContent = words;
  $('sorry').style.display = 'grid';
  $('wait').remove();
  throw e;
}

// ── The picture ─────────────────────────────────────────────────────────────
let stage;
try {
  stage = new Stage($('view'), { keep: filming });
} catch (e) {
  sorry('This needs WebGL 2, which this browser has switched off.', e);
}

/** 16:9, as large as the window allows. Lettering is measured in 45ths of its height. */
function fit() {
  const w = Math.min(innerWidth, (innerHeight * 16) / 9);
  const h = (w * 9) / 16;
  box.style.width = `${w}px`;
  box.style.height = `${h}px`;
  box.style.fontSize = `${h / 45}px`;
  stage.resize(w, h, Number(ask.get('dpr')) || devicePixelRatio || 1);
  ui.resize();
  if (session) session.stale = true;
}

let session = null;
const act = {
  start: how => session.start(how),
  restart: () => session.restart(),
  goOn: () => session.goOn(),
  resume: () => session.pause(false),
  quit: () => session.quit(),
  bows: then => session.bows(then),
  hear: etude => session.hear(etude),
  book: () => session.book(),
  wear: id => {
    ui.records.reel = id;
    stage.characters.wear(id);
  },
  set: (key, value) => settings.set(key, value),
  fullscreen: () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(),
};
const ui = new UserInterface($('lettering'), {
  settings: settings.now,
  act,
  practice,
  cards: !filming || ask.has('cards'),
  ready: () => stage.areas.has(session.W.area),
});
// Everything open, to look at or to test: only on this machine or by asking for it by name.
ui.records.open = ask.has('open');
ui.project = (x, y, z, out) => stage.project(x, y, z, out);
const input = new Input(box, {
  onWord: word => session?.onWord(word) ?? true,
  onKey: code => session?.onKey(code) ?? true,
  onDevice: device => session?.onDevice(device),
  onLost: () => session?.onLost(),
});
const rumble = new Rumble(input);

// ── The sound: browsers allow none until the first key or click ─────────────
let ctx = null;
function wake() {
  if (ctx) {
    if (ctx.state !== 'running') ctx.resume();
    return;
  }
  try {
    ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' });
    session.sound = new AudioEngine(ctx, ctx.destination);
    settings.tell(s => session.sound.configure(s));
    ui.sound = session.sound;
  } catch {
    /* silent, then */
  }
}

// ── Go ──────────────────────────────────────────────────────────────────────
try {
  await stage.load(v => $('wait').style.setProperty('--v', v * 0.8));
  fit();
  await stage.warm();
  // The title is wherever you had got to. If that can't be had, the first floor will do until it can.
  if (!filming) await stage.areas.fetch(TOUR[ui.records.at].id);
} catch (e) {
  for (const what of ['keydown', 'pointerdown']) addEventListener(what, () => location.reload(), { once: true });
  sorry('Part of the piano went missing on the way here. Press any key to try again.', e);
}
stage.characters.wear(ui.records.reel);
session = new Session({ stage, ui, input, rumble, settings });
session.wake = filming ? null : wake;
settings.tell(s => {
  for (const one of [stage, ui, input, rumble]) one.configure(s);
  session.stale = true;
});
$('wait').remove();
session.quit();

addEventListener('resize', fit);
addEventListener('blur', () => session.pause(true));
// The graphics chip taken away in the middle of a fight: nobody can play in the dark. The stage puts itself back.
$('view').addEventListener('webglcontextlost', () => session.pause(true));
document.addEventListener('visibilitychange', () => document.hidden && session.pause(true));

if (filming) {
  const { createHarness } = await import('./dev/harness.js');
  await stage.areas.travel(Number(ask.get('instrument')) || 0); // a film can't be kept waiting for one
  window.film = createHarness({ session, stage, ui, fit });
} else {
  const review = ask.has('reviewP1') && local ? (await import('./dev/review-takes.js')).review(session) : null;
  const loop = new GameLoop(
    () => session.paused || session.tick(review?.()),
    (k, dt) => {
      input.poll(performance.now());
      session.draw(k, dt);
    },
  );
  loop.start();
  prepare(48000); // tune the piano before the first key, not on it
  stage.areas.travel(ui.records.instrument, TOUR[ui.records.at].id); // the rest of where you are going, while the title is up
}
if (ask.has('test'))
  window.game = {
    session,
    stage,
    ui,
    input,
    settings,
    get W() {
      return session.W;
    },
  };
window.ready = true;
