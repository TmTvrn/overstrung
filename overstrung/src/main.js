// Hands in, sixty ticks a second, pictures and sound out.
import { createWorld, step, DT } from './sim/core.js';
import { CAMERA, HEIGHT } from './sim/arena.js';
import { Stage } from './view/stage.js';
import { Audio, prepare } from './audio/audio.js';
import { Ui } from './ui/ui.js';

const Q = new URLSearchParams(location.search),
  $ = id => document.getElementById(id),
  box = $('stage'),
  canvas = $('view');
let W = createWorld({ seed: 1 });
W.mode = 'title';
W.foes = [];
W.heard = [];
const I = { mx: 0, mz: 0, aim: -Math.PI / 2, fire: false, dash: false },
  keys = new Set(),
  mouse = { x: 0, y: -0.4 };
let stage,
  ui,
  sound,
  ctx,
  paused = false;

// ── Where on the floor is the pointer? ──────────────────────────────────────
const sub = (a, b) => a.map((v, i) => v - b[i]),
  unit = a => {
    const l = Math.hypot(...a);
    return a.map(v => v / l);
  },
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const F = unit(sub(CAMERA.to, CAMERA.at)),
  R = unit(cross(F, [0, 1, 0])),
  U = cross(R, F),
  K = Math.tan((CAMERA.fov * Math.PI) / 360);
export function floorAt(nx, ny) {
  const d = F.map((f, i) => f + R[i] * nx * K * CAMERA.aspect + U[i] * ny * K),
    t = (HEIGHT - CAMERA.at[1]) / d[1];
  return [CAMERA.at[0] + d[0] * t, CAMERA.at[2] + d[2] * t];
}

// ── Hands ───────────────────────────────────────────────────────────────────
const MOVE = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};
addEventListener('keydown', e => {
  if (e.repeat) return;
  wake();
  if (MOVE[e.code] || e.code === 'Space') e.preventDefault();
  if (W.mode === 'title') return begin();
  if (W.mode !== 'play' && W.over > 1.2) return begin();
  keys.add(e.code);
  if (e.code === 'Space' || e.code === 'ShiftLeft') I.dash = true;
  if (e.code === 'Escape' || e.code === 'KeyP') paused = !paused;
  if (e.code === 'KeyR') begin();
  if (e.code === 'KeyM' && sound) sound.gain.gain.value = sound.gain.gain.value ? 0 : 1;
});
addEventListener('keyup', e => keys.delete(e.code));
box.addEventListener('pointermove', e => {
  const r = box.getBoundingClientRect();
  mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
  mouse.y = 1 - ((e.clientY - r.top) / r.height) * 2;
});
box.addEventListener('pointerdown', e => {
  wake();
  if (W.mode === 'title' || (W.mode !== 'play' && W.over > 1.2)) return begin();
  if (e.button === 2) I.dash = true;
  else I.fire = true;
});
addEventListener('pointerup', e => {
  if (e.button !== 2) I.fire = false;
});
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => {
  keys.clear();
  I.fire = false;
  paused = W.mode === 'play';
});
addEventListener('focus', () => {
  paused = false;
});
let pad = { a: false, b: false };
function hands() {
  I.mx = I.mz = 0;
  for (const k of keys)
    if (MOVE[k]) {
      I.mx += MOVE[k][0];
      I.mz += MOVE[k][1];
    }
  const [x, z] = floorAt(mouse.x, mouse.y);
  if (Math.hypot(x - W.player.x, z - W.player.z) > 0.3) I.aim = Math.atan2(z - W.player.z, x - W.player.x);
  const g = navigator.getGamepads?.().find(Boolean);
  if (g) {
    const d = v => (Math.abs(v) < 0.18 ? 0 : v),
      [lx, ly, rx, ry] = g.axes;
    if (d(lx) || d(ly)) {
      I.mx = lx;
      I.mz = ly;
    }
    if (Math.hypot(rx, ry) > 0.4) I.aim = Math.atan2(ry, rx);
    else if (d(lx) || d(ly)) I.aim = W.player.mode === 'hold' ? I.aim : Math.atan2(ly, lx);
    const a = g.buttons[7]?.pressed || g.buttons[0]?.pressed,
      b = g.buttons[1]?.pressed || g.buttons[5]?.pressed;
    if (a !== pad.a) I.fire = a;
    if (b && !pad.b) I.dash = true;
    if (a && !pad.a && (W.mode === 'title' || W.over > 1.2)) {
      wake();
      begin();
    }
    pad = { a, b };
  }
  return I;
}
function wake() {
  if (ctx) return ctx.resume();
  try {
    ctx = new AudioContext({ sampleRate: 48000 });
    const gain = ctx.createGain();
    gain.connect(ctx.destination);
    sound = new Audio(ctx, gain);
    sound.gain = gain;
  } catch {
    /* silent, then */
  }
}
function begin() {
  if (!window.ready) return;
  const heard = [];
  W = createWorld({ seed: (Math.random() * 1e9) | 0, wave: Number(Q.get('wave')) || 0 });
  W.heard = heard;
  W.over = 0;
  I.fire = false;
  I.dash = false;
  ui.title(false);
  stage.reset?.();
  sound?.reset?.();
}

