'use strict';
// ─────────────────────────────────────────────────────────────
//  Procedural art: revealed backdrop paintings, tiles, sprites.
//  Everything is drawn with canvas primitives — no image assets.
// ─────────────────────────────────────────────────────────────

const LS = 2; // offscreen layer supersampling
const FONT = '"Avenir Next", "Futura", "Trebuchet MS", system-ui, sans-serif';

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function makeLayer() {
  const c = document.createElement('canvas');
  c.width = FIELD_W * LS; c.height = FIELD_H * LS;
  const g = c.getContext('2d'); g.setTransform(LS, 0, 0, LS, 0, 0);
  return [c, g];
}

// Painted backdrops (generated with an image model, downscaled to 2x field
// resolution). Stage 1 loads first, then the rest in parallel. If a file is
// missing or still downloading, the procedural painting below stands in and
// the real one swaps in when it arrives: the game never depends on assets.
const REVEAL_IMAGES = Array.from({ length: 9 }, () => new Image());
const REVEAL_LOADED = new Promise(resolve => {
  const settle = im => new Promise(r => { im.onload = im.onerror = r; });
  const first = settle(REVEAL_IMAGES[0]);
  REVEAL_IMAGES[0].src = 'assets/stage1.webp';
  first.then(() => Promise.all(REVEAL_IMAGES.slice(1).map((im, k) => {
    const p = settle(im); im.src = `assets/stage${k + 2}.webp`; return p;
  }))).then(resolve);
});
function revealReady(i) {
  const im = REVEAL_IMAGES[i % REVEAL_IMAGES.length];
  return !!(im.src && im.complete && im.naturalWidth);
}
function onRevealReady(i, fn) {
  const im = REVEAL_IMAGES[i % REVEAL_IMAGES.length];
  if (revealReady(i)) fn(); else im.addEventListener('load', fn, { once: true });
}
function revealFor(i, hue, boss) {
  const im = REVEAL_IMAGES[i % REVEAL_IMAGES.length];
  if (revealReady(i)) {
    const [c, g] = makeLayer();
    g.drawImage(im, 0, 0, FIELD_W, FIELD_H);
    return c;
  }
  return genReveal(i + 1, hue, boss);
}

// The picture hidden under the field. Captured cells reveal it.
function genReveal(seed, hue, boss) {
  const [c, g] = makeLayer();
  const R = mulberry32(seed * 9973 + 17);
  const W = FIELD_W, H = FIELD_H;
  const sky = g.createLinearGradient(0, 0, 0, H);
  if (boss) {
    sky.addColorStop(0, 'hsl(330,60%,8%)'); sky.addColorStop(0.55, 'hsl(345,75%,26%)'); sky.addColorStop(1, 'hsl(20,90%,48%)');
  } else {
    sky.addColorStop(0, `hsl(${hue + 25},55%,12%)`);
    sky.addColorStop(0.5, `hsl(${hue - 20},65%,30%)`);
    sky.addColorStop(1, `hsl(${hue - 70},80%,58%)`);
  }
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  // stars
  for (let i = 0; i < 260; i++) {
    const y = Math.pow(R(), 1.6) * H * 0.7;
    g.fillStyle = `rgba(255,255,255,${0.2 + R() * 0.7})`;
    const s = R() < 0.92 ? 1 : 2;
    g.fillRect(R() * W, y, s, s);
  }
  // aurora ribbons
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 3; k++) {
    const by = H * (0.15 + R() * 0.25), amp = 20 + R() * 40, f = 0.004 + R() * 0.006, ph = R() * 6;
    for (let x = 0; x < W; x += 3) {
      const y = by + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.7 + ph * 2) * amp * 0.3;
      const grd = g.createLinearGradient(0, y - 60, 0, y);
      const hh = boss ? 10 + k * 15 : hue + 120 + k * 30;
      grd.addColorStop(0, `hsla(${hh},90%,60%,0)`); grd.addColorStop(1, `hsla(${hh},90%,60%,0.08)`);
      g.fillStyle = grd; g.fillRect(x, y - 60, 3, 60);
    }
  }
  g.globalCompositeOperation = 'source-over';
  // celestial body
  const px = W * (0.2 + R() * 0.6), py = H * (0.18 + R() * 0.15), pr = 40 + R() * 60;
  const pg = g.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr);
  const ph = boss ? 0 : hue + 170;
  pg.addColorStop(0, `hsl(${ph},80%,85%)`); pg.addColorStop(0.7, `hsl(${ph},55%,50%)`); pg.addColorStop(1, `hsl(${ph},50%,25%)`);
  g.fillStyle = `hsla(${ph},80%,70%,0.12)`; g.beginPath(); g.arc(px, py, pr * 1.6, 0, 7); g.fill();
  g.fillStyle = pg; g.beginPath(); g.arc(px, py, pr, 0, 7); g.fill();
  if (R() < 0.6) { // ring
    g.strokeStyle = `hsla(${ph + 30},70%,80%,0.55)`; g.lineWidth = 3;
    g.beginPath(); g.ellipse(px, py, pr * 1.7, pr * 0.35, -0.3, 0, Math.PI * 2); g.stroke();
  }
  // mountain ranges, back to front
  const layers = 5;
  for (let l = 0; l < layers; l++) {
    const base = H * (0.5 + l * 0.1);
    const amp = 70 - l * 9, f1 = 0.004 + R() * 0.004, f2 = 0.012 + R() * 0.01, p1 = R() * 9, p2 = R() * 9;
    const light = boss ? 6 + (layers - l) * 5 : 8 + (layers - l) * 7;
    g.fillStyle = boss ? `hsl(340,40%,${light}%)` : `hsl(${hue + 10},35%,${light}%)`;
    g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 4) {
      const y = base - Math.abs(Math.sin(x * f1 + p1)) * amp - Math.sin(x * f2 + p2) * amp * 0.25;
      g.lineTo(x, y);
    }
    g.lineTo(W, H); g.closePath(); g.fill();
    // haze between layers
    g.fillStyle = boss ? 'rgba(255,60,90,0.05)' : `hsla(${hue - 60},80%,60%,0.05)`;
    g.fillRect(0, base - amp, W, H);
  }
  // a few lit windows / crystals on the front range
  for (let i = 0; i < 40; i++) {
    g.fillStyle = boss ? 'rgba(255,120,80,0.8)' : `hsla(${hue + 150},100%,75%,0.8)`;
    g.fillRect(R() * W, H * (0.88 + R() * 0.1), 2, 2);
  }
  return c;
}

// The unclaimed field: near-black with a whisper of the stage hue so neon
// sprites pop. No grid here: FX/Scene draws a live, reactive grid on top.
// Two-stop gradients only: they take a much faster path on a software canvas.
function genBackground(hue) {
  const [c, g] = makeLayer();
  const W = FIELD_W, H = FIELD_H, cx = W / 2, cy = H / 2;
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, '#04050c'); grd.addColorStop(1, `hsl(${hue + 18},42%,8%)`);
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  // a faint hue lift in the middle keeps the void from reading as flat
  const lr = H * 0.55, lift = g.createRadialGradient(cx, cy, 0, cx, cy, lr);
  lift.addColorStop(0, `hsla(${hue + 30},70%,40%,0.08)`); lift.addColorStop(1, 'hsla(0,0%,0%,0)');
  g.fillStyle = lift; g.fillRect(cx - lr, cy - lr, lr * 2, lr * 2);
  const v = g.createRadialGradient(cx, cy, H * 0.32, cx, cy, W * 0.72);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.6)');
  g.fillStyle = v; g.fillRect(0, 0, W, H);
  return c;
}

