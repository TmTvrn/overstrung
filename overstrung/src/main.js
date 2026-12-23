/** Puts the pieces together and starts them. */
import { Stage } from './view/stage.js';
import { Audio, prepare } from './audio/audio.js';
import { Ui } from './ui/ui.js';
import { Settings } from './app/settings.js';
import { Hands } from './app/hands.js';
import { Rumble } from './app/rumble.js';
import { Loop } from './app/loop.js';
import { Game } from './app/game.js';

const ask = new URLSearchParams(location.search);
const filming = ask.has('film');
const $ = id => document.getElementById(id);
const box = $('stage');
const settings = new Settings(
  ask.has('quality') ? { quality: ask.get('quality') } : filming ? { quality: 'high' } : {},
);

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
  if (game) game.stale = true;
}

let game = null;
const act = {
  start: how => game.start(how),
  restart: () => game.restart(),
  resume: () => game.pause(false),
  quit: () => game.quit(),
  set: (key, value) => settings.set(key, value),
  fullscreen: () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(),
};
const ui = new Ui($('lettering'), { settings: settings.now, act });
ui.project = (x, y, z) => stage.project(x, y, z);
const hands = new Hands(box, word => game?.say(word) ?? true);
const rumble = new Rumble(hands);

// ── The sound: browsers allow none until the first key or click ─────────────
let ctx = null;
function wake() {
  if (ctx) {
    if (ctx.state !== 'running') ctx.resume();
    return;
  }
  try {
    ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' });
    game.sound = new Audio(ctx, ctx.destination);
    settings.tell(s => game.sound.configure?.(s));
    ui.sound = game.sound;
  } catch {
    /* silent, then */
  }
}

// ── Go ──────────────────────────────────────────────────────────────────────
try {
  await stage.load(v => $('wait').style.setProperty('--v', v * 0.8));
  fit();
  await stage.warm();
} catch (e) {
  for (const what of ['keydown', 'pointerdown']) addEventListener(what, () => location.reload(), { once: true });
  sorry('Part of the piano went missing on the way here. Press any key to try again.', e);
}
game = new Game({ stage, ui, hands, rumble, settings });
game.wake = filming ? null : wake;
settings.tell(s => {
  for (const one of [stage, ui, hands, rumble]) one.configure?.(s);
  game.stale = true;
});
$('wait').remove();
game.quit();

addEventListener('resize', fit);
addEventListener('blur', () => game.pause(true));
document.addEventListener('visibilitychange', () => document.hidden && game.pause(true));

if (filming) {
  const { filmed } = await import('./app/filmed.js');
  window.film = filmed({ game, stage, ui, fit });
} else {
  const loop = new Loop(
    () => game.paused || game.tick(),
    (k, dt) => {
      hands.poll(performance.now());
      game.draw(k, dt);
    },
  );
  loop.start();
  prepare(48000); // tune the piano before the first key, not on it
}
if (ask.has('test'))
  window.game = {
    game,
    stage,
    ui,
    hands,
    settings,
    get W() {
      return game.W;
    },
  };
window.ready = true;