/** One tick of the game: rules, then ears. Everything it says is kept for the next picture. */
function tick(input) {
  if (W.mode === 'title') {
    W.t += DT;
    return;
  }
  step(W, input);
  I.dash = false;
  if (W.mode !== 'play') W.over = (W.over || 0) + DT;
  W.heard.push(...W.events);
}

// ── Go ──────────────────────────────────────────────────────────────────────
function fit() {
  const w = Math.min(innerWidth, (innerHeight * 16) / 9),
    h = (w * 9) / 16;
  box.style.width = `${w}px`;
  box.style.height = `${h}px`;
  box.style.fontSize = `${h / 45}px`;
  stage.resize(w, h, Math.min(devicePixelRatio || 1, Number(Q.get('dpr')) || 1.5));
}
try {
  stage = new Stage(canvas);
} catch (e) {
  $('sorry').style.display = 'grid';
  $('wait').remove();
  throw e;
}
ui = new Ui($('lettering'));
await stage.load(v => {
  $('wait').style.setProperty('--v', v);
});
$('wait').remove();
fit();
if (stage.project) ui.project = (x, y, z) => stage.project(x, y, z);
addEventListener('resize', fit);
ui.title(true);
if (Q.has('test'))
  window.game = {
    get W() {
      return W;
    },
    I,
    stage,
  }; // tools/check.mjs looks in here
if (Q.has('film'))
  window.film = {
    // tools/film.mjs drives this by hand
    get W() {
      return W;
    },
    stage,
    ui,
    fit,
    async start({ seed, wave = 0, skill = 0.85, title = false }) {
      const { createPilot } = await import('./sim/pilot.js');
      W = createWorld({ seed, wave });
      W.heard = [];
      W.over = 0;
      if (title) {
        W.mode = 'title';
        W.foes = [];
      }
      ui.title(title);
      this.pilot = createPilot({ skill, seed });
      stage.reset?.();
    },
    tick() {
      tick(W.mode === 'title' ? I : this.pilot(W));
      return W.events;
    },
    pose(dt) {
      stage.pose(W, dt);
      ui.update(W, dt);
      W.heard.length = 0;
    },
    show() {
      stage.render();
    },
  };
else {
  let last = performance.now(),
    owed = 0;
  const loop = now => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (paused) return;
    owed = Math.min(owed + dt, 5 * DT);
    while (owed >= DT) {
      tick(hands());
      if (sound && W.mode !== 'title') sound.hear(W, DT);
      else sound?.hear({ ...W, events: [] }, DT);
      owed -= DT;
    }
    stage.pose(W, dt);
    stage.render();
    ui.update(W, dt);
    W.heard.length = 0;
  };
  requestAnimationFrame(loop);
}
window.ready = true;
if (!Q.has('film')) prepare(48000); // tune the piano before the first key, not on it