function drawTile(g, reveal, x, y, border, hue) {
  const px = x * CELL, py = y * CELL;
  if (border) {
    const n = hash2(x, y);
    g.fillStyle = `hsl(${hue},25%,${13 + n * 4}%)`; g.fillRect(px, py, CELL, CELL);
    g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(px, py, CELL, 1);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(px, py + CELL - 1, CELL, 1);
    if ((x + y) % 2 === 0) { g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(px + 6, py + 6, 4, 4); }
    return;
  }
  g.drawImage(reveal, px * LS, py * LS, CELL * LS, CELL * LS, px, py, CELL, CELL);
  // Hairline bevel (one layer pixel): the captured art reads as a clean
  // painting with a faint mosaic, not a painting behind a grid.
  const h = 1 / LS;
  g.fillStyle = 'rgba(255,255,255,0.09)'; g.fillRect(px, py, CELL, h); g.fillRect(px, py + h, h, CELL - h);
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(px, py + CELL - h, CELL, h); g.fillRect(px + CELL - h, py, h, CELL - h);
}

// ── Sprites ─────────────────────────────────────────────────
// Neon vector sprites. Each body is one crisp path: a dark keyline that
// separates it from bright paintings, a gradient fill whose extent matches
// the collision radius, and a bright rim. Additive halos around it are aura.
const SPR = {
  TAU: Math.PI * 2,
  KEY: 'rgba(2,3,12,0.82)',
  tex: new Map(),
  // Warden palette per phase: composed magenta, hot orange, furious red/white.
  ward: [null,
    { rim: '#ff4fa8', lite: '#ffc2e2', glow: '#ff0077', deep: '#2a0219', mid: '#a0124f', iris: '#e01274', aura: '#ff1a8c', hot: '#ffd6ec', fade: 'rgba(255,0,119,0)' },
    { rim: '#ff8a2a', lite: '#ffd9a8', glow: '#ff4d00', deep: '#2c0c02', mid: '#a83a06', iris: '#ff6a00', aura: '#ff5a10', hot: '#ffe2b0', fade: 'rgba(255,77,0,0)' },
    { rim: '#ff3a2a', lite: '#ffd0c8', glow: '#ff1408', deep: '#2a0202', mid: '#b01010', iris: '#ff1a1a', aura: '#ff2a14', hot: '#ffffff', fade: 'rgba(255,20,8,0)' }],
};

// Cached radial textures, so a glow costs one drawImage instead of a new
// gradient. Bounded: once full (callers may pass animated colours), unseen
// colours fall back to a plain gradient rather than allocating more.
function sprTex(kind, color) {
  const key = kind + color;
  let s = SPR.tex.get(key);
  if (s || SPR.tex.size >= 64) return s || null;
  s = document.createElement('canvas'); s.width = s.height = 128;
  const g = s.getContext('2d');
  const disc = (rad, a) => {
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, rad);
    grd.addColorStop(0, color); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = a; g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  };
  if (kind === 'g') disc(64, 1);
  else { g.globalCompositeOperation = 'lighter'; disc(64, 0.5); disc(26, 0.75); } // bloom: hot centre, long soft tail
  SPR.tex.set(key, s);
  return s;
}

// A radial glow of radius r at the current alpha. Small ones blit a cached
// texture; big ones use a gradient, which a software canvas fills faster
// than it can scale a bitmap.
function sprDisc(c, kind, x, y, r, color) {
  const s = r < 40 && sprTex(kind, color);
  if (s) { c.drawImage(s, x - r, y - r, r * 2, r * 2); return; }
  const disc = rr => {
    const g = c.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  };
  if (kind === 'g') { disc(r); return; }
  const a0 = c.globalAlpha;
  c.globalAlpha = a0 * 0.5; disc(r);
  c.globalAlpha = a0 * 0.75; disc(r * 26 / 64);
  c.globalAlpha = a0;
}

// Soft additive bloom, relative to the current alpha (internal).
function sprHalo(c, x, y, r, color, a) {
  if (!(r > 0) || !(a > 0)) return;
  const a0 = c.globalAlpha;
  c.globalAlpha = a0 * Math.min(1, a);
  sprDisc(c, 'h', x, y, r, color);
  c.globalAlpha = a0;
}

function glow(c, x, y, r, color, a = 0.5) {
  if (!(r > 0)) return;
  const a0 = c.globalAlpha;
  c.globalAlpha = a;
  sprDisc(c, 'g', x, y, r, color);
  c.globalAlpha = a0;
}

function orb(c, x, y, r, color) {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, color); g.addColorStop(1, shade(color, -0.55));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = amt < 0 ? 0 : 255, p = Math.abs(amt);
  r = Math.round((f - r) * p + r); g = Math.round((f - g) * p + g); b = Math.round((f - b) * p + b);
  return `rgb(${r},${g},${b})`;
}

// Body pass for the current path: neon bloom (shows past the keyline on dark
// ground), keyline (separates it from a bright painting), fill, rim.
function sprBody(c, fill, rim, key = 3.2, rw = 1.15, bloom) {
  c.lineJoin = 'round';
  if (bloom) {
    const a0 = c.globalAlpha, op = c.globalCompositeOperation;
    c.globalCompositeOperation = 'lighter'; c.strokeStyle = bloom;
    c.globalAlpha = a0 * 0.3; c.lineWidth = key + 4.5; c.stroke();
    c.globalAlpha = a0 * 0.4; c.lineWidth = key + 2; c.stroke();
    c.globalAlpha = a0; c.globalCompositeOperation = op;
  }
  c.strokeStyle = SPR.KEY; c.lineWidth = key; c.stroke();
  c.fillStyle = fill; c.fill();
  c.strokeStyle = rim; c.lineWidth = rw; c.stroke();
}

// Cheap deterministic flicker in [0,1] (render must not consume the seeded RNG).
function sprNoise(x) { const s = Math.sin(x * 12.9898) * 43758.5453; return s - Math.floor(s); }

function drawEnemy(c, e, t, opts = {}) {
  const d = ENEMY[e.type];
  if (!d) return;
  const r = e.r, T = typeof e.t === 'number' ? e.t : t;
  const vx = e.vx || 0, vy = e.vy || 0, sp = Math.hypot(vx, vy) || 1;
  const hx = vx / sp, hy = vy / sp, ang = Math.atan2(vy || 0.3, vx || 1);
  const appear = e.spawnT > 0 ? clamp(1 - e.spawnT / 0.6, 0, 1) : 1;
  c.save();
  // absolute alpha, as before: sprites draw at full strength unless spawning
  c.globalAlpha = appear;
  if (e.type === 'volatile' && e.fuse >= 0 && opts.showBlast) sprBlastZone(c, e, T);
  if (e.type === 'seeker') sprTrail(c, e, d);
  c.translate(e.x, e.y);
  if (appear < 1) {
    // materialise: a ring collapses onto the body as it scales in
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = d.color; c.lineWidth = 1.5;
    c.beginPath(); c.arc(0, 0, r * (1 + 2.5 * (1 - appear)), 0, SPR.TAU); c.stroke();
    const s = 0.45 + 0.55 * appear; c.scale(s, s);
  }
  c.globalCompositeOperation = 'lighter';
  sprHalo(c, 0, 0, r * 3.1, d.glow, 0.5);
  c.globalCompositeOperation = 'source-over';
  switch (e.type) {
    case 'drifter': sprDrifter(c, r, T, hx, hy, d); break;
    case 'skitter': sprSkitter(c, e, r, T, ang, d); break;
    case 'splitter': sprSplitter(c, r, T, d); break;
    case 'volatile': sprVolatile(c, e, r, T, d); break;
    case 'seeker': sprSeeker(c, r, T, ang, d); break;
  }
  c.restore();
}

