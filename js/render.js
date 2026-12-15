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
    return revealBevel(c, g);
  }
  const c = genReveal(i + 1, hue, boss);
  return revealBevel(c, c.getContext('2d'));
}

// Hairline bevel on every cell (one layer pixel): the captured art reads as
// a clean painting with a faint mosaic, not a painting behind a grid. Baked
// into the reveal once per stage (light top and left edges, then dark bottom
// and right ones, exactly as a tile drew them), so a tile costs one blit.
function revealBevel(c, g) {
  const h = 1 / LS, W = FIELD_W, H = FIELD_H;
  g.save(); g.setTransform(LS, 0, 0, LS, 0, 0);
  g.beginPath();
  for (let y = 0; y < ROWS; y++) g.rect(0, y * CELL, W, h);
  for (let x = 0; x < COLS; x++) g.rect(x * CELL, 0, h, H);
  g.fillStyle = 'rgba(255,255,255,0.09)'; g.fill();
  g.beginPath();
  for (let y = 0; y < ROWS; y++) g.rect(0, y * CELL + CELL - h, W, h);
  for (let x = 0; x < COLS; x++) g.rect(x * CELL + CELL - h, 0, h, H);
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fill();
  g.restore();
  return c;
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
// It is all smooth gradient, so the canvas is half the field's resolution
// (an eighth of a layer's pixels); every consumer draws it scaled to fit. A
// full-size layer costs a stage start several milliseconds to rasterise.
function genBackground(hue) {
  const sw = FIELD_W / 2, sh = FIELD_H / 2;
  const s = document.createElement('canvas'); s.width = sw; s.height = sh;
  const g = s.getContext('2d'); g.setTransform(sw / FIELD_W, 0, 0, sh / FIELD_H, 0, 0);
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
  return s;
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
  // the reveal carries the cell's hairline bevel already (see revealBevel)
  g.drawImage(reveal, px * LS, py * LS, CELL * LS, CELL * LS, px, py, CELL, CELL);
}

// ── Sprites ─────────────────────────────────────────────────
// Neon vector sprites. Every body sits on a soft dark backing and is one
// crisp path: a dark keyline that separates it from any painting, grid tint
// or boss aura, a saturated gradient fill and a bright rim. Additive halos
// around it are aura only: the body never depends on blending to read.
// Bodies are drawn true to size: every silhouette, legs and tendrils
// included, fits the hit circle e.r, so a body only meets a wall it touches.
const SPR = {
  TAU: Math.PI * 2,
  KEY: 'rgba(2,3,12,0.9)',
  tex: new Map(),
  lanePre: false, laneWarden: false,    // which pass drew the Warden's lanes this frame
  // Warden palette per phase. 1: composed, glossy magenta armour. 2: hot
  // orange, cracked. 3: furious, charred black plates with white-hot edges
  // around a white-hot core and eye, so it never melts into a red field.
  ward: [null,
    { rim: '#ff4fa8', lite: '#ffc2e2', glow: '#ff0077', deep: '#2a0219', mid: '#a0124f', iris: '#e01274', aura: '#ff1a8c', hot: '#ffd6ec', fade: 'rgba(255,0,119,0)',
      plate: ['#3a0628', '#a0124f', '#ff4fa8', '#ffd0e8'], edge: '#ffc2e2', molten: '#ff4fa8', lane: '#ff3d9e', laneLite: '#ffc8e6' },
    { rim: '#ff8a2a', lite: '#ffd9a8', glow: '#ff4d00', deep: '#2c0c02', mid: '#a83a06', iris: '#ff6a00', aura: '#ff5a10', hot: '#ffe2b0', fade: 'rgba(255,77,0,0)',
      plate: ['#2c0c02', '#8a2e04', '#ff7a1a', '#ffcf90'], edge: '#ffd9a8', molten: '#ff8a2a', lane: '#ff6a10', laneLite: '#ffdcb0' },
    { rim: '#ff3a2a', lite: '#ffd0c8', glow: '#ff1408', deep: '#160202', mid: '#5a0806', iris: '#ff1a1a', aura: '#ff2a14', hot: '#ffa048', fade: 'rgba(255,20,8,0)',
      plate: ['#080101', '#1e0303', '#4a0806', '#ff6a2a'], edge: '#ffa070', molten: '#ff4a14', lane: '#ff2a1a', laneLite: '#ffc4b8' }],
};

// Cached radial textures, so a glow costs one drawImage instead of a new
// gradient. All the palette's textures are built when this file loads (see
// the end of the file); a colour first seen later is built once, and once
// the cache is full an unseen colour falls back to a plain gradient.
function sprTex(kind, color) {
  const key = kind + color;
  let s = SPR.tex.get(key);
  if (s || SPR.tex.size >= 96) return s || null;
  s = document.createElement('canvas'); s.width = s.height = 128;
  const g = s.getContext('2d');
  const disc = (rad, a, plateau) => {
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, rad);
    grd.addColorStop(0, color); if (plateau) grd.addColorStop(plateau, color); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = a; g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  };
  if (kind === 'g') disc(64, 1);
  else if (kind === 's') disc(64, 1, 0.5);                                              // backing: solid core, soft edge
  else { g.globalCompositeOperation = 'lighter'; disc(64, 0.5); disc(26, 0.75); }   // bloom: hot centre, long soft tail
  SPR.tex.set(key, s);
  return s;
}