// Drifter: a neon jelly. Upright dome, scalloped hem, trailing tendrils and
// two dark eyes that look where it is going.
function sprDrifter(c, r, T, hx, hy, d) {
  c.translate(0, r * 0.08);
  // tendrils lean away from the motion (thin, additive: aura, not body)
  c.globalCompositeOperation = 'lighter';
  c.lineCap = 'round'; c.lineWidth = 1.1; c.strokeStyle = d.color;
  const a0 = c.globalAlpha; c.globalAlpha = a0 * 0.75;
  c.beginPath();
  for (let i = 0; i < 3; i++) {
    const bx = (i - 1) * r * 0.62, by = r * 0.55;
    const len = r * (1.05 + 0.4 * Math.max(0, -hy)) * (i === 1 ? 1.2 : 1);
    const sw = Math.sin(T * 5 + i * 2.1) * r * 0.3;
    c.moveTo(bx, by); c.quadraticCurveTo(bx + sw, by + len * 0.5, bx - hx * r * 0.75 - sw * 0.4, by + len);
  }
  c.stroke();
  c.globalAlpha = a0; c.globalCompositeOperation = 'source-over';
  // body
  const hem = r * 0.45;
  c.beginPath();
  c.arc(0, 0, r, Math.PI, 0);
  c.lineTo(r, hem);
  for (let i = 0; i < 3; i++) {
    const x0 = r - i * (2 * r / 3), x1 = x0 - 2 * r / 3;
    c.quadraticCurveTo((x0 + x1) / 2, r * (1.02 + 0.14 * Math.sin(T * 6 + i * 1.7)), x1, hem);
  }
  c.closePath();
  const g = c.createLinearGradient(0, -r, 0, r * 0.8);
  g.addColorStop(0, '#f4feff'); g.addColorStop(0.38, d.color); g.addColorStop(1, '#0f6c99');
  sprBody(c, g, '#e9fdff', 3.2, 1.15, d.glow);
  // eyes
  const blink = sprNoise(Math.floor(T * 2.3)) > 0.96 && (T * 2.3) % 1 < 0.2 ? 0.2 : 1;
  const ex = hx * r * 0.16, ey = -r * 0.12 + hy * r * 0.12;
  c.fillStyle = '#04182a';
  c.beginPath();
  c.ellipse(-r * 0.36 + ex, ey, r * 0.21, r * 0.3 * blink, 0, 0, SPR.TAU);
  c.ellipse(r * 0.36 + ex, ey, r * 0.21, r * 0.3 * blink, 0, 0, SPR.TAU);
  c.fill();
  if (blink === 1) {
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(-r * 0.3 + ex, ey - r * 0.11, r * 0.085, 0, SPR.TAU);
    c.arc(r * 0.42 + ex, ey - r * 0.11, r * 0.085, 0, SPR.TAU);
    c.fill();
  }
}

// Skitter: a jittery six-legged bug with one big eye; it streaks when bolting.
function sprSkitter(c, e, r, T, ang, d) {
  const fast = e.burst > 0;
  c.rotate(ang);
  if (fast) {
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = d.glow; c.lineWidth = 1.2; c.lineCap = 'round';
    c.beginPath();
    for (let k = 0; k < 3; k++) { const y = (k - 1) * r * 0.5; c.moveTo(-r * 1.1, y); c.lineTo(-r * (2.4 + (k % 2) * 0.8), y); }
    c.stroke();
    c.globalCompositeOperation = 'source-over';
  }
  // legs: jointed, knees out and feet swept back, alternating gait
  const gait = T * (fast ? 36 : 15);
  c.beginPath();
  for (let s = -1; s <= 1; s += 2) for (let i = 0; i < 3; i++) {
    // grouped on the flanks (front and back stay clear) so it reads as a bug
    const a = s * (Math.PI / 2 + (i - 1) * 0.52 + Math.sin(gait + i * 2.1 + (s > 0 ? Math.PI : 0)) * 0.18);
    const ft = a + s * (0.22 + i * 0.12);
    c.moveTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6);
    c.lineTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3);
    c.lineTo(Math.cos(ft) * r * 1.62, Math.sin(ft) * r * 1.62);
  }
  // antennae
  for (let s = -1; s <= 1; s += 2) {
    const tw = Math.sin(T * 9 + s) * 0.12;
    c.moveTo(r * 0.75, s * r * 0.3); c.quadraticCurveTo(r * 1.25, s * r * 0.35, r * 1.5, s * r * (0.75 + tw));
  }
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = SPR.KEY; c.lineWidth = 3; c.stroke();
  c.strokeStyle = d.color; c.lineWidth = 1.4; c.stroke();
  // body
  c.beginPath(); c.ellipse(0, 0, r * 1.02, r * 0.8, 0, 0, SPR.TAU);
  const g = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#fff8d0'); g.addColorStop(0.45, d.color); g.addColorStop(1, '#b45f00');
  sprBody(c, g, '#fff4b8', 3.2, 1.15, d.glow);
  // the eye: wide when calm, pinned when bolting
  c.fillStyle = '#ffffff';
  c.beginPath(); c.arc(r * 0.2, 0, r * 0.5, 0, SPR.TAU); c.fill();
  c.strokeStyle = '#5a2c00'; c.lineWidth = 0.8; c.stroke();
  c.fillStyle = '#1a0c00';
  c.beginPath(); c.arc(r * 0.36, Math.sin(T * 3) * r * 0.08, r * (fast ? 0.15 : 0.25), 0, SPR.TAU); c.fill();
}

// Splitter: a cell mid-mitosis. Two lobes, two nuclei, a pulsing seam.
function sprSplitter(c, r, T, d) {
  const sep = r * (0.36 + 0.06 * Math.sin(T * 3.2)), lr = r * 0.7;
  c.rotate(T * 0.9);
  const lobes = () => {
    c.beginPath();
    c.arc(-sep, 0, lr, 0, SPR.TAU);
    c.moveTo(sep + lr, 0); c.arc(sep, 0, lr, 0, SPR.TAU);
  };
  // strokes first, fill over them: only the outer half survives, so the
  // rim traces the union of the two lobes
  lobes();
  c.lineJoin = 'round';
  const a0 = c.globalAlpha;
  c.globalCompositeOperation = 'lighter'; c.strokeStyle = d.glow;
  c.globalAlpha = a0 * 0.3; c.lineWidth = 9.3; c.stroke();
  c.globalAlpha = a0 * 0.4; c.lineWidth = 6.8; c.stroke();
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = a0;
  c.strokeStyle = SPR.KEY; c.lineWidth = 4.8; c.stroke();
  c.strokeStyle = '#e0ffd2'; c.lineWidth = 2.3; c.stroke();
  const g = c.createRadialGradient(-r * 0.25, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
  g.addColorStop(0, '#f2ffe8'); g.addColorStop(0.45, d.color); g.addColorStop(1, '#1d7a25');
  c.fillStyle = g; c.fill();
  // seam where it will divide
  const h = Math.sqrt(Math.max(0, lr * lr - sep * sep));
  c.strokeStyle = `rgba(20,90,24,${0.55 + 0.3 * Math.sin(T * 6)})`; c.lineWidth = 1;
  c.beginPath(); c.moveTo(0, -h); c.lineTo(0, h); c.stroke();
  // nuclei
  c.fillStyle = '#0c3f12';
  c.beginPath(); c.arc(-sep, 0, r * 0.27, 0, SPR.TAU); c.arc(sep, 0, r * 0.27, 0, SPR.TAU); c.fill();
  c.fillStyle = '#c8ffb0';
  c.beginPath(); c.arc(-sep - r * 0.07, -r * 0.08, r * 0.09, 0, SPR.TAU); c.arc(sep - r * 0.07, -r * 0.08, r * 0.09, 0, SPR.TAU); c.fill();
}

// Volatile: a spiked mine with a hot core. When its fuse is lit it rattles,
// flashes faster and faster and its spikes lengthen.
function sprVolatile(c, e, r, T, d) {
  const F = TUNE.volatileFuse, fusing = e.fuse >= 0;
  const k = fusing ? clamp(1 - e.fuse / F, 0, 1) : 0;
  const hot = fusing ? Math.floor((k * k * 14 + k * 6) * 2) % 2 : 0;
  if (fusing) {
    c.translate((sprNoise(T * 7.1) - 0.5) * 1.6 * k, (sprNoise(T * 5.3 + 3) - 0.5) * 1.6 * k);
    c.globalCompositeOperation = 'lighter';
    sprHalo(c, 0, 0, r * (3.2 + k * 2 + hot), hot ? '#ffffff' : '#ff3a1a', 0.45 + 0.35 * k);
    c.globalCompositeOperation = 'source-over';
  }
  const rot = T * (fusing ? 4 : 1.3), n = 8, br = r * 0.8, tip = r * (1.24 + 0.14 * k), hw = 0.24;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + i / n * SPR.TAU;
    c.lineTo(Math.cos(a - hw) * br, Math.sin(a - hw) * br);
    c.lineTo(Math.cos(a) * tip, Math.sin(a) * tip);
    c.lineTo(Math.cos(a + hw) * br, Math.sin(a + hw) * br);
    c.arc(0, 0, br, a + hw, a + SPR.TAU / n - hw);
  }
  c.closePath();
  // a dark shell between a hot core and bright spikes reads as a mine
  const g = c.createRadialGradient(0, 0, r * 0.1, 0, 0, tip);
  g.addColorStop(0, hot ? '#ffffff' : '#fff1a0'); g.addColorStop(0.2, hot ? '#ffe0d0' : '#ffb040');
  g.addColorStop(0.32, hot ? '#ff6040' : '#d0300c'); g.addColorStop(0.42, hot ? '#ff3020' : '#420904');
  g.addColorStop(0.58, hot ? '#ff3020' : '#5a1206'); g.addColorStop(0.68, hot ? '#ffd0c0' : '#ff6a3a');
  g.addColorStop(1, hot ? '#ffffff' : '#ffd0a0');
  sprBody(c, g, hot ? '#ffffff' : '#ffd2a8', 3.2, 1.1, d.glow);
  // rivets on the shell
  c.fillStyle = hot ? '#ffffff' : '#ffb070';
  c.beginPath();
  for (let i = 0; i < 4; i++) { const a = rot + (i + 0.5) / 4 * SPR.TAU; c.moveTo(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56); c.arc(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56, r * 0.08, 0, SPR.TAU); }
  c.fill();
  const pulse = fusing ? 1 : 0.75 + 0.25 * Math.sin(T * 9);
  c.fillStyle = hot ? '#ff1a0a' : '#fff6c0';
  c.beginPath(); c.arc(0, 0, r * 0.3 * pulse, 0, SPR.TAU); c.fill();
  if (fusing) {
    // countdown arc hugging the body
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = '#fff0c0'; c.lineWidth = 1.6; c.lineCap = 'round';
    c.beginPath(); c.arc(0, 0, r * 1.75, -Math.PI / 2, -Math.PI / 2 + SPR.TAU * (1 - k)); c.stroke();
  }
}

// The Volatile's true reach while its fuse burns: a translucent danger zone of
// radius TUNE.volatileBlast with a countdown arc on its rim, and a red lock on
// every enemy it will take with it.
function sprBlastZone(c, e, T) {
  const R = TUNE.volatileBlast, F = TUNE.volatileFuse, x = e.x, y = e.y;
  const k = clamp(1 - e.fuse / F, 0, 1);
  const hot = Math.floor((k * k * 14 + k * 6) * 2) % 2;
  c.save();
  c.beginPath(); c.rect(0, 0, FIELD_W, FIELD_H); c.clip();   // never spill over the HUD
  const g = c.createRadialGradient(x, y, R * 0.15, x, y, R);
  g.addColorStop(0, 'rgba(255,60,30,0)');
  g.addColorStop(0.7, `rgba(255,50,30,${0.06 + 0.1 * k})`);
  g.addColorStop(1, `rgba(255,70,40,${0.2 + 0.2 * k + hot * 0.08})`);
  c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, SPR.TAU); c.fill();
  // dark keyline keeps the edge legible over a bright painting
  c.strokeStyle = 'rgba(20,0,0,0.55)'; c.lineWidth = 4.5; c.stroke();
  c.globalCompositeOperation = 'lighter';
  // rim with rotating hazard ticks
  c.strokeStyle = `rgba(255,70,40,${0.6 + 0.4 * k})`; c.lineWidth = 2;
  c.beginPath(); c.arc(x, y, R, 0, SPR.TAU); c.stroke();
  c.lineWidth = 3; c.setLineDash([4, 10]); c.lineDashOffset = -T * 40;
  c.strokeStyle = `rgba(255,120,70,${0.35 + 0.4 * k})`;
  c.beginPath(); c.arc(x, y, R - 4, 0, SPR.TAU); c.stroke();
  c.setLineDash([]);
  // countdown: what is left of the fuse, sweeping away
  c.strokeStyle = hot ? '#ffffff' : '#ffe2a0'; c.lineWidth = 3.2; c.lineCap = 'round';
  c.beginPath(); c.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + SPR.TAU * (1 - k)); c.stroke();
  // doomed neighbours
  if (typeof G !== 'undefined' && G.enemies) {
    c.strokeStyle = hot ? '#ffffff' : '#ff4a3a'; c.lineWidth = 1.5; c.lineCap = 'butt';
    c.beginPath();
    for (const o of G.enemies) {
      if (o === e || o.dead || Math.hypot(o.x - x, o.y - y) >= R) continue;
      const s = o.r + 4, q = 3.5;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const cx = o.x + sx * s, cy = o.y + sy * s;
        c.moveTo(cx, cy - sy * q); c.lineTo(cx, cy); c.lineTo(cx - sx * q, cy);
      }
    }
    c.stroke();
  }
  c.restore();
}

// Seeker trail: a tapered additive ribbon that fades behind it.
function sprTrail(c, e, d) {
  const tr = e.trail;
  if (!tr || tr.length < 2) return;
  c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  c.strokeStyle = d.glow;
  const a0 = c.globalAlpha, n = tr.length;
  for (let i = 1; i < n; i++) {
    const f = i / n;
    c.globalAlpha = a0 * 0.6 * f; c.lineWidth = e.r * 1.5 * f;
    c.beginPath(); c.moveTo(tr[i - 1][0], tr[i - 1][1]); c.lineTo(tr[i][0], tr[i][1]); c.stroke();
  }
  c.globalAlpha = a0; c.globalCompositeOperation = 'source-over';
}

// Seeker: a notched hunter dart with a magenta lens and an engine glow.
function sprSeeker(c, r, T, ang, d) {
  c.rotate(ang);
  c.globalCompositeOperation = 'lighter';
  sprHalo(c, -r * 0.6, 0, r * (1.1 + 0.2 * Math.sin(T * 30)), '#d070ff', 0.9);
  c.globalCompositeOperation = 'source-over';
  c.beginPath();
  c.moveTo(r * 1.4, 0); c.lineTo(-r * 0.95, r * 1.02); c.lineTo(-r * 0.38, 0); c.lineTo(-r * 0.95, -r * 1.02);
  c.closePath();
  const g = c.createLinearGradient(-r, 0, r * 1.4, 0);
  g.addColorStop(0, '#3a1272'); g.addColorStop(0.55, d.color); g.addColorStop(1, '#f6eaff');
  sprBody(c, g, '#f3e6ff', 3.2, 1.15, d.glow);
  // spine
  c.strokeStyle = 'rgba(40,10,80,0.6)'; c.lineWidth = 0.9;
  c.beginPath(); c.moveTo(-r * 0.38, 0); c.lineTo(r * 1.1, 0); c.stroke();
  // lens
  c.globalCompositeOperation = 'lighter';
  sprHalo(c, r * 0.28, 0, r * 0.95, '#ff3df2', 0.9);
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#ff3df2'; c.beginPath(); c.arc(r * 0.28, 0, r * 0.3, 0, SPR.TAU); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(r * 0.33, 0, r * 0.13, 0, SPR.TAU); c.fill();
}