// A radial glow of radius r at the current alpha. Small ones blit a cached
// texture; big ones use a gradient, which a software canvas fills faster
// than it can scale a bitmap.
function sprDisc(c, kind, x, y, r, color) {
  const s = r < 40 && sprTex(kind, color);
  if (s) { c.drawImage(s, x - r, y - r, r * 2, r * 2); return; }
  const disc = (rr, plateau) => {
    const g = c.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, color); if (plateau) g.addColorStop(plateau, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  };
  if (kind === 'g' || kind === 's') { disc(r, kind === 's' ? 0.5 : 0); return; }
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

// Light, not a disc: a pool with a steep, smooth falloff (no visible edge)
// around the origin, in the current blend mode. Colour is a #rrggbb hex.
function sprLight(c, r, color, a) {
  if (!(r > 0) || !(a > 0)) return;
  const n = parseInt(color.slice(1), 16), rgb = `${n >> 16},${(n >> 8) & 255},${n & 255}`;
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, `rgba(${rgb},${Math.min(1, a).toFixed(3)})`);
  g.addColorStop(0.3, `rgba(${rgb},${(a * 0.42).toFixed(3)})`);
  g.addColorStop(0.62, `rgba(${rgb},${(a * 0.12).toFixed(3)})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2);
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
function sprBody(c, fill, rim, key = 3.6, rw = 1.3, bloom) {
  c.lineJoin = 'round';
  if (bloom) {
    const a0 = c.globalAlpha, op = c.globalCompositeOperation;
    c.globalCompositeOperation = 'lighter'; c.strokeStyle = bloom;
    c.globalAlpha = a0 * 0.3; c.lineWidth = key + 4.5; c.stroke();
    c.globalAlpha = a0 * 0.45; c.lineWidth = key + 2; c.stroke();
    c.globalAlpha = a0; c.globalCompositeOperation = op;
  }
  c.strokeStyle = SPR.KEY; c.lineWidth = key; c.stroke();
  c.fillStyle = fill; c.fill();
  c.strokeStyle = rim; c.lineWidth = rw; c.stroke();
}

// Cheap deterministic flicker in [0,1] (render must not consume the seeded RNG).
function sprNoise(x) { const s = Math.sin(x * 12.9898) * 43758.5453; return s - Math.floor(s); }
// A lit fuse's flash cadence: 0/1, faster and faster as k runs 0 → 1.
function sprBeat(k) { return Math.floor((k * k * 14 + k * 6) * 2) % 2; }

function drawEnemy(c, e, t, opts = {}) {
  const d = ENEMY[e.type];
  if (!d) return;
  const r = e.r, T = typeof e.t === 'number' ? e.t : t;
  // On the field, the first enemy drawn lays the ground telegraphs under the
  // whole swarm, and the last one locks onto the doomed over it.
  const field = !!opts.showBlast && typeof G !== 'undefined' && !!G.enemies;
  if (field && G.enemies[0] === e) sprGroundPass(c, t);
  const vx = e.vx || 0, vy = e.vy || 0, sp = Math.hypot(vx, vy) || 1;
  const hx = vx / sp, hy = vy / sp, ang = Math.atan2(vy || 0.3, vx || 1);
  const appear = e.spawnT > 0 ? clamp(1 - e.spawnT / 0.6, 0, 1) : 1;
  c.save();
  // absolute alpha, as before: sprites draw at full strength unless spawning
  c.globalAlpha = appear;
  if (e.type === 'seeker') sprTrail(c, e, d);
  c.translate(e.x, e.y);
  if (appear < 1) {
    // materialise: a ring collapses onto the body as it scales in
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = d.color; c.lineWidth = 1.5;
    c.beginPath(); c.arc(0, 0, r * (1 + 2.5 * (1 - appear)), 0, SPR.TAU); c.stroke();
    c.globalCompositeOperation = 'source-over';
    const s = 0.45 + 0.55 * appear; c.scale(s, s);
  }
  if (field && e.type === 'volatile' && !(e.fuse >= 0)) sprTrapMeter(c, e, r, T);
  // aura, then a soft dark backing that cuts it (and any tint beneath) away
  // from the body, then the body: it keeps its own colour on any ground
  c.globalCompositeOperation = 'lighter';
  sprHalo(c, 0, 0, r * 2.5, d.glow, 0.42);
  c.globalCompositeOperation = 'source-over';
  const a0 = c.globalAlpha;
  c.globalAlpha = a0 * 0.9; sprDisc(c, 's', 0, 0, r * 1.6, '#000000'); c.globalAlpha = a0;
  switch (e.type) {
    case 'drifter': sprDrifter(c, r, T, hx, hy, d); break;
    case 'skitter': sprSkitter(c, e, r, T, ang, d); break;
    case 'splitter': sprSplitter(c, r, T, d); break;
    case 'volatile': sprVolatile(c, e, r, T, d); break;
    case 'seeker': sprSeeker(c, r, T, ang, d); break;
  }
  c.restore();
  if (field && G.enemies[G.enemies.length - 1] === e) sprDoomPass(c);
}

// Drifter: a neon jelly. Upright dome, scalloped hem, trailing tendrils and
// two dark eyes that look where it is going. Saturated cyan, top to hem.
// Dome, hem and tendrils all sit inside the hit circle.
function sprDrifter(c, r, T, hx, hy, d) {
  const R = r * 0.94, cy = -r * 0.06, hem = r * 0.24;
  // tendrils trail a little behind the motion; keyed like the body so they hold
  c.lineCap = 'round';
  c.beginPath();
  for (let i = 0; i < 3; i++) {
    const bx = (i - 1) * r * 0.48, by = r * 0.26;
    const end = r * (i === 1 ? 0.97 : 0.84) - Math.max(0, hy) * r * 0.08;
    const sw = Math.sin(T * 5 + i * 2.1) * r * 0.1, lean = -hx * r * 0.12;
    c.moveTo(bx, by); c.quadraticCurveTo(bx + sw * 2, (by + end) / 2, bx + lean - sw, end);
  }
  c.strokeStyle = SPR.KEY; c.lineWidth = 2.7; c.stroke();
  c.strokeStyle = '#3fd8ff'; c.lineWidth = 1.3; c.stroke();
  // body: a dome on straight flanks, then three scallops
  c.beginPath();
  c.arc(0, cy, R, Math.PI, 0);
  c.lineTo(R, hem);
  for (let i = 0; i < 3; i++) {
    const x0 = R - i * (2 * R / 3), x1 = x0 - 2 * R / 3;
    c.quadraticCurveTo((x0 + x1) / 2, r * (0.5 + 0.06 * Math.sin(T * 6 + i * 1.7)), x1, hem);
  }
  c.closePath();
  const g = c.createLinearGradient(0, cy - R, 0, hem + r * 0.2);
  g.addColorStop(0, '#c8f8ff'); g.addColorStop(0.34, '#2ed3ff'); g.addColorStop(1, '#0a5c9e');
  sprBody(c, g, '#b8f4ff', 3.4, 1.3, d.glow);
  // eyes
  const blink = sprNoise(Math.floor(T * 2.3)) > 0.96 && (T * 2.3) % 1 < 0.2 ? 0.2 : 1;
  const ex = hx * r * 0.14, ey = -r * 0.16 + hy * r * 0.1;
  c.fillStyle = '#021226';
  c.beginPath();
  c.ellipse(-r * 0.33 + ex, ey, r * 0.2, r * 0.28 * blink, 0, 0, SPR.TAU);
  c.ellipse(r * 0.33 + ex, ey, r * 0.2, r * 0.28 * blink, 0, 0, SPR.TAU);
  c.fill();
  if (blink === 1) {
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(-r * 0.27 + ex, ey - r * 0.1, r * 0.085, 0, SPR.TAU);
    c.arc(r * 0.39 + ex, ey - r * 0.1, r * 0.085, 0, SPR.TAU);
    c.fill();
  }
}

// Skitter: a wasp-striped beetle seen from above, long body pointing where
// it runs: a small head with mandibles in front, a big striped abdomen
// behind, six jointed legs splayed out to the sides in a tripod gait. No
// part of it is radial, so it can never read as the Volatile's spiked disc.
// It streaks when bolting. Legs, head and tail stay inside the hit circle.
function sprSkitter(c, e, r, T, ang, d) {
  const fast = e.burst > 0, TAU = SPR.TAU;
  c.rotate(ang);
  if (fast) {
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = d.glow; c.lineWidth = 1.3; c.lineCap = 'round';
    c.beginPath();
    for (let k = 0; k < 3; k++) { const y = (k - 1) * r * 0.34; c.moveTo(-r * 0.98, y); c.lineTo(-r * (2 + (k % 2) * 0.7), y); }
    c.stroke();
    c.globalCompositeOperation = 'source-over';
  }
  // legs: hips on the flanks, knees out wide, feet reaching fore and aft;
  // alternate tripods swing in turn
  const gait = T * (fast ? 34 : 14);
  c.beginPath();
  for (let s = -1; s <= 1; s += 2) for (let i = 0; i < 3; i++) {
    const sw = Math.sin(gait + (i % 2 ? Math.PI : 0) + (s > 0 ? Math.PI : 0)) * r * 0.12;
    const hx = r * (0.2 - i * 0.24), kx = r * (0.3 - i * 0.34) + sw * 0.5, fx = r * (0.56 - i * 0.62) + sw;
    c.moveTo(hx, s * r * 0.3);
    c.lineTo(kx, s * r * 0.78);
    c.lineTo(fx, s * r * (0.9 - Math.abs(i - 1) * 0.08));
  }
  // mandibles
  for (let s = -1; s <= 1; s += 2) {
    const tw = Math.sin(T * 9 + s) * 0.05;
    c.moveTo(r * 0.8, s * r * 0.14); c.quadraticCurveTo(r * 1.0, s * r * 0.2, r * 0.97, s * r * (0.02 + tw));
  }
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = SPR.KEY; c.lineWidth = 3.8; c.stroke();
  c.strokeStyle = '#ffc21a'; c.lineWidth = 2.1; c.stroke();
  // abdomen: a long egg, tapering to the tail
  c.beginPath();
  c.moveTo(r * 0.34, 0);
  c.bezierCurveTo(r * 0.34, -r * 0.68, -r * 0.66, -r * 0.72, -r * 0.98, 0);
  c.bezierCurveTo(-r * 0.66, r * 0.72, r * 0.34, r * 0.68, r * 0.34, 0);
  c.closePath();
  const g = c.createLinearGradient(0, -r * 0.56, 0, r * 0.56);
  g.addColorStop(0, '#fff6b0'); g.addColorStop(0.4, '#ffcc10'); g.addColorStop(1, '#c06000');
  sprBody(c, g, '#fff2a0', 3.6, 1.3, d.glow);
  // wasp bands across the abdomen, clipped to it
  c.save(); c.clip();
  c.strokeStyle = '#2a1000'; c.lineWidth = r * 0.17; c.lineCap = 'butt';
  c.beginPath();
  for (const x of [-r * 0.06, -r * 0.46]) { c.moveTo(x - r * 0.12, -r * 0.8); c.quadraticCurveTo(x + r * 0.12, 0, x - r * 0.12, r * 0.8); }
  c.stroke();
  c.restore();
  // head: a darker amber bead with two bright eyes looking ahead
  c.beginPath(); c.ellipse(r * 0.58, 0, r * 0.32, r * 0.3, 0, 0, TAU);
  const hg = c.createLinearGradient(0, -r * 0.28, 0, r * 0.28);
  hg.addColorStop(0, '#ffe070'); hg.addColorStop(1, '#a04800');
  sprBody(c, hg, '#ffe68a', 3.2, 1.2);
  c.fillStyle = '#1a0800';
  c.beginPath(); c.arc(r * 0.66, -r * 0.13, r * 0.12, 0, TAU); c.arc(r * 0.66, r * 0.13, r * 0.12, 0, TAU); c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath(); c.arc(r * 0.7, -r * 0.15, r * 0.05, 0, TAU); c.arc(r * 0.7, r * 0.11, r * 0.05, 0, TAU); c.fill();
}

// Splitter: a cell mid-mitosis. Two lobes, two nuclei, a pulsing seam.
function sprSplitter(c, r, T, d) {
  const sep = r * (0.31 + 0.05 * Math.sin(T * 3.2)), lr = r * 0.6;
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
  c.globalAlpha = a0 * 0.3; c.lineWidth = 9; c.stroke();
  c.globalAlpha = a0 * 0.45; c.lineWidth = 6.8; c.stroke();
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = a0;
  c.strokeStyle = SPR.KEY; c.lineWidth = 5.2; c.stroke();
  c.strokeStyle = '#c8ffb4'; c.lineWidth = 2.6; c.stroke();
  const g = c.createRadialGradient(-r * 0.22, -r * 0.34, r * 0.08, 0, 0, r * 0.95);
  g.addColorStop(0, '#d8ffc8'); g.addColorStop(0.42, '#4ef03a'); g.addColorStop(1, '#0e6c1a');
  c.fillStyle = g; c.fill();
  // seam where it will divide
  const h = Math.sqrt(Math.max(0, lr * lr - sep * sep));
  c.strokeStyle = `rgba(10,70,16,${0.6 + 0.3 * Math.sin(T * 6)})`; c.lineWidth = 1.1;
  c.beginPath(); c.moveTo(0, -h); c.lineTo(0, h); c.stroke();
  // nuclei
  c.fillStyle = '#063a0e';
  c.beginPath(); c.arc(-sep, 0, r * 0.25, 0, SPR.TAU); c.arc(sep, 0, r * 0.25, 0, SPR.TAU); c.fill();
  c.fillStyle = '#c8ffb0';
  c.beginPath(); c.arc(-sep - r * 0.07, -r * 0.08, r * 0.085, 0, SPR.TAU); c.arc(sep - r * 0.07, -r * 0.08, r * 0.085, 0, SPR.TAU); c.fill();
}

// Volatile: a spiked mine, a hot core in a dark shell with amber spikes (they
// stay distinct from any red grid or painting). Lit, it rattles, flashes
// faster and faster and its spikes lengthen.
function sprVolatile(c, e, r, T, d) {
  const F = TUNE.volatileFuse, fusing = e.fuse >= 0;
  const k = fusing ? clamp(1 - e.fuse / F, 0, 1) : 0;
  const hot = fusing ? sprBeat(k) : 0;
  if (fusing) {
    c.translate((sprNoise(T * 7.1) - 0.5) * 1.6 * k, (sprNoise(T * 5.3 + 3) - 0.5) * 1.6 * k);
    c.globalCompositeOperation = 'lighter';
    sprHalo(c, 0, 0, r * (3 + k * 1.6 + hot), hot ? '#ffffff' : '#ff3a1a', 0.45 + 0.35 * k);
    c.globalCompositeOperation = 'source-over';
  }
  const rot = T * (fusing ? 4 : 1.3), n = 8, br = r * 0.7, tip = r * (1.03 + 0.12 * k), hw = 0.26;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + i / n * SPR.TAU;
    c.lineTo(Math.cos(a - hw) * br, Math.sin(a - hw) * br);
    c.lineTo(Math.cos(a) * tip, Math.sin(a) * tip);
    c.lineTo(Math.cos(a + hw) * br, Math.sin(a + hw) * br);
    c.arc(0, 0, br, a + hw, a + SPR.TAU / n - hw);
  }
  c.closePath();
  // a dark shell between a hot core and bright red spikes reads as a mine;
  // the pale rim and a heavy keyline cut it out of lava, hatch or tint
  const g = c.createRadialGradient(0, 0, r * 0.1, 0, 0, tip);
  g.addColorStop(0, hot ? '#ffffff' : '#fff4c0'); g.addColorStop(0.2, hot ? '#ffe0d0' : '#ffb040');
  g.addColorStop(0.32, hot ? '#ff6040' : '#e02a0c'); g.addColorStop(0.42, hot ? '#ff3020' : '#300404');
  g.addColorStop(0.58, hot ? '#ff3020' : '#460a04'); g.addColorStop(0.68, hot ? '#ffd0c0' : '#ff2a12');
  g.addColorStop(1, hot ? '#ffffff' : '#ff6a3a');
  sprBody(c, g, hot ? '#ffffff' : '#ffd8c4', 4.2, 1.4, d.glow);
  // rivets on the shell
  c.fillStyle = hot ? '#ffffff' : '#ffb070';
  c.beginPath();
  for (let i = 0; i < 4; i++) { const a = rot + (i + 0.5) / 4 * SPR.TAU; c.moveTo(Math.cos(a) * r * 0.47, Math.sin(a) * r * 0.47); c.arc(Math.cos(a) * r * 0.47, Math.sin(a) * r * 0.47, r * 0.07, 0, SPR.TAU); }
  c.fill();
  const pulse = fusing ? 1 : 0.75 + 0.25 * Math.sin(T * 9);
  c.fillStyle = hot ? '#ff1a0a' : '#fff6c0';
  c.beginPath(); c.arc(0, 0, r * 0.27 * pulse, 0, SPR.TAU); c.fill();
  if (fusing) {
    // countdown arc hugging the body, on a dark keyline
    c.lineCap = 'round';
    c.beginPath(); c.arc(0, 0, r * 1.75, -Math.PI / 2, -Math.PI / 2 + SPR.TAU * (1 - k));
    c.strokeStyle = SPR.KEY; c.lineWidth = 3.4; c.stroke();
    c.strokeStyle = hot ? '#ffffff' : '#ffe27a'; c.lineWidth = 1.7; c.stroke();
  }
}

// The trap meter: before it is trapped, a Volatile whose pocket is within 3x
// the trap size wears a segmented ring that fills as the pocket shrinks, so
// players learn that sealing it in is what lights it. Faint when the pocket
// is still big, nothing on an open field.
function sprTrapMeter(c, e, r, T) {
  const lim = TUNE.volatileTrapCells, p = e.pocket;
  if (!(p > lim && p <= lim * 3)) return;
  const f = clamp((lim * 3 - p) / (lim * 2), 0, 1), TAU = SPR.TAU;
  const R = r * 2.3, n = 8, span = TAU / n, gp = 0.2, lit = f * n, a0 = c.globalAlpha;
  const pulse = f > 0.55 ? 0.72 + 0.28 * Math.sin(T * (8 + 10 * f)) : 1;
  const segs = m => {
    c.beginPath();
    for (let i = 0; i < m; i++) {
      const s = -Math.PI / 2 + i * span + gp / 2, L = (span - gp) * Math.min(1, m === n ? 1 : lit - i);
      c.moveTo(Math.cos(s) * R, Math.sin(s) * R); c.arc(0, 0, R, s, s + L);
    }
  };
  c.lineCap = 'butt';
  segs(n);
  c.strokeStyle = 'rgba(8,2,6,0.7)'; c.globalAlpha = a0 * (0.35 + 0.5 * f); c.lineWidth = 4.2; c.stroke();
  c.strokeStyle = '#ff9a5a'; c.globalAlpha = a0 * (0.16 + 0.14 * f); c.lineWidth = 1.8; c.stroke();
  if (lit > 0.02) {
    segs(Math.ceil(lit));
    c.strokeStyle = '#ffc24a'; c.globalAlpha = a0 * (0.4 + 0.6 * f) * pulse; c.lineWidth = 2.2; c.stroke();
  }
  c.globalAlpha = a0;
}

// Ground-level telegraphs, laid once per frame under the whole swarm (from
// the first enemy's draw call): the Volatile blast zones, then the Warden's
// lanes, so an enemy standing in one keeps its own colours on top.
function sprGroundPass(c, t) {
  for (const o of G.enemies) if (o.type === 'volatile' && o.fuse >= 0 && !o.dead) sprBlastZone(c, o, typeof o.t === 'number' ? o.t : t);
  const b = G.boss;
  if (SPR.laneWarden) { SPR.laneWarden = false; return; }   // the Warden was drawn first and already laid them
  if (b && !b.dead && !(b.dying >= 0) && sprLanesLive(b)) {
    c.save();
    c.globalAlpha = b.spawnT > 0 ? clamp(1 - b.spawnT, 0, 1) : 1;
    sprWardenLanes(c, b, SPR.ward[clamp(b.phase | 0 || 1, 1, 3)], b.t || t);
    c.restore();
    SPR.lanePre = true;
  }
}

// The Volatile's true reach while its fuse burns. Built to read over the
// brightest painting, without ever out-reding the mine itself: the zone is
// darkened and hatched in smoked amber (dark bands, each with a thin amber
// edge), amber shock rings race out to its rim (faster as the fuse burns),
// the rim is a hot line on a dark keyline, and the fuse that is left sweeps
// away along it in gold.
function sprBlastZone(c, e, T) {
  const R = TUNE.volatileBlast, F = TUNE.volatileFuse, x = e.x, y = e.y, TAU = SPR.TAU;
  const k = clamp(1 - e.fuse / F, 0, 1), hot = sprBeat(k);
  c.save();
  c.beginPath(); c.rect(0, 0, FIELD_W, FIELD_H); c.clip();   // never spill over the HUD
  c.beginPath(); c.arc(x, y, R, 0, TAU);
  c.fillStyle = `rgba(10,5,2,${(0.42 + 0.14 * k).toFixed(3)})`; c.fill();
  c.save(); c.clip();
  // hazard hatch, marching: smoked bands with an amber leading edge
  const hs = 15, hw = 6, sh = (T * 22) % hs;
  c.beginPath();
  for (let s = -2 * R - hs + sh; s < 2 * R; s += hs) {
    c.moveTo(x + s - R, y - R); c.lineTo(x + s + hw - R, y - R); c.lineTo(x + s + hw + R, y + R); c.lineTo(x + s + R, y + R); c.closePath();
  }
  c.fillStyle = `rgba(0,0,0,${(0.3 + 0.1 * k).toFixed(3)})`; c.fill();
  c.beginPath();
  for (let s = -2 * R - hs + sh; s < 2 * R; s += hs) { c.moveTo(x + s - R, y - R); c.lineTo(x + s + R, y + R); }
  c.globalCompositeOperation = 'lighter';
  c.strokeStyle = `rgba(255,170,40,${(0.16 + 0.14 * k + 0.08 * hot).toFixed(3)})`; c.lineWidth = 1.3; c.stroke();
  // the blast, previewed: shock rings race from the core to the rim
  c.lineWidth = 2.5;
  for (let j = 0; j < 2; j++) {
    const f = (T * (1.1 + 3.4 * k) + j * 0.5) % 1;
    c.strokeStyle = `rgba(255,196,90,${(0.5 * (1 - f) * (0.45 + 0.55 * k)).toFixed(3)})`;
    c.beginPath(); c.arc(x, y, Math.max(1, R * f), 0, TAU); c.stroke();
  }
  c.restore();
  // rim: a dark keyline with a red glow band, under a hot line that flashes with the fuse
  c.beginPath(); c.arc(x, y, R, 0, TAU);
  c.strokeStyle = 'rgba(6,0,4,0.88)'; c.lineWidth = 8; c.stroke();
  c.globalCompositeOperation = 'lighter';
  c.strokeStyle = `rgba(255,36,12,${(0.3 + 0.25 * k).toFixed(3)})`; c.lineWidth = 7; c.stroke();
  c.strokeStyle = hot ? '#ffffff' : '#ff5a36'; c.lineWidth = 2; c.stroke();
  // countdown: the fuse that is left, sweeping away along the rim
  c.globalCompositeOperation = 'source-over';
  const a1 = -Math.PI / 2 + TAU * (1 - k);
  c.lineCap = 'round';
  c.beginPath(); c.arc(x, y, R, -Math.PI / 2, a1);
  c.strokeStyle = '#ffd84a'; c.lineWidth = 4.4; c.stroke();
  const hx = x + Math.cos(a1) * R, hy = y + Math.sin(a1) * R;
  c.globalCompositeOperation = 'lighter';
  sprHalo(c, hx, hy, 14, '#ffffff', 0.9);
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(hx, hy, 3, 0, TAU); c.fill();
  c.restore();
}

// Every enemy a burning fuse will take with it gets a red lock, pincers
// closing in, and a tether back to its Volatile. Drawn over the swarm, from
// the last enemy's draw call.
function sprDoomPass(c) {
  const R = TUNE.volatileBlast, F = TUNE.volatileFuse, TAU = SPR.TAU;
  for (const v of G.enemies) {
    if (v.type !== 'volatile' || !(v.fuse >= 0) || v.dead) continue;
    const k = clamp(1 - v.fuse / F, 0, 1), hot = sprBeat(k), T = typeof v.t === 'number' ? v.t : 0;
    const col = hot ? '#ffffff' : '#ff3a1a';   // the pincers flash with the fuse; the lock stays red
    for (const o of G.enemies) {
      if (o === v || o.dead) continue;
      const dx = o.x - v.x, dy = o.y - v.y, D = Math.hypot(dx, dy);
      if (D >= R) continue;
      const ux = D > 0 ? dx / D : 1, uy = D > 0 ? dy / D : 0, q = o.r + 6.5 - 1.5 * k;
      c.save();
      c.lineCap = 'round'; c.lineJoin = 'round';
      // tether
      const t0 = v.r + 7, t1 = D - q - 3;
      c.beginPath();
      if (t1 > t0) { c.moveTo(v.x + ux * t0, v.y + uy * t0); c.lineTo(v.x + ux * t1, v.y + uy * t1); }
      // lock ring
      c.moveTo(o.x + q, o.y); c.arc(o.x, o.y, q, 0, TAU);
      c.strokeStyle = 'rgba(8,0,4,0.85)'; c.lineWidth = 4.6; c.stroke();
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = '#ff3a1a'; c.lineWidth = 2.2; c.stroke();
      c.globalCompositeOperation = 'source-over';
      // pincers closing in
      c.beginPath();
      const rot = T * 2.4, d0 = q + 1.5, d1 = q + 9 - 2.5 * k;
      for (let i = 0; i < 4; i++) {
        const a = rot + i * TAU / 4, ca = Math.cos(a), sa = Math.sin(a);
        c.moveTo(o.x + ca * d0, o.y + sa * d0);
        c.lineTo(o.x + ca * d1 - sa * 4.4, o.y + sa * d1 + ca * 4.4);
        c.lineTo(o.x + ca * d1 + sa * 4.4, o.y + sa * d1 - ca * 4.4);
        c.closePath();
      }
      c.strokeStyle = 'rgba(8,0,4,0.9)'; c.lineWidth = 2.6; c.stroke();
      c.fillStyle = col; c.fill();
      c.restore();
    }
  }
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
  sprHalo(c, -r * 0.45, 0, r * (1 + 0.2 * Math.sin(T * 30)), '#d070ff', 0.9);
  c.globalCompositeOperation = 'source-over';
  c.beginPath();
  c.moveTo(r * 1.06, 0); c.lineTo(-r * 0.72, r * 0.76); c.lineTo(-r * 0.28, 0); c.lineTo(-r * 0.72, -r * 0.76);
  c.closePath();
  const g = c.createLinearGradient(-r * 0.75, 0, r * 1.06, 0);
  g.addColorStop(0, '#2a0a6a'); g.addColorStop(0.5, '#9a48ff'); g.addColorStop(1, '#dcc0ff');
  sprBody(c, g, '#d8c0ff', 3.6, 1.3, d.glow);
  // spine
  c.strokeStyle = 'rgba(30,6,70,0.65)'; c.lineWidth = 0.9;
  c.beginPath(); c.moveTo(-r * 0.28, 0); c.lineTo(r * 0.82, 0); c.stroke();
  // lens
  c.globalCompositeOperation = 'lighter';
  sprHalo(c, r * 0.18, 0, r * 0.85, '#ff3df2', 0.9);
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#ff3df2'; c.beginPath(); c.arc(r * 0.18, 0, r * 0.27, 0, SPR.TAU); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(r * 0.23, 0, r * 0.12, 0, SPR.TAU); c.fill();
}

// ── The Warden ──────────────────────────────────────────────
// Drawn from b.r. Layers, outside in: a compact presence (soft light, god-
// rays, heartbeat, orbit ring; compact so it never washes over the swarm), a
// dark moat around a crisp dark outline disc that cuts the body out of any
// field, lane or flame, thorns, an octagon of armour plates, the core and an
// eye that tracks the cursor. Each phase changes the silhouette as well as
// the palette:
//   1 composed: glossy magenta plates, all intact, long calm orbit arcs, rays.
//   2 hot orange: cracked, two plates shed, four thorns break out.
//   3 furious: charred black plates rattling loose, white-hot along their
//     outer edges, four shed (a white-hot seam shows through), a ring of
//     flickering hot-rimmed thorns and flames (behind the shell) turn it
//     into a spiked star, a brow slams down into a scowl, and the core and
//     eye burn white-hot: high contrast on phase 3's red arena.
// Dying escalates until the shell bursts apart in light.
function drawWarden(c, b, t, cursor) {
  const r = b.r, T = b.t || t, TAU = SPR.TAU;
  const ph = clamp(b.phase | 0 || 1, 1, 3), P = SPR.ward[ph];
  const dk = b.dying >= 0 ? clamp(b.dying / 2.2, 0, 1) : -1;
  const appear = b.spawnT > 0 ? clamp(1 - b.spawnT, 0, 1) : 1;
  const teleMax = b.teleMax > 0 ? b.teleMax : 0.9;
  const tp = b.tele > 0 && dk < 0 ? clamp(1 - b.tele / teleMax, 0, 1) : -1;   // wind-up progress
  const ch = tp >= 0 ? tp : 0;                                                 // charge, 0 when idle
  const roar = dk < 0 && b.phaseT >= 0 && b.phaseT < 0.35 ? 1 - b.phaseT / 0.35 : 0;   // a new phase flashes the shell
  const hurt = Math.max(b.hurt > 0 ? clamp(b.hurt / 0.4, 0, 1) : 0, roar);
  const flick = ph === 3 ? 0.72 + 0.28 * sprNoise(Math.floor(T * 24)) : 1;
  const rot = T * (0.22 + ph * 0.2), rec = clamp(b.recoil || 0, 0, 1);
  c.save();
  // on the field, its light stays on the field
  if (typeof G !== 'undefined' && G.boss === b) { c.beginPath(); c.rect(0, 0, FIELD_W, FIELD_H); c.clip(); }
  c.globalAlpha = appear;
  // the volley's lanes, unless the ground pass already laid them under the swarm
  if (SPR.lanePre) SPR.lanePre = false;
  else if (dk < 0 && sprLanesLive(b)) { sprWardenLanes(c, b, P, T); SPR.laneWarden = true; }
  const jit = dk >= 0 ? 1 + dk * 4.5 : ph === 3 ? 1.1 + 0.8 * ch : 0;
  c.translate(b.x + (sprNoise(T * 13.7) - 0.5) * 2 * jit, b.y + (sprNoise(T * 11.3 + 5) - 0.5) * 2 * jit);
  // it pops in as it spawns, draws itself up as it charges and swells as each ring fires
  const sc = (appear < 1 ? 0.3 + 0.7 * appear : 1) * (1 + 0.05 * rec + 0.04 * ch);
  if (sc !== 1) c.scale(sc, sc);
  const a0 = c.globalAlpha;

  // presence: compact and saturated, but it grows with each phase and with
  // the charge; it backs off while a ring fires, so it never stacks with the
  // muzzle flash
  c.globalCompositeOperation = 'lighter';
  sprLight(c, r * (2.3 + ph * 0.3 + 0.3 * ch), P.aura, [0, 0.4, 0.4, 0.3][ph] * flick * (1 - 0.5 * rec) * (1 + 0.6 * ch));
  sprHalo(c, 0, 0, r * 1.8, P.rim, (ph === 3 ? 0.2 : 0.3 + 0.35 * ch) * (1 - 0.5 * rec));
  if (ph < 3) sprWardenRays(c, r, T, ph, P);
  // heartbeat ring (idle only: a wind-up draws energy in, not out)
  const beat = [0, 1.9, 1.25, 0.7][ph], bf = (T / beat) % 1;
  c.strokeStyle = P.rim; c.lineWidth = 0.6 + 2.4 * (1 - bf);
  c.globalAlpha = a0 * 0.55 * (1 - bf) * (1 - bf) * (1 - ch);
  c.beginPath(); c.arc(0, 0, r * (1.15 + 1.9 * bf), 0, TAU); c.stroke();
  c.globalAlpha = a0 * (1 - 0.7 * ch);
  sprWardenOrbit(c, r, T, ph, P);
  c.globalAlpha = a0;
  // phase 3: flames lick out from behind the shell (aura, not body)
  if (ph === 3 && dk < 0) sprWardenFlames(c, r, T, P, flick);
  c.globalCompositeOperation = 'source-over';
  // dark moat, then a crisp dark outline disc: the body's silhouette is cut
  // out of any painting, field tint, lane or flame behind it
  const moat = c.createRadialGradient(0, 0, r * 1.05, 0, 0, r * 1.5);
  moat.addColorStop(0, 'rgba(0,0,0,0.7)'); moat.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = moat; c.beginPath(); c.arc(0, 0, r * 1.5, 0, TAU); c.fill();
  c.fillStyle = '#060004'; c.globalAlpha = a0 * (dk >= 0 ? 0.95 * (1 - dk) : 0.95);
  c.beginPath(); c.arc(0, 0, r * 1.1, 0, TAU); c.fill();
  c.globalAlpha = a0;
  if (ph > 1 && dk < 0) sprWardenThorns(c, r, T, ph, P, rot);

  // core: dark shell with energy that brightens with phase and wind-up
  const coreHot = Math.max(ph === 3 ? 0.75 : ph === 2 ? 0.4 : 0.12, ch, dk >= 0 ? 0.5 + dk * 0.5 : 0);
  const cg = c.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 0.7);
  if (ph === 3) { cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.3, '#ffd27a'); cg.addColorStop(0.62, '#c42a08'); }
  else { cg.addColorStop(0, ch > 0.25 ? P.rim : P.mid); cg.addColorStop(0.65, P.deep); }
  cg.addColorStop(1, '#050005');
  c.fillStyle = cg; c.beginPath(); c.arc(0, 0, r * 0.7, 0, TAU); c.fill();
  c.globalCompositeOperation = 'lighter';
  // phase 3 burns white-hot inside a black shell: its core light stays
  // tight and pale, so the body never melts into a red field
  if (ph === 3 && dk < 0) sprHalo(c, 0, 0, r * 0.72, '#ffd27a', 0.3 + 0.25 * ch);
  else sprHalo(c, 0, 0, r * (0.8 + coreHot * 0.35), ph === 1 && tp < 0 ? P.rim : P.hot, 0.28 + coreHot * 0.32);
  sprWardenVeins(c, r, T, ph, P, coreHot);
  if (ph === 3 && dk < 0) {
    // exposed core energy through the shed plates: a thin white-hot seam
    // in a narrow molten glow
    c.beginPath(); c.arc(0, 0, r * 0.82, 0, TAU);
    c.strokeStyle = P.molten; c.lineWidth = r * 0.16; c.globalAlpha = a0 * (0.35 + 0.2 * flick + 0.2 * ch); c.stroke();
    c.strokeStyle = '#fff0c8'; c.lineWidth = 1.6; c.globalAlpha = a0 * (0.7 + 0.3 * flick); c.stroke();
    c.globalAlpha = a0;
  } else if (ph > 1 || dk >= 0) {
    // exposed core energy: a molten band that shows through shed plates
    c.strokeStyle = P.molten; c.lineWidth = r * 0.26;
    c.globalAlpha = a0 * 0.45;
    c.beginPath(); c.arc(0, 0, r * 0.82, 0, TAU); c.stroke();
    c.strokeStyle = P.rim; c.lineWidth = r * 0.36; c.globalAlpha = a0 * 0.35;
    c.stroke();
    c.globalAlpha = a0;
  }
  if (tp >= 0) {
    // wind-up: the core blazes beneath the shell and light floods the seams
    // between the plates as they lift
    sprHalo(c, 0, 0, r * (0.85 + 0.4 * tp) * (ph === 3 ? 0.8 : 1), ph === 3 ? '#ffffff' : P.hot, (0.25 + 0.45 * tp) * (ph === 3 ? 0.6 : 1));
    c.strokeStyle = ph === 3 ? P.hot : P.rim; c.lineWidth = r * (ph === 3 ? 0.14 : 0.34);
    c.globalAlpha = a0 * (ph === 3 ? 0.2 + 0.4 * tp : 0.3 + 0.6 * tp) * flick;
    c.beginPath(); c.arc(0, 0, r * 0.84, 0, TAU); c.stroke();
    c.globalAlpha = a0;
  }
  c.globalCompositeOperation = 'source-over';
  if (dk < 0) {
    // the crisp dark outline: whatever glows inside, the body's edge is
    // cut cleanly out of the field, the lanes and its own flames
    c.beginPath(); c.arc(0, 0, r * 1.06, 0, TAU);
    c.strokeStyle = '#060004'; c.globalAlpha = a0 * 0.95; c.lineWidth = r * 0.12; c.stroke();
    c.globalAlpha = a0;
  }

  // death throes: light bursts out from behind the breaking shell
  if (dk >= 0) { c.globalCompositeOperation = 'lighter'; sprWardenDeathLight(c, r, T, P, dk); c.globalCompositeOperation = 'source-over'; }
  sprWardenArmour(c, r, T, ph, P, dk, hurt, flick, rot, ch);
  const iris = sprWardenEye(c, b, r, T, ph, P, cursor, tp, dk, hurt);
  if (ph === 3 && dk < 0) sprWardenBrow(c, r, P, hurt);

  c.globalCompositeOperation = 'lighter';
  if (tp >= 0) sprWardenCharge(c, b, r, T, ph, P, tp, iris);
  if (hurt > 0) sprHalo(c, 0, 0, r * 1.6, '#ffffff', 0.5 * hurt);
  if (dk >= 0) sprWardenDeathCracks(c, r, P, dk);
  c.restore();
}

// C2 wind-up, on the body, from its first frame: a meter ring fills
// clockwise from the top in step with the charge (1 - tele/teleMax) and its
// white-hot head leads the fill; comets of energy stream in from the arena
// (from its walls, where they are near) onto it, faster and faster; the eye
// flares into a star. As the meter brims the whole ring flashes. Phase 1
// charges composed (a smooth meter, a calm stream); phase 3 crackles (a
// jittering meter, a torrent).
function sprWardenCharge(c, b, r, T, ph, P, k, iris) {
  const TAU = SPR.TAU, a0 = c.globalAlpha, R = r * 1.3, top = -Math.PI / 2;
  const el = Math.max(0, (b.teleMax > 0 ? b.teleMax : 0.9) - b.tele);   // seconds into the wind-up
  const q = Math.floor(T * 20);
  const grid = typeof G !== 'undefined' && G.boss === b && G.grid;
  // comets falling inward onto the meter, accelerating as they come
  const m = [0, 18, 22, 28][ph], D = r * 2.1, R0 = R + 5, flow = el * (0.8 + 0.3 * ph) + el * el * 0.8;
  const vis = Math.min(1, 0.4 + k * 2);
  const heads = [];
  for (let i = 0; i < m; i++) {
    const f = (flow + i * 0.618034) % 1, f0 = Math.max(0, f - 0.22);
    const a = i * 2.39996 + T * 0.12 + (ph === 3 ? (sprNoise(i * 3.1 + q) - 0.5) * 0.12 : 0);
    const ca = Math.cos(a), sa = Math.sin(a);
    let d1 = R0 + D * (1 - f * f), d0 = R0 + D * (1 - f0 * f0);
    if (grid) {
      // energy is drawn out of the open field only: a comet starts at the wall
      let wall = R0 + D + 4;
      for (let d = R0; d < wall; d += 5) if (grid.get(Math.floor((b.x + ca * d) / CELL), Math.floor((b.y + sa * d) / CELL))) { wall = d; break; }
      d0 = Math.min(d0, wall - 2);
      if (d1 >= d0 - 2) continue;
    }
    heads.push(ca, sa, d0, d1, 0.9 + 1 * f);
  }
  c.lineCap = 'round';
  c.beginPath();
  for (let i = 0; i < heads.length; i += 5) {
    const ca = heads[i], sa = heads[i + 1];
    c.moveTo(ca * heads[i + 2], sa * heads[i + 2]); c.lineTo(ca * heads[i + 3], sa * heads[i + 3]);
  }
  c.strokeStyle = P.glow; c.globalAlpha = a0 * 0.45 * vis; c.lineWidth = 4.5; c.stroke();
  // each comet: a fine tail swelling to a bright head that points inward
  c.beginPath();
  for (let i = 0; i < heads.length; i += 5) {
    const ca = heads[i], sa = heads[i + 1], d0 = heads[i + 2], d1 = heads[i + 3], w = heads[i + 4];
    c.moveTo(ca * d0, sa * d0);
    c.lineTo(ca * d1 - sa * w, sa * d1 + ca * w);
    c.lineTo(ca * (d1 - w * 1.6), sa * (d1 - w * 1.6));
    c.lineTo(ca * d1 + sa * w, sa * d1 - ca * w);
    c.closePath();
  }
  c.fillStyle = P.lite; c.globalAlpha = a0 * vis; c.fill();
  // the meter: a dark groove...
  c.globalCompositeOperation = 'source-over';
  c.beginPath(); c.arc(0, 0, R, 0, TAU);
  c.strokeStyle = 'rgba(8,0,6,0.85)'; c.globalAlpha = a0; c.lineWidth = 8; c.stroke();
  c.globalCompositeOperation = 'lighter';
  c.strokeStyle = P.rim; c.globalAlpha = a0 * 0.28; c.lineWidth = 3.6; c.stroke();
  // ...filling segment by segment
  const segs = 24, sg = 0.06, end = top + TAU * k, jit = ph === 3 ? 1.4 : 0;
  c.beginPath();
  for (let i = 0; i < segs; i++) {
    const s0 = top + i / segs * TAU + sg / 2, s1 = Math.min(end, s0 + TAU / segs - sg);
    if (s1 <= s0) break;
    const rr = R + (jit ? (sprNoise(i * 1.7 + q) - 0.5) * jit : 0);
    c.moveTo(Math.cos(s0) * rr, Math.sin(s0) * rr); c.arc(0, 0, rr, s0, s1);
  }
  const brim = k > 0.8 ? (k - 0.8) / 0.2 : 0, fl = ph === 3 ? 0.8 + 0.2 * sprNoise(q + 0.5) : 1;
  c.lineCap = 'butt';
  c.strokeStyle = P.glow; c.globalAlpha = a0 * (0.55 + 0.3 * brim) * fl; c.lineWidth = 9; c.stroke();
  c.strokeStyle = P.lite; c.globalAlpha = a0 * fl; c.lineWidth = 4; c.stroke();
  if (brim > 0) {
    // brimming: the whole ring flashes, faster as the moment comes
    const fs = sprBeat(0.4 + 0.6 * brim);
    c.beginPath(); c.arc(0, 0, R, 0, TAU);
    c.strokeStyle = '#ffffff'; c.globalAlpha = a0 * brim * (0.35 + 0.45 * fs); c.lineWidth = 2; c.stroke();
  }
  // the head: a white-hot spark leading the fill
  const hx = Math.cos(end) * R, hy = Math.sin(end) * R;
  c.globalAlpha = a0;
  sprHalo(c, hx, hy, 11 + 6 * k, P.hot, 1);
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(hx, hy, 2.6 + 0.8 * k, 0, TAU); c.fill();
  // the eye flares: a four-point star on the iris that grows with the charge
  const [ix, iy] = iris, L = r * (0.35 + 0.85 * k), w = 1.1 + 1.4 * k;
  sprHalo(c, ix, iy, r * (0.25 + 0.3 * k), '#ffffff', 0.3 + 0.4 * k);
  c.fillStyle = P.lite; c.globalAlpha = a0 * (0.55 + 0.45 * k);
  c.beginPath();
  c.moveTo(ix - L, iy); c.lineTo(ix, iy - w); c.lineTo(ix + L, iy); c.lineTo(ix, iy + w); c.closePath();
  c.moveTo(ix, iy - L * 0.55); c.lineTo(ix + w, iy); c.lineTo(ix, iy + L * 0.55); c.lineTo(ix - w, iy); c.closePath();
  c.fill();
  c.globalAlpha = a0;
}

// Short, slow god-rays around a composed Warden (phases 1 and 2).
function sprWardenRays(c, r, T, ph, P) {
  const n = 7 + ph * 3, rot = T * (0.06 + ph * 0.05), len = r * (2.2 + ph * 0.4);
  const g = c.createRadialGradient(0, 0, r * 0.6, 0, 0, len);
  g.addColorStop(0, P.lite); g.addColorStop(1, 'rgba(0,0,0,0)');   // two stops: the fast path
  const a0 = c.globalAlpha;
  c.globalAlpha = a0 * (0.16 + ph * 0.05);
  c.fillStyle = g; c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + i / n * SPR.TAU + Math.sin(T * 0.7 + i) * 0.08, w = 0.05 + 0.04 * sprNoise(i + 0.5);
    const l = len * (0.6 + 0.4 * sprNoise(i * 3.7));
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
  c.strokeStyle = P.rim; c.lineWidth = ph === 1 ? 1.8 : 1.4;
  c.globalAlpha = a0 * (ph === 3 ? 0.45 + 0.4 * sprNoise(Math.floor(T * 18)) : 0.75);
  c.beginPath();
  const span = ph === 1 ? 1.75 : ph === 2 ? 1.25 : 0.7;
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

// Thorns burst out through the seams between plates: four short ones in
// phase 2; in phase 3 a full ring of long, hooked, flickering ones.
function sprWardenThorns(c, r, T, ph, P, rot) {
  const TAU = SPR.TAU, span = TAU / 8, n = ph === 3 ? 8 : 4, q = Math.floor(T * 10);
  const pol = (a, d) => [Math.cos(a) * d, Math.sin(a) * d];
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const j = ph === 3 ? i : i * 2 + 1;
    const a = rot + (j + 1) * span - span * 0.07;   // the seam after plate j
    const l = r * (ph === 3 ? 1.5 + 0.22 * sprNoise(i * 2.3 + q) : 1.3), bw = ph === 3 ? 0.2 : 0.15;
    c.moveTo(...pol(a - bw, r * 0.8));
    c.lineTo(...pol(a - bw * 0.55, r * 1.06));
    c.lineTo(...pol(a - bw * 0.2, r * 1.02));       // a notch: jagged, not a clean cone
    c.lineTo(...pol(a + 0.05, l));                  // a hooked tip
    c.lineTo(...pol(a + bw * 0.5, r * 1.08));
    c.lineTo(...pol(a + bw, r * 0.8));
    c.closePath();
  }
  const g = c.createRadialGradient(0, 0, r * 0.85, 0, 0, r * 1.7);
  g.addColorStop(0, P.deep); g.addColorStop(1, P.rim);
  sprBody(c, g, ph === 3 ? P.edge : P.rim, 3.4, 1.3, ph === 3 ? P.glow : null);
}

// The armour: an octagon of heavy bevelled plates. Cracked in phase 2+, shed
// in gaps (the loose plates tumble alongside), charred and rattling loose in
// phase 3 with flames licking off it, flying apart while dying.
function sprWardenArmour(c, r, T, ph, P, dk, hurt, flick, rot, fl = 0) {
  const TAU = SPR.TAU, segs = 8, span = TAU / segs;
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
  g.addColorStop(0, P.plate[0]); g.addColorStop(0.3, P.plate[1]); g.addColorStop(0.7, P.plate[2]); g.addColorStop(1, P.plate[3]);
  const kd = dk >= 0 ? Math.pow(dk, 1.5) : 0, rattle = ph === 3 && dk < 0, qn = Math.floor(T * 14);
  const a0 = c.globalAlpha;
  // shed plates tumble around the body as debris
  if (ph > 1 && dk < 0) {
    let j = 0;
    for (let i = 0; i < segs; i++) {
      if (!(shed >> i & 1) || j++ > 1) continue;
      const a = rot * 0.5 + i * span + 0.5, d = r * (1.75 + 0.15 * Math.sin(T * 1.3 + i));
      c.save(); c.translate(...pol(a + w / 2, d)); c.scale(0.5, 0.5); c.rotate(T * (0.9 + i * 0.1));
      c.translate(...pol(a + w / 2, -r * 0.82));
      plate(a, 0, 0, 0);
      c.globalAlpha = a0 * 0.75;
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
    let o = kd * r * (0.5 + 1.1 * sprNoise(i * 1.3)), tilt = kd * (sprNoise(i * 2.1) - 0.5) * 4;
    if (rattle) { o += r * 0.055 * sprNoise(i * 3.1 + qn); tilt += (sprNoise(i * 5.7 + qn) - 0.5) * 0.16; }
    o += r * 0.07 * fl;                                // a wind-up lifts the plates off the core
    const [ox, oy] = pol(am, o);
    plate(a, ox, oy, tilt);
    c.strokeStyle = SPR.KEY; c.lineWidth = 3.4; c.stroke();
    // the gradient travels with a flying plate (paths are fixed when built)
    c.save(); c.translate(ox, oy); c.fillStyle = hurt > 0.45 ? '#ffffff' : g; c.fill(); c.restore();
    c.strokeStyle = hurt > 0 ? '#ffffff' : P.edge; c.lineWidth = 1.4; c.stroke();
    if (ph === 3 && dk < 0) {
      // charred plates, white-hot along their outer edge
      c.save(); c.translate(ox, oy);
      if (tilt) { const [px, py] = pol(am, rs); c.translate(px, py); c.rotate(tilt); c.translate(-px, -py); }
      c.beginPath(); c.moveTo(...pol(a + 0.03, r - 0.6)); c.lineTo(...pol(a + w - 0.03, r - 0.6));
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = P.hot; c.globalAlpha = a0 * 0.55 * flick; c.lineWidth = 3.2; c.stroke();
      c.strokeStyle = '#ffffff'; c.globalAlpha = a0; c.lineWidth = 1.5; c.stroke();
      c.globalCompositeOperation = 'source-over';
      c.restore();
    }
    if (fl > 0) {
      // and flares their edges, hotter as the charge builds
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = P.glow; c.globalAlpha = a0 * 0.35 * fl; c.lineWidth = 2.5 + 2 * fl; c.stroke();
      c.strokeStyle = ph === 3 ? P.molten : P.hot; c.globalAlpha = a0 * Math.min(1, 0.3 + fl); c.lineWidth = 1 + fl; c.stroke();
      c.globalAlpha = a0; c.globalCompositeOperation = 'source-over';
    }
    // bevel: a second edge inside the face, and two rivets
    c.save(); c.translate(ox, oy);
    c.strokeStyle = ph === 3 ? '#000000' : P.deep; c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(...pol(a + 0.07, r * 0.8)); c.lineTo(...pol(a + w - 0.07, r * 0.8)); c.stroke();
    c.fillStyle = ph === 3 ? P.rim : P.deep; c.beginPath();
    for (const f of [0.22, 0.78]) { const [rx, ry] = pol(a + w * f, r * 0.72); c.moveTo(rx + 1, ry); c.arc(rx, ry, r * 0.045, 0, TAU); }
    c.fill();
    c.restore();
    if (ph >= 2 || dk >= 0) {
      // glowing crack through the plate
      const m = a + w * (0.2 + 0.25 * sprNoise(i * 4.1));
      c.save(); c.translate(ox, oy);
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = P.hot; c.lineWidth = ph === 3 || dk >= 0 ? 1.7 : 1.2;
      c.beginPath();
      c.moveTo(...pol(m + 0.05, r * 0.98));
      c.lineTo(...pol(m + 0.16, r * 0.86)); c.lineTo(...pol(m + 0.02, r * 0.76)); c.lineTo(...pol(m + 0.12, r * 0.67));
      if (ph === 3 || dk >= 0) { c.moveTo(...pol(m + 0.16, r * 0.86)); c.lineTo(...pol(m + 0.32, r * 0.8)); c.lineTo(...pol(m + 0.4, r * 0.9)); }
      c.stroke();
      c.restore();
    }
  }
  // a machined bezel between plates and core
  c.strokeStyle = P.rim; c.lineWidth = 1.2; c.globalAlpha = a0 * (dk >= 0 ? 1 - dk : 0.9);
  c.beginPath(); c.arc(0, 0, ri - 1, 0, TAU); c.stroke();
  c.globalAlpha = a0;
}

// Phase 3: flames lick out from behind the shell, past its dark outline
// (additive, drawn before the body: aura, never over it).
function sprWardenFlames(c, r, T, P, flick) {
  const TAU = SPR.TAU, a0 = c.globalAlpha, pol = (a, d) => [Math.cos(a) * d, Math.sin(a) * d];
  const fg = c.createRadialGradient(0, 0, r * 0.95, 0, 0, r * 2.05);
  fg.addColorStop(0, P.hot); fg.addColorStop(0.35, P.glow); fg.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = fg; c.globalAlpha = a0 * 0.7 * flick;
  c.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = -T * 0.9 + i / 16 * TAU, l = r * (1.45 + 0.5 * sprNoise(Math.floor(T * 12) + i * 3.3)), fw = 0.11;
    c.moveTo(...pol(a - fw, r * 0.95));
    c.quadraticCurveTo(...pol(a, r * 1.2), ...pol(a + 0.14, l));
    c.quadraticCurveTo(...pol(a + 0.05, r * 1.15), ...pol(a + fw, r * 0.95));
  }
  c.fill();
  c.globalAlpha = a0;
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
  sprHalo(c, 0, 0, r * (0.9 + 0.5 * Math.max(0, tp)), tp >= 0 || ph === 3 ? P.hot : P.rim, (ph === 3 ? 0.7 : 0.5) + 0.5 * Math.max(0, tp));
  c.globalCompositeOperation = 'source-over';
  almond();
  c.strokeStyle = SPR.KEY; c.lineWidth = 3.2; c.stroke();
  c.fillStyle = hurt > 0.45 ? '#ffffff' : ph === 3 ? '#fffaf0' : ph === 2 ? '#fff2e0' : '#ffeef6'; c.fill();
  c.save(); c.clip();
  if (ph > 1 || dk >= 0) {
    // bloodshot: veins creep in from the corners as it angers
    c.strokeStyle = ph === 3 || dk >= 0 ? 'rgba(220,20,20,0.8)' : 'rgba(220,80,30,0.55)'; c.lineWidth = 0.9;
    c.beginPath();
    for (let i = 0; i < (ph === 3 ? 10 : 4); i++) {
      const s = i % 2 ? 1 : -1, y0 = (sprNoise(i * 2.7) - 0.5) * h * 1.4;
      c.moveTo(s * w, y0 * 0.3);
      c.lineTo(s * w * 0.75, y0 * 0.7 + (sprNoise(i * 5.1) - 0.5) * h * 0.4);
      c.lineTo(s * w * 0.5, y0);
    }
    c.stroke();
  }
  const ix = Math.cos(ea) * r * 0.22 * ed, iy = Math.sin(ea) * r * 0.1 * ed, ir = r * 0.3;
  const ig = c.createRadialGradient(ix, iy, ir * 0.15, ix, iy, ir);
  // phase 3 burns white-hot from the pupil out: white, then yellow, then red
  const irisC = tp > 0.55 ? '#ffffff' : ph === 3 ? '#ffc838' : tp >= 0 ? P.hot : P.iris;
  ig.addColorStop(0, ph === 3 || tp >= 0 ? '#ffffff' : P.lite);
  if (ph === 3 && tp <= 0.55) { ig.addColorStop(0.3, '#fff6c8'); ig.addColorStop(0.62, irisC); ig.addColorStop(0.86, '#ff5a14'); }
  else ig.addColorStop(0.5, irisC);
  ig.addColorStop(1, shade(P.iris, -0.55));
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
  c.strokeStyle = ph === 3 ? '#ffd8a0' : P.lite; c.lineWidth = 1.3; c.stroke();
  return [ix, iy];
}

// Phase 3: two heavy plates slam down into a scowl over the eye.
function sprWardenBrow(c, r, P, hurt) {
  c.beginPath();
  for (const s of [-1, 1]) {
    c.moveTo(s * r * 0.8, -r * 0.58);
    c.lineTo(s * r * 0.08, -r * 0.16);
    c.lineTo(s * r * 0.05, -r * 0.38);
    c.lineTo(s * r * 0.72, -r * 0.84);
    c.closePath();
  }
  sprBody(c, hurt > 0.45 ? '#ffffff' : '#140102', P.edge, 3.2, 1.5);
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

// C2 volley telegraph: the lanes of the next ring to fire, and only that
// ring: ring 0 through the wind-up, then each following ring in the gap
// before its turn (b.ringsLeft / b.ringT); none once the last has fired.
// Two states, never confused:
//   ARMED (the wind-up, and a queued ring's last LANE_ARM seconds): a hot
//   white-yellow core line on a dark underlay, the phase colour only as an
//   outer glow, so it reads on any tint, phase 3's red included. Chevrons
//   stream outward the way the sparks will fly to a tick on the wall that
//   stops them, spark ghosts sit on the rim, and it all pulses, faster as
//   the moment nears.
//   QUEUED (a later ring still waiting): a thin, dim dotted line and hollow
//   ghosts, no glow and no chevrons: "not yet".
// The lanes stay slim, so the wedges between them read as open, safe field.
// The instant a ring fires its lanes go: each spark swallows its own lane
// as it launches and the rest fades within a few frames, so lanes never
// trail sparks already in flight.
const LANE_OUT = 0.06;       // seconds a fired ring's lanes take to fade
const LANE_ARM = 0.09;       // a queued ring arms this long before it fires
const LANE_HOT = '#fff8dc';  // the armed core: white-hot, a touch of yellow
const LANE_INK = '#06000a';  // underlay
function sprLanesLive(b) {
  return !!(b.volley && (b.tele > 0 || b.ringsLeft > 0 || b.recoil > 1 - LANE_OUT * 4));
}
function sprWardenLanes(c, b, P, T) {
  const v = b.volley, n = v.n | 0, rings = Math.max(1, v.rings | 0);
  if (n <= 0) return;
  const TAU = SPR.TAU, r = b.r, step = +v.step || 0, off = +v.off || 0, speed = +v.speed || 150;
  const gap = ENEMY.warden.ringGap || 0.22, teleMax = b.teleMax > 0 ? b.teleMax : 0.9;
  const left = clamp(b.ringsLeft | 0, 0, rings), winding = b.tele > 0;
  const grid = typeof G !== 'undefined' && G.grid, maxL = 900;
  const bands = [[r + 3, r + 130, 1], [r + 130, r + 290, 0.82], [r + 290, maxL, 0.66]];
  const sp = 24, flow = (T * 120) % sp, gd = r * 1.3 + 8;
  const a0 = c.globalAlpha;
  // ray-cast each of ring k's lanes to the first solid cell: sparks die there
  const cast = k => {
    const L = [];
    for (let i = 0; i < n; i++) {
      const a = off + k * step + i / n * TAU, dx = Math.cos(a), dy = Math.sin(a);
      let len = r * 8;
      if (grid) {
        len = maxL;
        for (let d = r; d < maxL; d += 4) {
          if (grid.get(Math.floor((b.x + dx * d) / CELL), Math.floor((b.y + dy * d) / CELL))) { len = d; break; }
        }
      }
      L.push(dx, dy, len);
    }
    return L;
  };
  const path = (L, lo, d1) => {
    c.beginPath();
    let any = false;
    for (let i = 0; i < L.length; i += 3) {
      const dx = L[i], dy = L[i + 1], e = Math.min(L[i + 2], d1);
      if (e <= lo) continue;
      c.moveTo(b.x + dx * lo, b.y + dy * lo); c.lineTo(b.x + dx * e, b.y + dy * e); any = true;
    }
    return any;
  };
  const ghostPath = (L, rr) => {
    c.beginPath();
    for (let i = 0; i < L.length; i += 3) {
      const x = b.x + L[i] * gd, y = b.y + L[i + 1] * gd;
      c.moveTo(x + rr, y); c.arc(x, y, rr, 0, TAU);
    }
  };
  // armed: u (0 → 1 as it comes due) sets the weight and the pulse rate, s
  // the opacity; the lanes start `from` px out from the centre
  const armed = (L, u, s, from, ghosts) => {
    const pulse = 0.5 + 0.5 * Math.sin(T * TAU * (2.5 + 6 * u));
    for (const [d0, d1, bf] of bands) {
      const lo = Math.max(d0, from), w = s * bf, sc = s * (0.82 + 0.18 * bf);
      if (lo >= d1 || !path(L, lo, d1)) continue;
      // chevrons streaming outward, and the tick where the lane meets a wall
      const ch = new Path2D();
      for (let i = 0; i < L.length; i += 3) {
        const dx = L[i], dy = L[i + 1], len = L[i + 2], e = Math.min(len - 7, d1);
        for (let d = r + 10 + flow + Math.max(0, Math.ceil((lo - r - 10 - flow) / sp)) * sp; d < e; d += sp) {
          if (d < lo) continue;
          const px = b.x + dx * d, py = b.y + dy * d;
          ch.moveTo(px - dx * 3 - dy * 3.6, py - dy * 3 + dx * 3.6); ch.lineTo(px + dx * 2, py + dy * 2); ch.lineTo(px - dx * 3 + dy * 3.6, py - dy * 3 - dx * 3.6);
        }
        if (len < maxL && len > lo && len <= d1) {
          const px = b.x + dx * (len - 1), py = b.y + dy * (len - 1);
          ch.moveTo(px - dy * 5, py + dx * 5); ch.lineTo(px + dy * 5, py - dx * 5);
        }
      }
      // outer glow in the phase colour, a dark underlay under line and
      // chevrons alike, then the hot core with a bloom of its own
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = P.glow; c.globalAlpha = a0 * Math.min(1, (0.42 + 0.36 * u) * (0.75 + 0.25 * pulse) * w); c.lineWidth = 7.5 + 3 * u; c.stroke();
      c.globalCompositeOperation = 'source-over';
      c.strokeStyle = LANE_INK; c.globalAlpha = a0 * 0.85 * w; c.lineWidth = 4.4 + 1.2 * u; c.stroke();
      c.lineWidth = 3.8; c.stroke(ch);
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = LANE_HOT; c.globalAlpha = a0 * (0.22 + 0.2 * pulse) * sc; c.lineWidth = 3.4 + u; c.stroke();
      c.globalCompositeOperation = 'source-over';
      c.strokeStyle = LANE_HOT; c.globalAlpha = a0 * sc; c.lineWidth = (1.5 + 0.6 * u) * (0.9 + 0.2 * pulse); c.stroke();
      c.lineWidth = 1.7; c.stroke(ch);
    }
    if (ghosts) {
      // spark ghosts just off the shell (outside the charge meter), one on
      // each lane this ring will fire down
      const rr = 1.7 + 1.6 * u;
      ghostPath(L, rr + 1.3);
      c.fillStyle = LANE_INK; c.globalAlpha = a0 * 0.8 * s; c.fill();
      ghostPath(L, rr);
      c.fillStyle = LANE_HOT; c.globalAlpha = a0 * s; c.fill();
    }
  };
  // queued: thin dim dots drifting outward, hollow ghosts
  const queued = (L, s, from) => {
    c.setLineDash([0.01, 7]); c.lineDashOffset = -T * 14;
    for (const [d0, d1, bf] of bands) {
      const lo = Math.max(d0, from), w = s * (0.85 + 0.15 * bf);
      if (lo >= d1 || !path(L, lo, d1)) continue;
      c.strokeStyle = LANE_INK; c.globalAlpha = a0 * 0.6 * w; c.lineWidth = 4; c.stroke();
      c.strokeStyle = P.laneLite; c.globalAlpha = a0 * 0.7 * w; c.lineWidth = 2; c.stroke();
    }
    c.setLineDash([]); c.lineDashOffset = 0;
    ghostPath(L, 2.6);
    c.strokeStyle = LANE_INK; c.globalAlpha = a0 * 0.6 * s; c.lineWidth = 2.8; c.stroke();
    c.strokeStyle = P.laneLite; c.globalAlpha = a0 * 0.55 * s; c.lineWidth = 1; c.stroke();
  };
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round';
  // the ring that just fired: gone the instant it launches, its sparks
  // swallowing the lanes from the rim out as the rest fades
  const since = (1 - clamp(b.recoil || 0, 0, 1)) / 4, kf = rings - left - 1;
  if (!winding && b.recoil > 0 && kf >= 0 && since < LANE_OUT) armed(cast(kf), 0.5 * (1 - since / LANE_OUT), 1 - since / LANE_OUT, r + speed * since + 6, false);
  // the ring that fires next
  if (winding) {
    const u = clamp(1 - b.tele / teleMax, 0, 1);
    armed(cast(0), u, clamp((teleMax - b.tele) / 0.1, 0, 1) * (0.75 + 0.25 * u), r + 3, true);
  } else if (left > 0) {
    const rt = Math.max(0, +b.ringT || 0), L = cast(rings - left);
    const s = clamp((gap - rt) / 0.04, 0, 1), arm = clamp((LANE_ARM + 0.02 - rt) / 0.02, 0, 1);
    if (arm < 1) queued(L, s * (1 - arm), r + 3);
    if (arm > 0) armed(L, 0.6 + 0.4 * clamp(1 - rt / LANE_ARM, 0, 1), s * arm, r + 3, true);
  }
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
  sprHalo(c, 0, 0, 24, col, 0.4);
  c.globalCompositeOperation = 'source-over';
  // a compact dark backing, as under every enemy: it reads on any ground
  c.globalAlpha = fade * 0.75; sprDisc(c, 's', 0, 0, 17, '#000000'); c.globalAlpha = fade;
  if (p.kind === 'coin') {
    // a medallion that rocks rather than spins edge-on: its value always reads
    const bad = p.value < 1, sx = 0.8 + 0.2 * Math.cos(ph * 0.8), R = 11.2;
    c.save(); c.scale(sx, 1);
    c.beginPath();
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; c.lineTo(Math.cos(a) * R, Math.sin(a) * R); }
    c.closePath();
    const g = c.createLinearGradient(0, -R, 0, R);
    if (bad) { g.addColorStop(0, '#ffb0b8'); g.addColorStop(0.45, col); g.addColorStop(1, '#7a0a18'); }
    else { g.addColorStop(0, '#fff8c8'); g.addColorStop(0.45, col); g.addColorStop(1, '#a06800'); }
    sprBody(c, g, bad ? '#ffd0d4' : '#fff6c0', 3.2, 1.3);
    c.beginPath();
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; c.lineTo(Math.cos(a) * R * 0.74, Math.sin(a) * R * 0.74); }
    c.closePath(); c.strokeStyle = bad ? 'rgba(90,0,10,0.5)' : 'rgba(110,60,0,0.45)'; c.lineWidth = 1; c.stroke();
    // the value: a heavy numeral with a small multiplier sign
    c.fillStyle = bad ? '#3a0006' : '#2a1400'; c.textBaseline = 'middle';
    if (bad) { c.font = `900 12px ${FONT}`; c.textAlign = 'center'; c.fillText('½', 0, 0.8); }
    else {
      c.font = `900 12.5px ${FONT}`; c.textAlign = 'left'; c.fillText(String(p.value), -1.2, 1);
      c.font = `900 8px ${FONT}`; c.textAlign = 'right'; c.fillText('×', -0.6, 1.4);
    }
    c.restore();
    if (bad) {
      // a trap: a red warning ring pulses around it
      c.strokeStyle = `rgba(255,60,80,${0.35 + 0.3 * Math.sin(t * 8)})`; c.lineWidth = 1.2; c.setLineDash([3, 3]);
      c.beginPath(); c.arc(0, 0, 15, 0, TAU); c.stroke(); c.setLineDash([]);
    }
  } else {
    // gift: a bevelled badge carrying its icon
    const s = 9.6;
    c.beginPath(); roundRectPath(c, -s, -s, s * 2, s * 2, 3.4);
    const g = c.createLinearGradient(0, -s, 0, s);
    g.addColorStop(0, shade(col, 0.6)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.45));
    sprBody(c, g, '#ffffff', 3.2, 1.3);
    // sheen sweeping across
    c.save(); c.clip();
    const sw = ((ph * 0.35) % 2.4 - 0.7) * s * 2;
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.beginPath(); c.moveTo(sw - 3.5, -s); c.lineTo(sw + 2.5, -s); c.lineTo(sw - 7, s); c.lineTo(sw - 13, s); c.fill();
    c.restore();
    drawGiftIcon(c, p.value, 0, 0.3, 0.74, '#140a26');
    // corner brackets breathe around the badge
    const q = s + 2.8 + 1 * Math.sin(ph * 1.4), l = 4;
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = col; c.lineWidth = 1.5; c.lineCap = 'round';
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

// Build every cached sprite texture now, while the page loads, and run each
// sprite path once on a scratch canvas: no frame pays for building a texture,
// compiling a sprite function or first-use setup. Drawing into the scratch
// canvas makes the browser rasterize the textures now too.
(function sprWarm() {
  const halo = new Set(['#ffffff', '#ff3a1a', '#d070ff', '#ff3df2', '#ffd84a', '#ff4d5e', '#ffd27a']), aura = new Set();
  for (const k in ENEMY) halo.add(ENEMY[k].glow);
  for (const k in GIFTS) halo.add(GIFTS[k].color);
  for (const P of SPR.ward) if (P) { halo.add(P.rim); halo.add(P.hot); halo.add(P.molten); aura.add(P.aura); }
  const sink = document.createElement('canvas'); sink.width = sink.height = 4;
  const g = sink.getContext('2d');
  const touch = s => { if (s) g.drawImage(s, 0, 0, 4, 4); };
  halo.forEach(col => touch(sprTex('h', col)));
  aura.forEach(col => touch(sprTex('g', col)));
  touch(sprTex('s', '#000000'));
  // every sprite, every state, once
  const cv = document.createElement('canvas'); cv.width = cv.height = 96;
  const c = cv.getContext('2d');
  try {
    for (const type in ENEMY) {
      if (type === 'warden') continue;
      for (const fuse of type === 'volatile' ? [-1, 0.5] : [-1]) {
        const e = { type, x: 48, y: 48, r: ENEMY[type].r, vx: 40, vy: 25, t: 1, spawnT: 0.3, fuse, burst: 0.2, pocket: 100,
          trail: [[30, 36], [38, 42], [48, 48]], dead: false };
        drawEnemy(c, e, 1); e.spawnT = 0; drawEnemy(c, e, 1);
        if (type === 'volatile') { c.save(); c.translate(48, 48); sprTrapMeter(c, e, e.r, 1); c.restore(); if (fuse >= 0) sprBlastZone(c, e, 1); }
      }
    }
    const volley = { n: 8, off: 0.2, rings: 3, step: 0.1, speed: 150 };
    for (let phase = 1; phase <= 3; phase++) {
      for (const [tele, ringsLeft, dying, recoil] of [[0.4, 0, -1, 0], [0, 2, -1, 0.9], [0, 0, -1, 0.9], [0, 0, 1.2, 0.5]]) {
        drawWarden(c, { type: 'warden', x: 48, y: 48, r: ENEMY.warden.r, t: 1, phase, tele, teleMax: 0.9, volley, ringsLeft, ringT: 0.1,
          recoil, hurt: 0.3, phaseT: 0.1, dying, spawnT: 0, dead: false }, 1, { cx: 1, cy: 1 });
      }
    }
    drawPickup(c, { kind: 'coin', value: 2, x: 48, y: 48, t: 0, life: 5, color: () => '#ffd84a' }, 1);
    drawPickup(c, { kind: 'coin', value: 0.5, x: 48, y: 48, t: 0, life: 2, color: () => '#ff4d5e' }, 1);
    for (const k in GIFTS) drawPickup(c, { kind: 'gift', value: k, x: 48, y: 48, t: 0, life: 9, color: () => GIFTS[k].color }, 1);
  } catch (err) { /* warming is best-effort; the real frame will draw it */ }
  SPR.lanePre = SPR.laneWarden = false;
  touch(cv);
})();