// ── The Warden ──────────────────────────────────────────────
// Drawn from b.r. Layers, outside in: presence (aura, god-rays, heartbeat
// pulses, an orbit ring), a dark moat, an octagon of armour plates, the core
// and an eye that tracks the cursor. Phase 1 is composed magenta; 2 hot
// orange, cracked and shedding plates; 3 furious red/white with flares and an
// exposed core. Dying escalates until the shell bursts apart in light.
function drawWarden(c, b, t, cursor) {
  const r = b.r, T = b.t || t, TAU = SPR.TAU;
  const ph = clamp(b.phase | 0 || 1, 1, 3), P = SPR.ward[ph];
  const dk = b.dying >= 0 ? clamp(b.dying / 2.2, 0, 1) : -1;
  const appear = b.spawnT > 0 ? clamp(1 - b.spawnT, 0, 1) : 1;
  const teleMax = b.teleMax > 0 ? b.teleMax : 0.9;
  const tp = b.tele > 0 && dk < 0 ? clamp(1 - b.tele / teleMax, 0, 1) : -1;   // wind-up progress
  const hurt = b.hurt > 0 ? clamp(b.hurt / 0.4, 0, 1) : 0;
  const flick = ph === 3 ? 0.7 + 0.6 * sprNoise(Math.floor(T * 24)) : 1;
  c.save();
  c.globalAlpha = appear;
  if (tp >= 0 && b.volley) sprWardenLanes(c, b, tp, P, T);
  const jit = dk >= 0 ? 1 + dk * 4.5 : ph === 3 ? 0.8 : 0;
  c.translate(b.x + (sprNoise(T * 13.7) - 0.5) * 2 * jit, b.y + (sprNoise(T * 11.3 + 5) - 0.5) * 2 * jit);
  if (appear < 1) { const s = 0.3 + 0.7 * appear; c.scale(s, s); }
  const a0 = c.globalAlpha;

  // presence: far larger than the body, and it grows with each phase
  c.globalCompositeOperation = 'lighter';
  const big = r * (5.2 + ph * 0.6) * (ph === 3 ? 0.9 + 0.15 * flick : 1);
  c.globalAlpha = a0 * Math.min(1, (0.45 + ph * 0.1) * flick);
  sprDisc(c, 'g', 0, 0, big, P.aura);
  c.globalAlpha = a0;
  sprHalo(c, 0, 0, r * 2.1, P.rim, 0.45);
  sprWardenRays(c, r, T, ph, P, flick);
  const beat = [0, 1.9, 1.25, 0.7][ph], bf = (T / beat) % 1;
  c.strokeStyle = P.rim; c.lineWidth = 0.6 + 2.6 * (1 - bf);
  c.globalAlpha = a0 * 0.6 * (1 - bf) * (1 - bf);
  c.beginPath(); c.arc(0, 0, r * (1.15 + 2.8 * bf), 0, TAU); c.stroke();
  c.globalAlpha = a0;
  sprWardenOrbit(c, r, T, ph, P);
  c.globalCompositeOperation = 'source-over';
  // dark moat: separates the rim from a bright painting behind it
  const moat = c.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 1.3);
  moat.addColorStop(0, 'rgba(0,0,0,0.8)'); moat.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = moat; c.beginPath(); c.arc(0, 0, r * 1.3, 0, TAU); c.fill();

  // core: dark shell with energy that brightens with phase and wind-up
  const coreHot = Math.max(ph === 3 ? 0.7 : ph === 2 ? 0.4 : 0.15, tp >= 0 ? tp : 0, dk >= 0 ? 0.5 + dk * 0.5 : 0);
  const cg = c.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 0.7);
  cg.addColorStop(0, P.mid); cg.addColorStop(0.65, P.deep); cg.addColorStop(1, '#050005');
  c.fillStyle = cg; c.beginPath(); c.arc(0, 0, r * 0.7, 0, TAU); c.fill();
  c.globalCompositeOperation = 'lighter';
  sprHalo(c, 0, 0, r * (0.8 + coreHot * 0.5), ph === 1 && tp < 0 ? P.rim : P.hot, 0.3 + coreHot * 0.6);
  sprWardenVeins(c, r, T, ph, P, coreHot);
  if (ph > 1 || dk >= 0) {
    // exposed core energy: a molten band that shows through shed plates
    c.strokeStyle = P.hot; c.lineWidth = r * 0.26;
    c.globalAlpha = a0 * (ph === 3 ? 0.55 + 0.35 * flick : 0.45);
    c.beginPath(); c.arc(0, 0, r * 0.82, 0, TAU); c.stroke();
    c.strokeStyle = P.rim; c.lineWidth = r * 0.36; c.globalAlpha = a0 * 0.5;
    c.stroke();
    c.globalAlpha = a0;
  }
  // wind-up: the core brightens beneath the shell
  if (tp >= 0) sprHalo(c, 0, 0, r * (0.9 + 0.8 * tp), '#ffffff', 0.2 + 0.6 * tp * tp);
  c.globalCompositeOperation = 'source-over';

  // death throes: light bursts out from behind the breaking shell
  if (dk >= 0) { c.globalCompositeOperation = 'lighter'; sprWardenDeathLight(c, r, T, P, dk); c.globalCompositeOperation = 'source-over'; }
  sprWardenArmour(c, r, T, ph, P, dk, hurt, flick);
  sprWardenEye(c, b, r, T, ph, P, cursor, tp, dk, hurt);

  c.globalCompositeOperation = 'lighter';
  if (tp >= 0) {
    // charge-up: a ring contracts onto the shell as the core brightens
    c.strokeStyle = P.hot; c.lineWidth = 1.2 + 1.8 * tp;
    c.globalAlpha = a0 * (0.3 + 0.55 * tp);
    c.beginPath(); c.arc(0, 0, r * (2.8 - 1.7 * tp), 0, TAU); c.stroke();
    // motes drawn inward
    c.fillStyle = P.lite;
    for (let i = 0; i < 16; i++) {
      const f = (T * 1.6 + i / 16 * 2.3) % 1, a = i * 2.39996 + T * 0.4, rad = r * (1.15 + 1.7 * (1 - f));
      c.globalAlpha = a0 * Math.min(1, tp * 1.5) * f;
      c.beginPath(); c.arc(Math.cos(a) * rad, Math.sin(a) * rad, 1 + f * 1.5, 0, TAU); c.fill();
    }
    c.globalAlpha = a0;
  }
  if (hurt > 0) sprHalo(c, 0, 0, r * 2.2, '#ffffff', 0.75 * hurt);
  if (dk >= 0) sprWardenDeathCracks(c, r, P, dk);
  c.restore();
}

// Slow god-rays around the Warden.
function sprWardenRays(c, r, T, ph, P, flick) {
  const n = 7 + ph * 3, rot = T * (0.06 + ph * 0.05), len = r * (3.6 + ph * 0.7);
  const g = c.createRadialGradient(0, 0, r * 0.6, 0, 0, len);
  g.addColorStop(0, P.lite); g.addColorStop(1, 'rgba(0,0,0,0)');   // two stops: the fast path
  const a0 = c.globalAlpha;
  c.globalAlpha = a0 * (0.16 + ph * 0.06) * flick;
  c.fillStyle = g; c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + i / n * SPR.TAU + Math.sin(T * 0.7 + i) * 0.08, w = 0.05 + 0.04 * sprNoise(i + 0.5);
    const l = len * (0.6 + 0.4 * sprNoise(i * 3.7 + (ph === 3 ? Math.floor(T * 8) : 0)));
    c.moveTo(Math.cos(a - w) * r * 0.6, Math.sin(a - w) * r * 0.6);
    c.lineTo(Math.cos(a) * l, Math.sin(a) * l);
    c.lineTo(Math.cos(a + w) * r * 0.6, Math.sin(a + w) * r * 0.6);
  }
  c.fill();
  c.globalAlpha = a0;
}

// Counter-rotating orbit ring with ticks: a boss halo, broken up by rage.
function sprWardenOrbit(c, r, T, ph, P) {
  const R = r * 1.5, rot = -T * (0.3 + ph * 0.15), a0 = c.globalAlpha;
  c.strokeStyle = P.rim; c.lineWidth = 1.4;
  c.globalAlpha = a0 * (ph === 3 ? 0.45 + 0.4 * sprNoise(Math.floor(T * 18)) : 0.7);
  c.beginPath();
  const span = ph === 1 ? 1.75 : ph === 2 ? 1.25 : 0.8;
  for (let i = 0; i < 3; i++) { const a = rot + i / 3 * SPR.TAU; c.moveTo(Math.cos(a) * R, Math.sin(a) * R); c.arc(0, 0, R, a, a + span); }
  c.stroke();
  c.lineWidth = 1.6; c.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = -rot * 0.5 + i / 24 * SPR.TAU, l = i % 3 ? 0.06 : 0.16;
    c.moveTo(Math.cos(a) * R * 1.1, Math.sin(a) * R * 1.1);
    c.lineTo(Math.cos(a) * R * (1.1 + l), Math.sin(a) * R * (1.1 + l));
  }
  c.globalAlpha = a0 * 0.45; c.stroke();
  c.globalAlpha = a0;
}

// Energy veins in the core, pulsing.
function sprWardenVeins(c, r, T, ph, P, hot) {
  const n = 6 + ph * 2, a0 = c.globalAlpha;
  c.strokeStyle = P.hot; c.lineWidth = 0.9 + ph * 0.35; c.lineCap = 'round';
  c.globalAlpha = a0 * (0.2 + hot * 0.7) * (0.7 + 0.3 * Math.sin(T * 5));
  c.beginPath();
  for (let i = 0; i < n; i++) {
    let a = i / n * SPR.TAU + T * 0.2, rad = r * 0.2;
    c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    for (let s = 1; s <= 3; s++) {
      a += (sprNoise(i * 7 + s) - 0.5) * 0.7; rad = r * (0.2 + s / 3 * 0.46);
      c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
  }
  c.stroke();
  c.globalAlpha = a0;
}

// The armour: an octagon of heavy bevelled plates. Cracked in phase 2+, shed
// in gaps (the loose plates tumble alongside), flaring in phase 3 and flying
// apart while dying.
function sprWardenArmour(c, r, T, ph, P, dk, hurt, flick) {
  const TAU = SPR.TAU, segs = 8, span = TAU / segs, rot = T * (0.22 + ph * 0.2);
  const shed = ph === 1 ? 0 : ph === 2 ? 0b00100010 : 0b01101010;   // which plates are gone
  const ri = r * 0.66, rs = r * 0.8, w = span * 0.86;
  const pol = (a, d) => [Math.cos(a) * d, Math.sin(a) * d];
  const plate = (a, ox, oy, tilt) => {
    const am = a + w / 2;
    c.save(); c.translate(ox, oy);
    if (tilt) { const [px, py] = pol(am, rs); c.translate(px, py); c.rotate(tilt); c.translate(-px, -py); }
    c.beginPath();
    // one face of an armoured octagon: a straight, heavy outer edge
    c.moveTo(...pol(a, ri)); c.lineTo(...pol(a, r)); c.lineTo(...pol(a + w, r)); c.lineTo(...pol(a + w, ri));
    c.arc(0, 0, ri, a + w, a, true); c.closePath();
    c.restore();
  };
  const g = c.createRadialGradient(0, 0, ri, 0, 0, r);
  g.addColorStop(0, P.deep); g.addColorStop(0.3, P.mid); g.addColorStop(0.7, P.rim); g.addColorStop(1, P.lite);
  const kd = dk >= 0 ? Math.pow(dk, 1.5) : 0;
  const a0 = c.globalAlpha;
  // shed plates tumble around the body as debris
  if (ph > 1 && dk < 0) {
    let j = 0;
    for (let i = 0; i < segs; i++) {
      if (!(shed >> i & 1) || j++ > 1) continue;
      const a = rot * 0.5 + i * span + 0.5, d = r * (1.7 + 0.15 * Math.sin(T * 1.3 + i));
      c.save(); c.translate(...pol(a + w / 2, d)); c.scale(0.5, 0.5); c.rotate(T * (0.9 + i * 0.1));
      c.translate(...pol(a + w / 2, -r * 0.82));
      plate(a, 0, 0, 0);
      c.globalAlpha = a0 * 0.7;
      c.strokeStyle = SPR.KEY; c.lineWidth = 3; c.stroke(); c.fillStyle = P.mid; c.fill();
      c.strokeStyle = P.rim; c.lineWidth = 1.6; c.stroke();
      c.restore();
    }
    c.globalAlpha = a0;
  }
  c.lineJoin = 'round'; c.lineCap = 'round';
  for (let i = 0; i < segs; i++) {
    if (dk < 0 && shed >> i & 1) continue;
    const a = rot + i * span, am = a + w / 2;
    const o = kd * r * (0.5 + 1.1 * sprNoise(i * 1.3)), tilt = kd * (sprNoise(i * 2.1) - 0.5) * 4;
    const [ox, oy] = pol(am, o);
    plate(a, ox, oy, tilt);
    c.strokeStyle = SPR.KEY; c.lineWidth = 3.2; c.stroke();
    // the gradient travels with a flying plate (paths are fixed when built)
    c.save(); c.translate(ox, oy); c.fillStyle = hurt > 0.45 ? '#ffffff' : g; c.fill(); c.restore();
    c.strokeStyle = hurt > 0 ? '#ffffff' : P.lite; c.lineWidth = 1.3; c.stroke();
    // bevel: a second edge inside the face, and two rivets
    c.save(); c.translate(ox, oy);
    c.strokeStyle = P.deep; c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(...pol(a + 0.07, r * 0.8)); c.lineTo(...pol(a + w - 0.07, r * 0.8)); c.stroke();
    c.fillStyle = P.deep; c.beginPath();
    for (const f of [0.22, 0.78]) { const [rx, ry] = pol(a + w * f, r * 0.72); c.moveTo(rx + 1, ry); c.arc(rx, ry, r * 0.045, 0, TAU); }
    c.fill();
    c.restore();
    if (ph >= 2 || dk >= 0) {
      // glowing crack through the plate
      const m = a + w * (0.2 + 0.25 * sprNoise(i * 4.1));
      c.save(); c.translate(ox, oy);
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = P.hot; c.lineWidth = ph === 3 || dk >= 0 ? 1.6 : 1.2;
      c.beginPath();
      c.moveTo(...pol(m + 0.05, r * 0.86));
      c.lineTo(...pol(m + 0.16, r * 0.8)); c.lineTo(...pol(m + 0.02, r * 0.74)); c.lineTo(...pol(m + 0.12, r * 0.67));
      if (ph === 3 || dk >= 0) { c.moveTo(...pol(m + 0.16, r * 0.8)); c.lineTo(...pol(m + 0.3, r * 0.77)); }
      c.stroke();
      c.restore();
    }
  }
  // a machined bezel between plates and core
  c.strokeStyle = P.rim; c.lineWidth = 1.2; c.globalAlpha = a0 * (dk >= 0 ? 1 - dk : 0.9);
  c.beginPath(); c.arc(0, 0, ri - 1, 0, TAU); c.stroke();
  c.globalAlpha = a0;
  // phase 3: flares lick out off the plates (additive: aura, not body)
  if (ph === 3 && dk < 0) {
    c.globalCompositeOperation = 'lighter';
    const fg = c.createRadialGradient(0, 0, r * 0.85, 0, 0, r * 2);
    fg.addColorStop(0, '#ffffff'); fg.addColorStop(0.3, P.rim); fg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = fg; c.globalAlpha = a0 * 0.9 * flick;
    c.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = -T * 0.9 + i / 16 * TAU, l = r * (1.4 + 0.55 * sprNoise(Math.floor(T * 12) + i * 3.3)), fw = 0.1;
      c.moveTo(...pol(a - fw, r * 0.9));
      c.quadraticCurveTo(...pol(a, r * 1.15), ...pol(a + 0.14, l));
      c.quadraticCurveTo(...pol(a + 0.05, r * 1.1), ...pol(a + fw, r * 0.9));
    }
    c.fill();
    c.globalAlpha = a0;
    c.globalCompositeOperation = 'source-over';
  }
}

// The eye: an almond with a striated iris and a slit pupil that tracks the
// cursor; the slit narrows with rage and blooms open in a wind-up.
function sprWardenEye(c, b, r, T, ph, P, cursor, tp, dk, hurt) {
  const TAU = SPR.TAU;
  let ea = 0, ed = 0;
  if (cursor) {
    const ex = (cursor.cx + 0.5) * CELL - b.x, ey = (cursor.cy + 0.5) * CELL - b.y;
    ea = Math.atan2(ey, ex); ed = Math.min(1, Math.hypot(ex, ey) / (r * 3));
  }
  if (dk >= 0) { ea = T * 9; ed = 0.5 + 0.5 * sprNoise(Math.floor(T * 20)); }
  const blink = ph === 1 && tp < 0 && dk < 0 && Math.sin(T * 0.9) > 0.97 ? 0.15 : 1;
  const w = r * 0.6, h = r * (ph === 3 ? 0.42 : 0.36) * blink;
  const almond = () => {
    c.beginPath();
    c.moveTo(-w, 0); c.quadraticCurveTo(0, -h * 2, w, 0); c.quadraticCurveTo(0, h * 2, -w, 0); c.closePath();
  };
  c.globalCompositeOperation = 'lighter';
  sprHalo(c, 0, 0, r * 0.9, P.rim, 0.5);
  c.globalCompositeOperation = 'source-over';
  almond();
  c.strokeStyle = SPR.KEY; c.lineWidth = 3.2; c.stroke();
  c.fillStyle = hurt > 0.45 ? '#ffffff' : ph === 3 ? '#fff6f2' : ph === 2 ? '#fff2e0' : '#ffeef6'; c.fill();
  c.save(); c.clip();
  if (ph > 1 || dk >= 0) {
    // bloodshot: veins creep in from the corners as it angers
    c.strokeStyle = ph === 3 || dk >= 0 ? 'rgba(220,20,20,0.75)' : 'rgba(220,80,30,0.55)'; c.lineWidth = 0.8;
    c.beginPath();
    for (let i = 0; i < (ph === 3 ? 8 : 4); i++) {
      const s = i % 2 ? 1 : -1, y0 = (sprNoise(i * 2.7) - 0.5) * h * 1.4;
      c.moveTo(s * w, y0 * 0.3);
      c.lineTo(s * w * 0.75, y0 * 0.7 + (sprNoise(i * 5.1) - 0.5) * h * 0.4);
      c.lineTo(s * w * 0.5, y0);
    }
    c.stroke();
  }
  const ix = Math.cos(ea) * r * 0.22 * ed, iy = Math.sin(ea) * r * 0.1 * ed, ir = r * 0.3;
  const ig = c.createRadialGradient(ix, iy, ir * 0.15, ix, iy, ir);
  const irisC = tp > 0.6 ? '#ffffff' : tp >= 0 ? P.hot : P.iris;
  ig.addColorStop(0, ph === 3 || tp >= 0 ? '#ffffff' : P.lite); ig.addColorStop(0.5, irisC); ig.addColorStop(1, shade(P.iris, -0.55));
  c.fillStyle = ig; c.beginPath(); c.arc(ix, iy, ir, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(40,0,10,0.45)'; c.lineWidth = 0.8;
  c.beginPath();
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.moveTo(ix + Math.cos(a) * ir * 0.45, iy + Math.sin(a) * ir * 0.45); c.lineTo(ix + Math.cos(a) * ir * 0.92, iy + Math.sin(a) * ir * 0.92); }
  c.stroke();
  const pw = r * (tp >= 0 ? 0.05 + 0.1 * tp : ph === 3 ? 0.035 : ph === 2 ? 0.055 : 0.075);
  c.fillStyle = '#0a0004';
  c.beginPath(); c.ellipse(ix, iy, pw, ir * 0.86, 0, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.9)';
  c.beginPath(); c.arc(ix - ir * 0.42, iy - ir * 0.42, r * 0.065, 0, TAU); c.fill();
  c.restore();
  almond();
  c.strokeStyle = P.lite; c.lineWidth = 1.3; c.stroke();
}

// Death throes: plates fly (in the armour pass), the core goes white-hot,
// cracks race outward and beams of light burst through, faster and faster.
function sprWardenDeathLight(c, r, T, P, k) {
  const TAU = SPR.TAU, a0 = c.globalAlpha;
  const beams = Math.floor(3 + k * 15), len = r * (1.8 + k * 5.5);
  const g = c.createRadialGradient(0, 0, r * 0.2, 0, 0, len);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, P.fade);   // two stops: the fast path
  c.fillStyle = g;
  for (const [wm, am] of [[2.2, 0.35], [0.7, 1]]) {
    c.globalAlpha = a0 * am * (0.5 + 0.5 * k);
    c.beginPath();
    for (let i = 0; i < beams; i++) {
      const a = sprNoise(i * 9.1) * TAU + T * 0.25 * (i % 2 ? 1 : -1), bw = (0.025 + 0.045 * k * sprNoise(i * 1.7)) * wm;
      const l = len * (0.5 + 0.5 * sprNoise(i * 5.3));
      c.moveTo(0, 0); c.lineTo(Math.cos(a - bw) * l, Math.sin(a - bw) * l); c.lineTo(Math.cos(a + bw) * l, Math.sin(a + bw) * l);
    }
    c.fill();
  }
  c.globalAlpha = a0;
  sprHalo(c, 0, 0, r * (1.4 + k * 2.6), '#ffffff', 0.4 + 0.6 * k);
}

function sprWardenDeathCracks(c, r, P, k) {
  const TAU = SPR.TAU, a0 = c.globalAlpha;
  // cracks race across the shell, white-hot
  c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.lineCap = 'round';
  c.beginPath();
  for (let i = 0; i < 7; i++) {
    let a = i / 7 * TAU + 0.3, rad = r * 0.15;
    c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    const reach = r * (0.3 + 1.1 * Math.min(1, k * 1.4));
    for (let s = 1; s <= 4; s++) {
      a += (sprNoise(i * 3 + s * 7) - 0.5) * 0.8; rad = r * 0.15 + (reach - r * 0.15) * s / 4;
      c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
  }
  c.stroke();
  sprHalo(c, 0, 0, r * 1.1, '#ffffff', 0.3 + 0.5 * k);
  if (k > 0.8) sprHalo(c, 0, 0, r * 7, '#ffffff', (k - 0.8) * 4);
  c.globalAlpha = a0;
}

// C2 volley telegraph: every spark lane, from the rim to the wall it will hit,
// growing brighter and more solid as the wind-up runs out. Lanes are stroked
// in three distance bands of solid colour (cheaper than gradient strokes on
// a software canvas), bright near the boss and fading outward.
function sprWardenLanes(c, b, p, P, T) {
  const v = b.volley, n = v.n | 0, rings = Math.max(1, v.rings | 0), step = +v.step || 0, off = +v.off || 0;
  if (n <= 0) return;
  const TAU = SPR.TAU, r = b.r, grid = typeof G !== 'undefined' && G.grid;
  const a0 = c.globalAlpha, maxL = 900;
  const bands = [[r + 6, r + 110, 1], [r + 110, r + 230, 0.5], [r + 230, r + 380, 0.2]];
  c.save();
  c.globalCompositeOperation = 'lighter'; c.lineCap = 'butt';
  for (let k = 0; k < rings; k++) {
    // ray-cast each lane to the first solid cell: sparks die there
    const lanes = [];
    for (let i = 0; i < n; i++) {
      const a = off + k * step + i / n * TAU, dx = Math.cos(a), dy = Math.sin(a);
      let L = r * 8;
      if (grid) {
        L = maxL;
        for (let d = r; d < maxL; d += 4) {
          if (grid.get(Math.floor((b.x + dx * d) / CELL), Math.floor((b.y + dy * d) / CELL))) { L = d; break; }
        }
      }
      lanes.push([dx, dy, L]);
    }
    const kf = 1 - k * 0.22;
    bands.forEach(([d0, d1, bf], j) => {
      c.beginPath();
      for (const [dx, dy, L] of lanes) {
        if (L <= d0) continue;
        const e = Math.min(L, d1);
        c.moveTo(b.x + dx * d0, b.y + dy * d0); c.lineTo(b.x + dx * e, b.y + dy * e);
      }
      // wide danger band (first ring, nearer bands only: it is the costly
      // pass), then a bright core that goes from dashed to solid
      c.setLineDash([]);
      if (k === 0 && j < 2) {
        c.strokeStyle = P.glow; c.globalAlpha = a0 * (0.14 + 0.4 * p) * bf; c.lineWidth = 2.5 + 3.5 * p;
        c.stroke();
      }
      if (p < 0.7) { c.setLineDash([9, 3 + 9 * (1 - p)]); c.lineDashOffset = -T * 90; }
      c.strokeStyle = P.hot; c.globalAlpha = a0 * (0.3 + 0.65 * p) * kf * bf; c.lineWidth = 0.9 + 1.4 * p;
      c.stroke();
    });
  }
  c.setLineDash([]);
  // spark ghosts on the rim, where the first ring will emerge
  c.fillStyle = '#ffffff'; c.globalAlpha = a0 * (0.4 + 0.6 * p);
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = off + i / n * TAU, x = b.x + Math.cos(a) * (r + 4), y = b.y + Math.sin(a) * (r + 4), rr = 1.2 + 1.6 * p;
    c.moveTo(x + rr, y); c.arc(x, y, rr, 0, TAU);
  }
  c.fill();
  c.restore();
  c.globalAlpha = a0;
}

// ── Pickups ─────────────────────────────────────────────────
// Pickups speak a different shape language from the swarm: hard-edged
// badges with corner brackets and a glint (gifts), spinning hex medallions
// (coins). Nothing round, no eyes.
function drawPickup(c, p, t) {
  const col = p.color(), TAU = SPR.TAU;
  const fade = p.life < 3 ? (Math.floor(p.life * 8) % 2 ? 0.35 : 1) : 1;
  const ph = t * 3 + (p.t || 0) * 2;
  c.save(); c.globalAlpha = fade;
  c.translate(p.x, p.y);
  c.globalCompositeOperation = 'lighter';
  sprHalo(c, 0, 0, 21, col, 0.42);
  c.globalCompositeOperation = 'source-over';
  if (p.kind === 'coin') {
    const bad = p.value < 1, sx = Math.max(0.18, Math.abs(Math.cos(ph)));
    c.save(); c.scale(sx, 1);
    c.beginPath();
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; c.lineTo(Math.cos(a) * 9.5, Math.sin(a) * 9.5); }
    c.closePath();
    const g = c.createLinearGradient(0, -9, 0, 9);
    if (bad) { g.addColorStop(0, '#ffb0b8'); g.addColorStop(0.45, col); g.addColorStop(1, '#7a0a18'); }
    else { g.addColorStop(0, '#fff8c8'); g.addColorStop(0.45, col); g.addColorStop(1, '#a06800'); }
    sprBody(c, g, bad ? '#ffd0d4' : '#fff6c0', 3, 1.2);
    c.beginPath();
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; c.lineTo(Math.cos(a) * 6.6, Math.sin(a) * 6.6); }
    c.closePath(); c.strokeStyle = bad ? 'rgba(90,0,10,0.55)' : 'rgba(110,60,0,0.5)'; c.lineWidth = 1; c.stroke();
    c.restore();
    if (sx > 0.55) {
      c.fillStyle = bad ? '#3a0006' : '#2a1600'; c.font = `900 9px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(bad ? '½' : '×' + p.value, 0, 0.5);
    }
    if (bad) {
      // a trap: a red warning ring pulses around it
      c.strokeStyle = `rgba(255,60,80,${0.35 + 0.3 * Math.sin(t * 8)})`; c.lineWidth = 1.2; c.setLineDash([3, 3]);
      c.beginPath(); c.arc(0, 0, 13.5, 0, TAU); c.stroke(); c.setLineDash([]);
    }
  } else {
    // gift: a bevelled badge carrying its icon
    const s = 8.2;
    c.beginPath(); roundRectPath(c, -s, -s, s * 2, s * 2, 3);
    const g = c.createLinearGradient(0, -s, 0, s);
    g.addColorStop(0, shade(col, 0.6)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.45));
    sprBody(c, g, '#ffffff', 3, 1.2);
    // sheen sweeping across
    c.save(); c.clip();
    const sw = ((ph * 0.35) % 2.4 - 0.7) * s * 2;
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.beginPath(); c.moveTo(sw - 3, -s); c.lineTo(sw + 2, -s); c.lineTo(sw - 6, s); c.lineTo(sw - 11, s); c.fill();
    c.restore();
    drawGiftIcon(c, p.value, 0, 0.3, 0.62, '#140a26');
    // corner brackets breathe around the badge
    const q = s + 3.5 + 1.2 * Math.sin(ph * 1.4), l = 3.4;
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = col; c.lineWidth = 1.4; c.lineCap = 'round';
    c.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      c.moveTo(sx * q, sy * (q - l)); c.lineTo(sx * q, sy * q); c.lineTo(sx * (q - l), sy * q);
    }
    c.stroke();
    // glint
    const gl = Math.max(0, Math.sin(ph * 0.9)) ** 6;
    if (gl > 0.05) {
      c.strokeStyle = '#ffffff'; c.lineWidth = 1; c.globalAlpha *= gl;
      c.beginPath(); c.moveTo(s - 1, -s - 5); c.lineTo(s - 1, -s + 3); c.moveTo(s - 5, -s - 1); c.lineTo(s + 3, -s - 1); c.stroke();
    }
  }
  c.restore();
}

function roundRectPath(c, x, y, w, h, r) {
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

function drawGiftIcon(c, kind, x, y, s, color) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = color; c.strokeStyle = color; c.lineWidth = 2.5; c.lineCap = 'round'; c.lineJoin = 'round';
  switch (kind) {
    case 'overdrive':
      c.beginPath(); c.moveTo(-7, -6); c.lineTo(-1, 0); c.lineTo(-7, 6); c.moveTo(0, -6); c.lineTo(6, 0); c.lineTo(0, 6); c.stroke(); break;
    case 'stasis':
      c.beginPath(); c.arc(0, 0, 6.5, 0, 7); c.stroke();
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -4.5); c.moveTo(0, 0); c.lineTo(3, 2); c.stroke(); break;
    case 'lightning':
      c.beginPath(); c.moveTo(2, -9); c.lineTo(-5, 1); c.lineTo(0, 1); c.lineTo(-2, 9); c.lineTo(5, -1); c.lineTo(0, -1); c.closePath(); c.fill(); break;
    case 'life':
      c.beginPath(); c.moveTo(0, 7); c.bezierCurveTo(-10, -1, -5, -9, 0, -4); c.bezierCurveTo(5, -9, 10, -1, 0, 7); c.fill(); break;
    case 'shield':
      c.beginPath(); c.moveTo(0, -8); c.lineTo(7, -5); c.lineTo(6, 3); c.lineTo(0, 8); c.lineTo(-6, 3); c.lineTo(-7, -5); c.closePath(); c.fill(); break;
  }
  c.restore();
}
