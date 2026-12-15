'use strict';
// ─────────────────────────────────────────────────────────────
//  UI: HUD, announcement banners, menus, title screen and full-screen
//  overlays (stage intro, pause, stage clear, game over, victory).
//  Reads game state and listens on the Bus; never changes the rules.
//  One visual language throughout: dark glass plates, hairline
//  accents, corner brackets that echo the wall cursor, tracked
//  small-caps labels and tabular numbers.
// ─────────────────────────────────────────────────────────────

const ROT_BTN = { x: 760, y: 34, r: 20 };   // HUD rotate button (also hit-tested by input)
const UI_FONT = FONT;
// Big type prefers a display cut where one is installed.
const UI_DISPLAY = '"Avenir Next", "Futura", "Inter Display", "Trebuchet MS", system-ui, sans-serif';
const UI_HAS_LS = typeof CanvasRenderingContext2D !== 'undefined' && 'letterSpacing' in CanvasRenderingContext2D.prototype;
const UIC = {
  ink: '#eef3ff', soft: '#c3cdf5', dim: '#7d88b8', faint: 'rgba(150,165,220,0.28)',
  cyan: '#7fe8ff', mint: '#8dffb4', gold: '#ffd84a', pink: '#ff4fa8', red: '#ff5a6a', orange: '#ff9a3c',
};
const HUD_H = 66;
const PHASE_COL = [null, '#ff4fa8', '#ff8a3c', '#ff3048'];
const ROMAN = ['', 'I', 'II', 'III', 'IV'];

// Stage titles, named after each stage's painted backdrop.
const STAGE_NAMES = ['CRYSTAL HOLLOW', 'GILDED FALLS', 'MYCELIUM DEEP', 'AURORA GATE', 'DUSKWIND DUNES',
  'EMBER RIFT', 'STORMSPIRE', 'STARFALL KEEP', 'THE CRIMSON EYE'];
const ENEMY_HINT = {
  drifter: 'Seal off open space with no enemy inside to capture it.',
  skitter: 'Start walls away from it, or use its dash to herd it.',
  splitter: 'Give it room: a wall sealing right beside it splits it too.',
  volatile: `Trap it in ${TUNE.volatileTrapCells} cells or fewer. Its blast wipes out every enemy nearby.`,
  seeker: 'It chases your wall tips. Bait it to one side, then build on the other.',
  warden: 'Box it in. Every cut shrinks its territory until it is crushed.',
};

function stageName() {
  return G.isEndless() ? (G.level && G.level.boss ? 'WARDEN WAVE' : 'ENDLESS') : STAGE_NAMES[G.levelIndex] || '';
}

const UI = {
  drawHUD(c) { renderHUD(c); },
  drawTitle(c) { renderTitle(c); },
  // Overlays drawn above the playfield, in view coordinates.
  drawOverlay(c) {
    if (G.state === 'dying') dyingVignette(c);
    renderBanner(c);
    if (G.state === 'intro') renderIntro(c);
    if (G.state === 'paused') renderPause(c);
    if (G.state === 'clear') renderClear(c);
    if (G.state === 'over') renderOver(c);
    if (G.state === 'victory') renderVictory(c);
  },
  // Other modules may raise a screen-space announcement too.
  showBanner(title, opts) { Banner.show(Object.assign({ title }, opts)); },
};

// ── easing and small helpers ─────────────────────────────────
const uiEase = {
  out: k => 1 - Math.pow(1 - k, 3),
  inOut: k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2,
  back: k => { const s = 1.9; k -= 1; return k * k * ((s + 1) * k + s) + 1; },
  expo: k => k >= 1 ? 1 : 1 - Math.pow(2, -10 * k),
};
const k01 = (t, a, d) => clamp((t - a) / d, 0, 1);
function fmtNum(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
// The one rounding rule for every percentage on screen: whole percent, rounded
// down (82.6% shows 82% in the HUD, the tally gauge and the tally rows alike).
// The epsilon keeps exact values such as 0.05 from flooring to 4.
function pct(f) { return Math.floor(f * 100 + 1e-6); }
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
function multLabel(m) {
  return '×' + ({ 0.25: '¼', 0.5: '½', 0.75: '¾' }[m] || (Math.round(m * 100) / 100));
}

// ── drawing primitives ──────────────────────────────────────
function roundRect(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

function uiSetFont(c, size, weight, display) { c.font = `${weight} ${size}px ${display ? UI_DISPLAY : UI_FONT}`; }

// Text with optional tracking. Alignment is computed without the trailing
// letter-space so tracked labels centre and right-align exactly.
function uiText(c, s, x, y, size, color, align = 'center', weight = 700, ls = 0, display = false, base = 'middle') {
  uiSetFont(c, size, weight, display);
  c.fillStyle = color; c.textBaseline = base;
  if (!ls) { c.textAlign = align; c.fillText(s, x, y); return; }
  const w = uiWidth(c, s, ls);
  let x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  c.textAlign = 'left';
  if (UI_HAS_LS) { c.letterSpacing = ls + 'px'; c.fillText(s, x0, y); c.letterSpacing = '0px'; return; }
  for (const ch of s) { c.fillText(ch, x0, y); x0 += c.measureText(ch).width + ls; }
}
// Width of s in the current font, with tracking ls between letters.
function uiWidth(c, s, ls = 0) {
  if (!ls) return c.measureText(s).width;
  if (UI_HAS_LS) { c.letterSpacing = ls + 'px'; const w = c.measureText(s).width - ls; c.letterSpacing = '0px'; return w; }
  let w = 0; for (const ch of s) w += c.measureText(ch).width + ls; return w - ls;
}
function uiMeasure(c, s, size, weight, ls = 0, display = false) { uiSetFont(c, size, weight, display); return uiWidth(c, s, ls); }
// Small-caps label: the one label style used across the UI.
function uiLabel(c, s, x, y, color = UIC.dim, align = 'left', size = 10) {
  uiText(c, s, x, y, size, color, align, 700, size * 0.18, false, 'alphabetic');
}

// Legacy signature kept for any caller outside this file.
function text(c, s, x, y, size, color, align = 'center', weight = 700) { uiText(c, s, x, y, size, color, align, weight); }

function wrapText(c, s, x, y, maxW, lh, size, color, align = 'center', weight = 500) {
  uiSetFont(c, size, weight);
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (c.measureText(test).width > maxW && line) { uiText(c, line, x, yy, size, color, align, weight); line = w; yy += lh; }
    else line = test;
  }
  if (line) uiText(c, line, x, yy, size, color, align, weight);
  return yy;
}
function wrapLines(c, s, maxW, size, weight = 500) {
  uiSetFont(c, size, weight);
  const out = []; let line = '';
  for (const w of s.split(' ')) {
    const test = line ? line + ' ' + w : w;
    if (c.measureText(test).width > maxW && line) { out.push(line); line = w; } else line = test;
  }
  if (line) out.push(line);
  return out;
}

function dim(c, a = 0.6) { c.fillStyle = `rgba(3,4,12,${a})`; c.fillRect(0, 0, VIEW_W, VIEW_H); }
// Dims the playfield only, so the HUD stays readable under a card.
function dimField(c, a) {
  if (a <= 0) return;
  c.fillStyle = `rgba(3,4,12,${a})`; c.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
}
// With fieldOnly, the HUD strip is left untouched so it stays crisp.
function vignette(c, color, a, inner = 0.35, fieldOnly = false) {
  if (a <= 0) return;
  const g = c.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * inner, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.72);
  g.addColorStop(0, hexA(color, 0)); g.addColorStop(1, hexA(color, a));
  c.fillStyle = g;
  if (fieldOnly) c.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H); else c.fillRect(0, 0, VIEW_W, VIEW_H);
}

// Radial glow in the current alpha (render.js glow() resets globalAlpha).
function uiGlow(c, x, y, r, color, a = 0.5) {
  if (!(r > 0) || a <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, hexA(color, Math.min(1, a))); g.addColorStop(1, hexA(color, 0));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
}

// Hairline that fades out at both ends.
function hairline(c, x0, x1, y, color, a = 1, h = 1) {
  const g = c.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, hexA(color, 0)); g.addColorStop(0.5, hexA(color, a)); g.addColorStop(1, hexA(color, 0));
  c.fillStyle = g; c.fillRect(x0, y, x1 - x0, h);
}

// Corner brackets around a box, like the wall cursor's frame.
function brackets(c, x, y, w, h, color, a = 0.9, L = 12, gap = 5) {
  c.save(); c.strokeStyle = color; c.globalAlpha *= a; c.lineWidth = 2; c.lineCap = 'square';
  const x0 = x - gap, y0 = y - gap, x1 = x + w + gap, y1 = y + h + gap;
  c.beginPath();
  c.moveTo(x0, y0 + L); c.lineTo(x0, y0); c.lineTo(x0 + L, y0);
  c.moveTo(x1 - L, y0); c.lineTo(x1, y0); c.lineTo(x1, y0 + L);
  c.moveTo(x1, y1 - L); c.lineTo(x1, y1); c.lineTo(x1 - L, y1);
  c.moveTo(x0 + L, y1); c.lineTo(x0, y1); c.lineTo(x0, y1 - L);
  c.stroke(); c.restore();
}

// The shared plate: opaque dark glass tinted by the stage hue, a lit top
// edge in the accent colour and cursor-style corner brackets.
function uiPanel(c, x, y, w, h, accent = UIC.cyan) {
  const hue = G.hue == null ? THEME.baseHue : G.hue;
  c.save();
  roundRect(c, x - 3, y + 5, w + 6, h + 9, 16); c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill();
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, `hsla(${hue},42%,13%,0.97)`); g.addColorStop(1, `hsla(${hue},48%,6%,0.97)`);
  roundRect(c, x, y, w, h, 12); c.fillStyle = g; c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 1; c.stroke();
  const tg = c.createLinearGradient(0, y, 0, y + 70);
  tg.addColorStop(0, hexA(accent, 0.10)); tg.addColorStop(1, hexA(accent, 0));
  roundRect(c, x, y, w, Math.min(h, 70), 12); c.fillStyle = tg; c.fill();
  hairline(c, x + 10, x + w - 10, y, accent, 0.95, 1.5);
  c.restore();
  brackets(c, x, y, w, h, accent, 0.85);
}
function panel(c, x, y, w, h, accent = UIC.cyan) { uiPanel(c, x, y, w, h, accent); }

// Keycap glyph; x is the left edge, y the centre. Returns its width.
function uiKey(c, s, x, y, h = 18) {
  uiSetFont(c, 10, 800);
  const w = Math.max(h, c.measureText(s).width + 12);
  roundRect(c, x, y - h / 2, w, h, 4);
  c.fillStyle = 'rgba(255,255,255,0.08)'; c.fill();
  c.strokeStyle = 'rgba(200,215,255,0.38)'; c.lineWidth = 1; c.stroke();
  c.fillStyle = 'rgba(200,215,255,0.28)'; c.fillRect(x + 3, y + h / 2 - 1.5, w - 6, 1);
  c.fillStyle = '#eef3ff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x + w / 2, y);
  return w;
}
// A row of keycaps ({k}) and words (strings), centred on cx.
function uiBind(c, items, cx, y, color = UIC.soft) {
  const gap = 5;
  const ws = items.map(it => typeof it === 'string' ? uiMeasure(c, it, 11, 600) : Math.max(18, uiMeasure(c, it.k, 10, 800) + 12));
  let x = cx - (ws.reduce((a, b) => a + b, 0) + gap * (items.length - 1)) / 2;
  items.forEach((it, i) => {
    if (typeof it === 'string') uiText(c, it, x, y + 0.5, 11, it === '·' || it === '/' ? UIC.dim : color, 'left', 600);
    else uiKey(c, it.k, x, y);
    x += ws[i] + gap;
  });
}

// Offscreen glow sprites, rendered once per key (shadowBlur is costly per
// frame). Every sprite a screen needs is built up front in uiInit(); the
// cache only ever builds lazily for text it could not know in advance.
let UI_READY = false;
const UI_CACHE = new Map();
const UI_MEASURE = document.createElement('canvas').getContext('2d');
function uiGlowSprite(key, s, size, weight, ls, colors, blurs, display = true) {
  let spr = UI_CACHE.get(key);
  if (spr) return spr;
  if (UI_CACHE.size > 96) for (const [kk, v] of UI_CACHE) if (!v.perm) UI_CACHE.delete(kk);
  const m = UI_MEASURE;
  const tw = uiMeasure(m, s, size, weight, ls, display);
  const pad = Math.max(...blurs) * 2 + 8, k = 2;
  const w = tw + pad * 2, h = size * 1.3 + pad * 2;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
  const g = cv.getContext('2d'); g.scale(k, k);
  // Draw the letters far off-canvas and keep only their shadow: a pure glow.
  colors.forEach((col, i) => {
    g.shadowColor = col; g.shadowBlur = blurs[i] * k; g.shadowOffsetX = 10000 * k;
    uiText(g, s, w / 2 - 10000, h / 2, size, '#000', 'center', weight, ls, display);
  });
  spr = { cv, w, h, perm: !UI_READY };
  UI_CACHE.set(key, spr);
  return spr;
}
// Glow behind a run of characters, composed from per-glyph glow sprites so
// numbers known only at run time (totals, scores) need no new sprite.
function glowAtlasKey(size, color, blur) { return `ga:${size}:${color}:${blur}:`; }
function buildGlowAtlas(size, color, blur, chars = '+-0123456789,×') {
  for (const ch of chars) uiGlowSprite(glowAtlasKey(size, color, blur) + ch, ch, size, 900, 0, [color], [blur]);
}
// Draws the glow for s as uiText(c, s, x, y, size, ·, align, 900, ls, true, 'alphabetic') would place it.
function drawGlowText(c, s, x, y, size, color, blur, ls = 0, align = 'center', a = 1) {
  const key = glowAtlasKey(size, color, blur);
  uiSetFont(c, size, 900, true);
  const tw = uiWidth(c, s, ls);
  let x0 = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
  const my = y - size * 0.36;
  for (const ch of s) {
    const cw = c.measureText(ch).width;
    const spr = UI_CACHE.get(key + ch);
    if (spr) drawGlow(c, spr, x0 + cw / 2, my, a);
    x0 += cw + ls;
  }
}
function drawGlow(c, spr, x, y, a = 1, scale = 1) {
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= a;
  c.drawImage(spr.cv, x - spr.w * scale / 2, y - spr.h * scale / 2, spr.w * scale, spr.h * scale);
  c.restore();
}

// A soft band of light that sweeps across a rectangle (clipped to it);
// it fades in and out so a still frame never shows a hard-edged shape.
function sheen(c, x, y, w, h, p, a = 0.35, color = '#ffffff', bw = 60) {
  if (p <= 0 || p >= 1) return;
  const sx = x + w * p, aa = a * Math.sin(p * Math.PI);
  c.save();
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.globalCompositeOperation = 'lighter';
  const g = c.createLinearGradient(sx - bw, 0, sx + bw, 0);
  g.addColorStop(0, hexA(color, 0)); g.addColorStop(0.5, hexA(color, aa)); g.addColorStop(1, hexA(color, 0));
  c.fillStyle = g; c.fillRect(sx - bw, y, bw * 2, h);
  c.restore();
}

// ── UI state fed by the Bus ─────────────────────────────────
// Every timer is in simulation seconds (G.clock), so the fixed-step QA
// captures and the live game animate identically.
const UIS = {
  // The HUD score is always the true score (G.score + levelScore), never a
  // rolling counter, so a still frame matches telemetry. The gold "+N" is the
  // current award batch: every rise in levelScore (the only thing awards
  // touch) adds to it while awards keep coming within BATCH_GAP of each
  // other, and it shows until BATCH_SHOW after the last one. Banking at the
  // tally or game over moves points into G.score: that is not an award, so it
  // ends the batch instead of adding to it.
  score: { bank: 0, lv: 0, base: 0, batch: 0, last: -99, pendT: -99 },
  goalT: -99, chainT: -99, lostT: -99, lostIdx: 0, lifeT: -99,
  cap: { t: -99, from: 0 },   // the latest capture: when, and the field share before it
  downT: -99,                 // when the Warden fell
  trail: { from: 1, t0: -99 },
  rotA: 0, lastClock: 0,
  bossBonus: 0,            // the kill bonus this stage, as the rules reported it (bossDefeated)
};
// BATCH_GAP sits just under the Volatile's fuse (1.3 s), so the capture that
// traps one and its detonation read as two awards, as their popups do (a
// capture's "+pts" is gone before the blast); awards closer together than
// that land as one burst on screen and count as one.
const BATCH_GAP = 1.28, BATCH_SHOW = 1.5, BATCH_FADE = 0.3;
// A capture surges through the HUD: the segment it added to the bar flares
// white and cools into the fill, and the percentage kicks up.
const CAP_SURGE = 0.8;
function capSurge() { return 1 - k01(G.clock, UIS.cap.t, CAP_SURGE); }
// Draws a right-aligned readout that kicks up (scale about its right edge) by k.
function kickText(c, s, rx, y, size, color, k) {
  if (k <= 0) { uiText(c, s, rx, y, size, color, 'right', 800, 0, true, 'alphabetic'); return; }
  const sc = 1 + 0.28 * k * k;
  c.save(); c.translate(rx, y - size * 0.36); c.scale(sc, sc);
  uiText(c, s, 0, size * 0.36, size, k > 0.55 ? '#ffffff' : color, 'right', 800, 0, true, 'alphabetic');
  c.restore();
}
function scoreTarget() { return G.score + Math.round(G.levelScore); }
function scoreSync(snap) {
  const S = UIS.score, bank = G.score, lv = Math.round(G.levelScore);
  if (snap || bank !== S.bank || lv < S.lv) {   // new run, new stage, banked or reset: no batch
    S.bank = bank; S.lv = lv; S.base = bank + lv; S.batch = 0; S.last = S.pendT = -99;
    return;
  }
  if (lv === S.lv) return;
  // an award announced just before the rules add it (detonate, bossDefeated)
  // is dated from its announcement
  const t = G.clock - S.pendT < 0.5 ? S.pendT : G.clock;
  if (t - S.last > BATCH_GAP) { S.batch = 0; S.base = bank + S.lv; }
  S.batch += lv - S.lv; S.last = t; S.lv = lv; S.pendT = -99;
}
// The batch while it lasts (0 once it lapses), and its opacity.
function scoreBatch() {
  const S = UIS.score, age = G.clock - S.last;
  if (S.batch <= 0 || age < 0 || age >= BATCH_SHOW) return [0, 0];
  if (!(G.state === 'play' || G.state === 'dying' || G.state === 'paused')) return [0, 0];
  return [S.batch, clamp((BATCH_SHOW - age) / BATCH_FADE, 0, 1)];
}
function bossTrail(hp) {
  const T = UIS.trail;
  return Math.max(hp, T.from - Math.max(0, G.clock - T.t0 - 0.35) * 1.4);
}

Bus.on('levelStart', () => {
  scoreSync(true);
  UIS.goalT = UIS.chainT = UIS.lostT = UIS.lifeT = UIS.cap.t = UIS.downT = -99;
  UIS.trail.from = 1; UIS.trail.t0 = -99;
  UIS.bossBonus = 0;
  Banner.cur = null;
});
// Sample the score on every rules event (plus every HUD frame), so each award
// is dated to the tick it landed on even when nothing renders in between.
for (const ev of ['launch', 'armBreak', 'armComplete', 'capture', 'massive', 'split', 'spawn', 'trapped', 'lockdown',
  'detonate', 'kill', 'pickup', 'pickupSpawn', 'pickupExpire', 'sparkDie', 'bossTele', 'bossSparks', 'bossHatch',
  'bossHurt', 'bossPhase', 'bossCrushed', 'bossDefeated', 'levelClear', 'gameOver', 'stateChange']) Bus.on(ev, () => scoreSync());
for (const ev of ['detonate', 'bossDefeated']) Bus.on(ev, () => { UIS.score.pendT = G.clock; });
Bus.on('capture', ({ chain, cells }) => {
  if (chain > 1) UIS.chainT = G.clock;
  // the grid already holds the new cells; a capture inside the surge window extends it
  const f = G.grid.frac(), live = G.clock - UIS.cap.t < CAP_SURGE;
  UIS.cap.from = Math.max(0, live ? Math.min(UIS.cap.from, f - cells / INTERIOR) : f - cells / INTERIOR);
  UIS.cap.t = G.clock;
  if (G.level && !G.level.boss && UIS.goalT < 0 && G.grid.frac() >= TARGET) UIS.goalT = G.clock;
});
Bus.on('levelClear', () => { if (G.level && !G.level.boss && UIS.goalT < 0) UIS.goalT = G.clock; });
Bus.on('armBreak', ({ shielded, lives }) => { if (!shielded) { UIS.lostT = G.clock; UIS.lostIdx = Math.max(0, lives); } });
Bus.on('pickup', ({ kind, value }) => { if (kind === 'gift' && value === 'life') UIS.lifeT = G.clock; });
// bossHurt fires before the area shrinks, so b.hp is still the old value.
Bus.on('bossHurt', ({ boss }) => { UIS.trail.from = Math.max(bossTrail(boss.hp), boss.hp); UIS.trail.t0 = G.clock; });

// ── Banners: big screen-space announcements (C4) ────────────
// One at a time; a newer one replaces the current. A slim band that holds
// for about a second, then folds away fast. It sits in the open strip above
// or below the Warden's territory, so it never covers the boss, its aura or
// the lanes its sparks will travel (they end at the territory's walls).
const BANNERS = {
  stirs:     { title: 'THE WARDEN STIRS', accent: UIC.orange, size: 34 },
  rages:     { title: 'THE WARDEN RAGES', accent: '#ff3b52', size: 34 },
  crushed:   { title: 'CRUSHED', accent: UIC.pink, size: 40 },
  destroyed: { title: 'WARDEN DESTROYED', accent: UIC.gold, size: 38 },
  out:       { title: 'OUT OF LIVES', accent: UIC.red, size: 38 },
};
const BANNER_IN = 0.24;
function bannerSprite(B) {
  return uiGlowSprite('bn:' + B.title + B.accent + B.size, B.title, B.size, 900, 5, [B.accent, B.accent], [20, 6]);
}
const Banner = {
  cur: null,
  // o: a BANNERS entry plus { sub, value, hold, out, fx, fy } (fx/fy: the boss, field px)
  show(o) {
    const b = Object.assign({ t0: G.clock, hold: 1.1, out: 0.2, accent: UIC.pink, sub: '', value: '', size: 34 }, o);
    b.H = b.value ? 84 : 58;
    b.y = bannerY(b.H, o.fx, o.fy, o.far);
    this.cur = b;
  },
  // Start the exit now, finishing within `within` seconds.
  exit(within) {
    const b = this.cur; if (!b) return;
    const a = G.clock - b.t0;
    if (a < b.hold) { b.hold = Math.max(0, a); b.out = Math.min(b.out, within); }
  },
};

// Vertical extent [top, bottom] (field px) of the open region holding (fx, fy).
const BANNER_SEEN = new Uint8Array(COLS * ROWS), BANNER_STACK = new Int32Array(COLS * ROWS);
function regionSpan(fx, fy) {
  const g = G.grid, x = Math.floor(fx / CELL), y = Math.floor(fy / CELL);
  if (g.get(x, y)) return null;
  const cells = g.c, seen = BANNER_SEEN, st = BANNER_STACK;
  seen.fill(0);
  let n = 0, y0 = y, y1 = y;
  st[n++] = y * COLS + x; seen[y * COLS + x] = 1;
  while (n) {
    const j = st[--n], yy = (j / COLS) | 0;
    if (yy < y0) y0 = yy; if (yy > y1) y1 = yy;
    for (const q of [j - 1, j + 1, j - COLS, j + COLS]) if (!seen[q] && !cells[q]) { seen[q] = 1; st[n++] = q; }
  }
  return [y0 * CELL, (y1 + 1) * CELL];
}
// Centre line (view y) for a band of height H, clear of the boss's territory.
// Of the open strips above and below the territory, the band takes the
// larger, or with `far` (the Warden still alive) the one that puts it
// farthest from the Warden; inside it, it keeps BANNER_CLEAR px from the
// territory's edge where the strip allows: the Warden's light pool and glow
// spill a little past its walls, and its lanes end at them.
const BANNER_CLEAR = 52, BANNER_EDGE = 10;
function bannerY(H, fx, fy, far) {
  if (fy == null) return FIELD_Y + FIELD_H / 2;
  const span = regionSpan(fx, fy) || [fy, fy];
  const aura = 46;   // the Warden's body and halo, even when it hugs a wall
  const top = clamp(Math.min(span[0], fy - aura), 0, FIELD_H), bot = clamp(Math.max(span[1], fy + aura), 0, FIELD_H);
  const need = H + 16, lo = H / 2 + BANNER_EDGE, hi = FIELD_H - H / 2 - BANNER_EDGE;
  const opts = [];   // [centre, strip height]
  if (top >= need) opts.push([clamp(Math.min(top / 2, top - BANNER_CLEAR - H / 2), lo, hi), top]);
  if (FIELD_H - bot >= need) opts.push([clamp(Math.max((bot + FIELD_H) / 2, bot + BANNER_CLEAR + H / 2), lo, hi), FIELD_H - bot]);
  if (!opts.length) return FIELD_Y + (fy > FIELD_H / 2 ? lo : hi);   // no clear strip: hug the far edge
  const pick = opts.reduce((a, b) => (far ? Math.abs(b[0] - fy) > Math.abs(a[0] - fy) + 24 : b[1] > a[1]) ? b : a);
  return FIELD_Y + pick[0];
}

Bus.on('bossPhase', ({ boss, phase }) => {
  const rage = phase >= 3;
  Banner.show(Object.assign({}, rage ? BANNERS.rages : BANNERS.stirs, {
    sub: rage ? 'FINAL PHASE  ·  CRUSH IT' : `PHASE ${ROMAN[phase] || phase}  ·  FASTER  ·  MORE SPARKS`,
    hold: 1.1, fx: boss ? boss.x : null, fy: boss ? boss.y : null, far: true,
  }));
});
Bus.on('bossCrushed', ({ boss }) => {
  Banner.show(Object.assign({}, BANNERS.crushed, { sub: 'NOWHERE LEFT TO RUN', hold: 1.2, fx: boss ? boss.x : null, fy: boss ? boss.y : null, far: true }));
});
Bus.on('bossDefeated', ({ x, y, bonus }) => {
  UIS.bossBonus = bonus != null ? bonus : 0;
  UIS.downT = G.clock;
  // The rules move to the tally 1.4 s later; the stateChange below folds it away then.
  Banner.show(Object.assign({}, BANNERS.destroyed, { sub: 'BOSS BONUS', value: '+' + fmtNum(bonus != null ? bonus : 10000), hold: 2.6, out: 0.3, fx: x, fy: y }));
});
Bus.on('gameOver', () => {
  // The rules already float "BREACHED" where the wall broke; the banner names the stakes.
  Banner.show(Object.assign({}, BANNERS.out, { sub: 'THE SWARM BROKE THROUGH', hold: 1.3, out: 0.25 }));
});
Bus.on('stateChange', ({ to }) => {
  if (to === 'title') Banner.cur = null;
  else if (to !== 'play' && to !== 'dying' && to !== 'paused') Banner.exit(0.25);
});

function renderBanner(c) {
  const B = Banner.cur;
  if (!B || G.state === 'paused' || G.state === 'intro' || G.state === 'title') return;
  const a = G.clock - B.t0;
  if (a < 0) return;
  if (a >= B.hold + B.out) { Banner.cur = null; return; }
  const kin = k01(a, 0, BANNER_IN), ein = uiEase.out(kin);
  const ko = 1 - k01(a, B.hold, B.out), kout = ko * ko * (3 - 2 * ko);
  const x0 = FIELD_X, x1 = FIELD_X + FIELD_W, cx = VIEW_W / 2, cy = B.y;
  const open = (kin < 1 ? uiEase.back(kin) : 1) * kout;
  const bh = B.H * open;
  c.save();
  // band: dark glass, opaque through the middle, fading out toward the field's sides
  const hg = c.createLinearGradient(x0, 0, x1, 0);
  hg.addColorStop(0, 'rgba(3,4,12,0)'); hg.addColorStop(0.2, 'rgba(3,4,12,0.86)');
  hg.addColorStop(0.8, 'rgba(3,4,12,0.86)'); hg.addColorStop(1, 'rgba(3,4,12,0)');
  c.fillStyle = hg; c.fillRect(x0, cy - bh / 2, x1 - x0, bh);
  // accent light bleeding in at the band's edges
  c.globalCompositeOperation = 'lighter';
  const wh = Math.min(10, bh / 4);
  for (const yy of [cy - bh / 2, cy + bh / 2 - wh]) {
    const g = c.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, hexA(B.accent, 0)); g.addColorStop(0.5, hexA(B.accent, 0.16)); g.addColorStop(1, hexA(B.accent, 0));
    c.fillStyle = g; c.fillRect(x0, yy, x1 - x0, wh);
  }
  c.globalCompositeOperation = 'source-over';
  const lw = (x1 - x0) * 0.46 * ein;
  hairline(c, cx - lw, cx + lw, cy - bh / 2, B.accent, 1, 1.5);
  hairline(c, cx - lw, cx + lw, cy + bh / 2 - 1.5, B.accent, 1, 1.5);
  sheen(c, x0 + (x1 - x0) * 0.16, cy - bh / 2 + 2, (x1 - x0) * 0.68, bh - 4, k01(a, 0.12, 0.6), 0.12, '#ffffff', 60);

  // title: tracks in from wide, glows in the accent, shines once; on the
  // way out the band folds shut over it
  if (ko < 1) { c.beginPath(); c.rect(x0, cy - bh / 2, x1 - x0, bh); c.clip(); }
  const vis = Math.min(ein, kout);
  c.globalAlpha = vis;
  const size = B.size, ls = 5 + 18 * (1 - ein);
  const ty = B.value ? cy - 2 : cy + 4;
  const tw = uiMeasure(c, B.title, size, 900, ls, true);
  drawGlow(c, bannerSprite(B), cx, ty - size * 0.36, vis * ein * (0.8 + 0.15 * Math.sin(a * 9)));
  const tg = c.createLinearGradient(0, ty - size * 0.75, 0, ty);
  tg.addColorStop(0, '#ffffff'); tg.addColorStop(1, shade(B.accent, 0.55));
  uiText(c, B.title, cx, ty, size, tg, 'center', 900, ls, true, 'alphabetic');
  const sp = k01(a, 0.16, 0.5);
  if (sp > 0 && sp < 1) {
    const sx = cx - tw / 2 - 60 + (tw + 120) * uiEase.inOut(sp);
    const sg = c.createLinearGradient(sx - 40, 0, sx + 40, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.95)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalCompositeOperation = 'lighter';
    uiText(c, B.title, cx, ty, size, sg, 'center', 900, ls, true, 'alphabetic');
    c.globalCompositeOperation = 'source-over';
  }
  // second line: a tracked caption, or a caption and a value
  const k2 = uiEase.out(k01(a, 0.08, 0.2));
  c.globalAlpha = Math.min(k2, kout);
  if (B.value) {
    const vw = uiMeasure(c, B.value, 24, 900, 1, true), lw2 = uiMeasure(c, B.sub, 10, 800, 4);
    const left = cx - (vw + lw2 + 14) / 2;
    uiText(c, B.sub, left, cy + 26, 10, hexA(B.accent, 0.85), 'left', 800, 4, false, 'alphabetic');
    uiText(c, B.value, left + lw2 + 14, cy + 28 + (1 - k2) * 5, 24, B.accent, 'left', 900, 1, true, 'alphabetic');
  } else if (B.sub) {
    uiText(c, B.sub, cx, cy + 21 + (1 - k2) * 4, 9.5, hexA(B.accent, 0.92), 'center', 800, 4.5, false, 'alphabetic');
  }
  // flanking ticks that slide out from the title
  c.globalAlpha = vis;
  c.fillStyle = B.accent;
  const fx = tw / 2 + 18 + 10 * (1 - ein), my = ty - size * 0.36;
  for (const s of [-1, 1]) {
    c.fillRect(cx + s * fx - (s < 0 ? 22 : 0), my - 1, 22, 2);
    c.beginPath(); c.arc(cx + s * (fx + 28), my, 2.5, 0, 7); c.fill();
  }
  c.restore();
}

function dyingVignette(c) {
  const k = clamp(G.stateT / 0.6, 0, 1);
  vignette(c, '#ff2040', 0.55 * k, 0.2, true);
}

// ── HUD ─────────────────────────────────────────────────────
// Modules left to right, each a tracked label over a value:
// STAGE · SCORE (+ stage multiplier) · CAPTURED or WARDEN bar · CHAIN
// · LIVES · POWER-UPS · rotate button.
const HUDL = { lab: 21, val: 49, mid: 41 };
// Module dividers, each centred in the gutter between two modules.
const HUD_DIV = [85, 235, 447, 517, 615];

function renderHUD(c) {
  const dt = clamp(G.clock - UIS.lastClock, 0, 1); UIS.lastClock = G.clock;
  scoreSync();
  c.save();
  hudFrame(c);
  hudStage(c, 18);
  hudScore(c, 98, 124);
  if (G.level && G.level.boss) hudBoss(c, 248, 184); else hudCapture(c, 248, 184);
  hudChain(c, 482);
  hudLives(c, 530);
  hudPowers(c, 628, 100);
  hudRotate(c, dt);
  c.restore();
}

function stageAccent(a = 1) { return `hsla(${((G.hue || 0) + 160) % 360},90%,72%,${a})`; }

function hudFrame(c) {
  const hue = G.hue == null ? THEME.baseHue : G.hue;
  const g = c.createLinearGradient(0, 0, 0, HUD_H);
  g.addColorStop(0, `hsl(${hue},40%,11%)`); g.addColorStop(1, `hsl(${hue},48%,5%)`);
  c.fillStyle = g; c.fillRect(0, 0, VIEW_W, HUD_H);
  const lg = c.createLinearGradient(0, 0, VIEW_W, 0);
  lg.addColorStop(0, stageAccent(0)); lg.addColorStop(0.5, stageAccent(0.7)); lg.addColorStop(1, stageAccent(0));
  c.fillStyle = lg; c.fillRect(0, HUD_H - 1, VIEW_W, 1);
  c.fillStyle = 'rgba(255,255,255,0.035)'; c.fillRect(0, 0, VIEW_W, 1);
  c.fillStyle = 'rgba(255,255,255,0.07)';
  for (const x of HUD_DIV) c.fillRect(x, 13, 1, 40);
}

function hudStage(c, x) {
  const L = G.level, endless = G.isEndless();
  uiLabel(c, endless ? 'ENDLESS' : 'STAGE', x, HUDL.lab);
  if (L && L.boss) { uiText(c, 'BOSS', x, HUDL.val, 18, UIC.pink, 'left', 900, 1, true, 'alphabetic'); return; }
  const n = endless ? G.levelIndex - LEVELS.length + 1 : G.levelIndex + 1;
  uiText(c, String(n), x, HUDL.val, 21, UIC.ink, 'left', 800, 0, true, 'alphabetic');
  if (!endless) {
    const w = uiMeasure(c, String(n), 21, 800, 0, true);
    uiText(c, '/' + LEVELS.length, x + w + 2, HUDL.val, 12, UIC.dim, 'left', 700, 0, false, 'alphabetic');
  }
}

const DIGIT_PITCH = {};
// Fixed-pitch digits with dim leading zeros. With `from`, the digits that
// differ from it (everything from the first change on) are lit by `hot`.
function hudDigits(c, v, x, y, size, minLen, color, lead0, from = null, hot = 0) {
  const s = String(Math.max(0, Math.round(v))), str = s.padStart(minLen, '0');
  uiSetFont(c, size, 800, true);
  const p = DIGIT_PITCH[size] || (DIGIT_PITCH[size] = c.measureText('0').width);
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  const lead = str.length - s.length;
  let i0 = str.length;
  if (from != null && hot > 0) {
    const fs = String(Math.max(0, Math.round(from))).padStart(str.length, '0');
    i0 = 0; while (i0 < str.length && str[i0] === fs[i0]) i0++;
  }
  if (i0 < str.length) {   // a warm underglow behind the changed run
    const gx = x + p * (i0 + str.length) / 2, gw = p * (str.length - i0) / 2 + 8;
    c.save(); c.globalCompositeOperation = 'lighter';
    c.translate(gx, y - size * 0.36); c.scale(gw, size * 0.62);
    uiGlow(c, 0, 0, 1, UIC.gold, 0.28 * hot);
    c.restore();
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  }
  const warm = `rgb(${Math.round(238 + 17 * hot)},243,${Math.round(255 - 70 * hot)})`;   // ink → #fff3b9
  for (let i = 0; i < str.length; i++) {
    c.fillStyle = i < lead ? lead0 : i >= i0 ? warm : color;
    c.fillText(str[i], x + p * (i + 0.5), y);
  }
}

// Label row: SCORE, and at the right the gold "+N" of the current award
// batch in its own slot (the label never gives way to it). Value row: the
// digits, then the stage multiplier pill that will scale them at the tally.
function hudScore(c, x, w) {
  const S = UIS.score, v = S.bank + S.lv;
  uiLabel(c, 'SCORE', x, HUDL.lab);
  // The batch shows unless it would just repeat the score (a fresh run's first captures).
  const [gain, ga] = scoreBatch();
  if (gain > 0 && gain < v * 0.9) {
    const pop = 1 - uiEase.out(k01(G.clock, S.last, 0.2));   // each award in the batch kicks it up
    const gs = '+' + fmtNum(gain), room = w - uiMeasure(c, 'SCORE', 10, 700, 1.8) - 10;
    let gz = 11, gw = uiMeasure(c, gs, gz, 800, 0.5);
    while (gw > room && gz > 8) gw = uiMeasure(c, gs, gz -= 0.5, 800, 0.5);
    c.save(); c.globalAlpha *= ga;
    c.save(); c.globalCompositeOperation = 'lighter';   // a warm underglow lifts it off the plate
    c.translate(x + w - gw / 2, HUDL.lab - 4 - 3 * pop); c.scale(gw / 2 + 8, 9);
    uiGlow(c, 0, 0, 1, UIC.gold, 0.16 + 0.22 * pop);
    c.restore();
    uiText(c, gs, x + w, HUDL.lab - 3 * pop, gz, pop > 0.5 ? '#fff1b0' : UIC.gold, 'right', 800, 0.5, false, 'alphabetic');
    c.restore();
  }
  // stage multiplier pill, closing the value row
  const m = G.levelMult, ms = multLabel(m);
  const pw = uiMeasure(c, ms, 10, 800) + 10, px = x + w - pw, py = HUDL.mid - 6.5;
  roundRect(c, px, py, pw, 13, 6.5);
  if (m === 1) { c.strokeStyle = 'rgba(160,175,230,0.35)'; c.lineWidth = 1; c.stroke(); }
  else { c.fillStyle = m > 1 ? UIC.gold : UIC.red; c.fill(); }
  uiText(c, ms, px + pw / 2, py + 6.8, 10, m === 1 ? UIC.dim : '#140c00', 'center', 800);
  // digits the current batch changed glow warm, then cool back to ink
  const age = G.clock - S.last, hot = S.batch > 0 && age >= 0 && age < 1.2 ? 1 - age / 1.2 : 0;
  const len = Math.max(7, String(Math.max(0, Math.round(v))).length);   // past 7 digits, shrink to keep clear of the pill
  hudDigits(c, v, x, HUDL.val, len > 7 ? Math.floor(21 * 7 / len) : 21, 7, UIC.ink, 'rgba(200,212,255,0.2)', hot > 0 ? S.base : null, hot);
}

function barTrack(c, x, y, w, h) {
  roundRect(c, x, y, w, h, h / 2);
  c.fillStyle = 'rgba(255,255,255,0.07)'; c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1; c.stroke();
}
// Fills [x, x+fw] of a rounded bar; draws nothing for an empty bar.
function barFill(c, x, y, w, h, fw, style) {
  if (fw < 0.5) return false;
  c.save(); roundRect(c, x, y, w, h, h / 2); c.clip();
  c.fillStyle = style; c.fillRect(x, y, fw, h);
  c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(x, y, fw, 1.5);
  c.restore();
  return true;
}
function barTip(c, x, y, h, color) {
  c.save(); c.globalCompositeOperation = 'lighter';
  uiGlow(c, x, y + h / 2, 11, color, 0.55);
  c.fillStyle = '#ffffff'; c.fillRect(x - 1.5, y - 1, 2, h + 2);
  c.restore();
}

function hudCapture(c, x, w) {
  const f = G.grid.frac(), goal = f >= TARGET, t = G.clock;
  const y = HUDL.mid - 4, h = 8, fw = w * Math.min(1, f), mx = x + w * TARGET;
  uiLabel(c, 'CAPTURED', x, HUDL.lab);
  const right = `/ ${Math.round(TARGET * 100)}%`;
  const rw = uiMeasure(c, right, 10, 700);
  uiText(c, right, x + w, HUDL.lab, 10, goal ? hexA(UIC.mint, 0.7) : UIC.dim, 'right', 700, 0, false, 'alphabetic');
  const ps = pct(f) + '%', sk = capSurge();
  kickText(c, ps, x + w - rw - 5, HUDL.lab + 0.5, 14, goal ? UIC.mint : UIC.ink, sk);
  if (goal) {   // check mark ahead of the number
    const cw = uiMeasure(c, ps, 14, 800, 0, true), cx0 = x + w - rw - 5 - cw - 14;
    c.save(); c.strokeStyle = UIC.mint; c.lineWidth = 2; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(cx0, HUDL.lab - 5); c.lineTo(cx0 + 3.5, HUDL.lab - 1.5); c.lineTo(cx0 + 9, HUDL.lab - 9); c.stroke(); c.restore();
  }
  if (goal) {   // steady celebration: soft bloom under the bar
    c.save(); c.globalCompositeOperation = 'lighter';
    c.translate(x + fw * 0.5, y + h / 2); c.scale(fw * 0.62, 13);
    uiGlow(c, 0, 0, 1, UIC.mint, 0.22 + 0.08 * Math.sin(t * 4));
    c.restore();
  }
  barTrack(c, x, y, w, h);
  const g = c.createLinearGradient(x, 0, x + w, 0);
  if (goal) { g.addColorStop(0, '#3fe0a0'); g.addColorStop(0.7, '#a8ff9a'); g.addColorStop(1, '#ffe46a'); }
  else { g.addColorStop(0, '#1596ff'); g.addColorStop(1, '#6ff2d8'); }
  if (barFill(c, x, y, w, h, fw, g)) {
    if (goal) {   // travelling shimmer inside the fill
      c.save(); c.beginPath(); c.rect(x, y, fw, h); c.clip();
      sheen(c, x, y, fw, h, ((t * 0.6) % 1.3) / 1.3 * 1.2 - 0.1, 0.65);
      c.restore();
    }
    if (sk > 0) {   // the new segment flares, then cools into the fill
      const sx0 = x + w * Math.min(1, UIS.cap.from), sw = Math.max(0, x + fw - sx0);
      c.save(); c.globalCompositeOperation = 'lighter';
      c.translate(sx0 + sw / 2, y + h / 2); c.scale(sw / 2 + 14, 12);
      uiGlow(c, 0, 0, 1, goal ? UIC.mint : UIC.cyan, 0.5 * sk);
      c.restore();
      barFill(c, x, y, w, h, fw, `rgba(255,255,255,${0.75 * sk * sk})`);
      if (sx0 > x + 1) {   // keep the old fill untouched by the flare
        c.save(); c.beginPath(); c.rect(x, y - 1, sx0 - x, h + 2); c.clip();
        barFill(c, x, y, w, h, fw, g);
        c.restore();
      }
    }
    barTip(c, x + fw, y, h, goal ? UIC.mint : UIC.cyan);
  }
  // goal marker
  c.save();
  c.fillStyle = goal ? '#ffffff' : UIC.gold;
  c.fillRect(mx - 1, y - 4, 2, h + 8);
  c.beginPath(); c.moveTo(mx - 4, y - 8); c.lineTo(mx + 4, y - 8); c.lineTo(mx, y - 3.5); c.closePath(); c.fill();
  // crossing burst
  const gk = 1 - k01(t, UIS.goalT, 1.1);
  if (gk > 0 && gk < 1) {
    c.globalCompositeOperation = 'lighter';
    uiGlow(c, mx, y + h / 2, 12 + 22 * (1 - gk), UIC.mint, gk);
    c.strokeStyle = `rgba(255,255,255,${gk * gk})`; c.lineWidth = 1.5;
    c.beginPath(); c.ellipse(mx, y + h / 2, 6 + 40 * (1 - gk), 4 + 10 * (1 - gk), 0, 0, 7); c.stroke();
    c.fillStyle = `rgba(220,255,235,${gk * 0.6})`; c.fillRect(x, y, fw, h);
  }
  c.restore();
}

// The boss stage: the Warden's territory bar, and at the right a FIELD
// readout so the capture count never leaves the HUD.
const BOSS_FIELD_W = 40;
function hudBoss(c, x, w) {
  const b = G.boss, t = G.clock;
  const hp = b ? b.hp : 0, ph = b ? b.phase : 3, col = PHASE_COL[ph] || UIC.pink;
  const y = HUDL.mid - 4, h = 8, dying = b && b.dying >= 0;
  hudField(c, x + w - BOSS_FIELD_W, BOSS_FIELD_W);
  w -= BOSS_FIELD_W + 14;
  uiText(c, 'WARDEN', x, HUDL.lab, 10, b ? col : UIC.dim, 'left', 800, 1.8, false, 'alphabetic');
  if (!b) { hudBossDown(c, x, w, y, h); return; }
  if (dying) {
    uiText(c, 'CRUSHED', x + w, HUDL.lab, 10, UIC.ink, 'right', 800, 1.8, false, 'alphabetic');
  } else {
    const hs = Math.max(1, pct(hp)) + '%';
    const pw = uiMeasure(c, hs, 14, 800, 0, true);
    uiText(c, hs, x + w, HUDL.lab + 0.5, 14, UIC.ink, 'right', 800, 0, true, 'alphabetic');
    const rs = ROMAN[ph], rw = uiMeasure(c, rs, 9, 900, 1) + 10, rx = x + w - pw - 6 - rw;
    roundRect(c, rx, HUDL.lab - 10, rw, 13, 3); c.fillStyle = col; c.fill();
    uiText(c, rs, rx + rw / 2, HUDL.lab - 3.2, 9, '#1a0010', 'center', 900, 1);
  }
  if (ph >= 3 && b && !dying) {   // rage: the bar smoulders
    c.save(); c.globalCompositeOperation = 'lighter';
    c.translate(x + w * 0.5, y + h / 2); c.scale(w * 0.62, 14);
    uiGlow(c, 0, 0, 1, '#ff2840', 0.28 + 0.12 * Math.sin(t * 10));
    c.restore();
  }
  barTrack(c, x, y, w, h);
  // phase zones: faint tint for the segment the Warden is in
  const tr = bossTrail(hp);
  if (b && tr > hp + 0.002) barFill(c, x, y, w, h, w * tr, 'rgba(255,235,240,0.55)');
  const g = c.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, shade(col, -0.35)); g.addColorStop(1, shade(col, 0.25));
  if (barFill(c, x, y, w, h, w * hp, g)) {
    if (b && b.hurt > 0) barFill(c, x, y, w, h, w * hp, `rgba(255,255,255,${clamp(b.hurt / 0.4, 0, 1) * 0.85})`);
    barTip(c, x + w * hp, y, h, col);
  }
  for (const m of [0.62, 0.3]) {
    const tx = x + w * m;
    c.fillStyle = hp > m ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.3)';
    c.fillRect(tx - 0.75, y - 3, 1.5, h + 6);
  }
  // each segment of the bar names its phase; the live one is lit
  const segs = [[0.62, 1, 1], [0.3, 0.62, 2], [0, 0.3, 3]];
  for (const [a0, a1, p] of segs) {
    const on = !dying && p === ph;
    uiText(c, ROMAN[p], x + w * (a0 + a1) / 2, y + h + 11.5, 9, on ? PHASE_COL[p] : 'rgba(160,175,230,0.28)', 'center', 900, 1.2, false, 'alphabetic');
  }
}

// After the kill: the bar is spent and gilt; a gold check and DOWN close the
// label row. For a moment the gilding flares and a shine runs along it.
function hudBossDown(c, x, w, y, h) {
  const fl = 1 - k01(G.clock, UIS.downT, 1.2);
  const dw = uiMeasure(c, 'DOWN', 10, 800, 1.8), cx0 = x + w - dw - 15;
  if (fl > 0) {
    c.save(); c.globalCompositeOperation = 'lighter';
    c.translate(x + w / 2, y + h / 2); c.scale(w * 0.6, 14);
    uiGlow(c, 0, 0, 1, UIC.gold, 0.4 * fl);
    c.restore();
    c.save(); c.globalCompositeOperation = 'lighter';
    c.translate(cx0 + (dw + 15) / 2, HUDL.lab - 4); c.scale((dw + 15) / 2 + 10, 10);
    uiGlow(c, 0, 0, 1, UIC.gold, 0.35 * fl);
    c.restore();
  }
  uiText(c, 'DOWN', x + w, HUDL.lab, 10, fl > 0.6 ? '#fff1b0' : UIC.gold, 'right', 800, 1.8, false, 'alphabetic');
  c.save(); c.strokeStyle = UIC.gold; c.lineWidth = 2; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(cx0, HUDL.lab - 5); c.lineTo(cx0 + 3.5, HUDL.lab - 1.5); c.lineTo(cx0 + 9, HUDL.lab - 9); c.stroke();
  c.restore();
  barTrack(c, x, y, w, h);
  if (fl > 0) barFill(c, x, y, w, h, w, hexA(UIC.gold, 0.55 * fl * fl));
  sheen(c, x, y, w, h, k01(G.clock, UIS.downT + 0.1, 0.9), 0.8, '#fff6cc', 30);
  roundRect(c, x + 0.5, y + 0.5, w - 1, h - 1, h / 2);
  c.strokeStyle = hexA(UIC.gold, 0.35 + 0.5 * fl); c.lineWidth = 1; c.stroke();
}

// FIELD: the captured share of the field (same floor rule as everywhere),
// label over value like every module; it turns mint once the field is whole.
function hudField(c, x, w) {
  const p = pct(G.grid.frac()), cx = x + w / 2;
  c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(x - 7.5, 16, 1, 34);
  uiLabel(c, 'FIELD', cx, HUDL.lab, UIC.dim, 'center');
  const pw = uiMeasure(c, p + '%', 14, 800, 0, true);
  kickText(c, p + '%', cx + pw / 2, HUDL.mid + 5.5, 14, p >= 100 ? UIC.mint : UIC.ink, capSurge());
}

// The chain exactly as the rules hold it: G.chain is the count, G.chainT the
// seconds left to extend it (the ring). No chain running (G.chain 0, as after
// the tally) shows a faint dash in an empty ring.
function hudChain(c, cx) {
  const cy = HUDL.mid, r = 12, t = G.clock;
  uiLabel(c, 'CHAIN', cx, HUDL.lab, UIC.dim, 'center');
  const n = G.chain | 0, live = n >= 1;
  const k = live ? clamp(G.chainT / TUNE.chainWindow, 0, 1) : 0;
  const hot = n >= 2;
  const pulse = live ? 1 - k01(t, UIS.chainT, 0.35) : 0;
  c.save();
  c.strokeStyle = 'rgba(255,255,255,0.09)'; c.lineWidth = 3;
  c.beginPath(); c.arc(cx, cy, r, 0, 7); c.stroke();
  if (k > 0) {
    const col = hot ? UIC.gold : UIC.cyan;
    if (hot) { c.globalCompositeOperation = 'lighter'; uiGlow(c, cx, cy, r + 7 + pulse * 6, UIC.gold, 0.22 + pulse * 0.25); c.globalCompositeOperation = 'source-over'; }
    c.strokeStyle = col; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.arc(cx, cy, r + pulse * 3, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); c.stroke();
  }
  if (live) uiText(c, '×' + n, cx + 0.5, cy + 0.5, 12 + pulse * 3, hot ? UIC.gold : UIC.ink, 'center', 800, 0, true);
  else { c.fillStyle = UIC.faint; c.fillRect(cx - 4, cy - 0.75, 8, 1.5); }
  c.restore();
}

function heart(c, x, y, s, color, a = 1) {
  c.save(); c.globalAlpha *= a;
  c.globalCompositeOperation = 'lighter'; uiGlow(c, x, y, 11 * s / 0.72, color, 0.3); c.globalCompositeOperation = 'source-over';
  drawGiftIcon(c, 'life', x, y, s, color);
  c.restore();
}
function hudLives(c, x) {
  const n = G.lives, t = G.clock, y = HUDL.mid + 0.5;
  uiLabel(c, 'LIVES', x, HUDL.lab);
  const pop = 1 - k01(t, UIS.lifeT, 0.4);
  if (n <= 0) {   // none left: a spent, unlit heart holds the slot
    c.save(); c.globalAlpha *= 0.5; drawGiftIcon(c, 'life', x + 8, y, 0.72, '#4a4f72'); c.restore();
  } else if (n <= 5) {
    for (let i = 0; i < n; i++) heart(c, x + 8 + i * 15, y, 0.72 * (i === n - 1 ? 1 + pop * 0.6 : 1), n === 1 ? '#ff4060' : '#ff5f8f');
    if (n === 1 && G.state === 'play') heart(c, x + 8, y, 0.72, '#ffffff', 0.25 + 0.25 * Math.sin(t * 8));
  } else {
    heart(c, x + 8, y, 0.8, '#ff5f8f');
    uiText(c, '×' + n, x + 20, HUDL.val, 18, UIC.ink, 'left', 800, 0, true, 'alphabetic');
  }
  // a heart that just broke flies apart
  const la = G.clock - UIS.lostT;
  if (la >= 0 && la < 0.8 && UIS.lostIdx < 5) {
    const k = la / 0.8, hx = x + 8 + UIS.lostIdx * 15;
    c.save(); c.globalAlpha = 1 - k;
    for (const s of [-1, 1]) {
      c.save(); c.translate(hx + s * k * 7, y + k * k * 10); c.rotate(s * k * 0.8);
      c.beginPath(); c.rect(s < 0 ? -9 : 0, -9, 9, 18); c.clip();
      drawGiftIcon(c, 'life', 0, 0, 0.72 * (1 + k * 0.3), k < 0.2 ? '#ffffff' : '#ff3050');
      c.restore();
    }
    c.restore();
  }
}

function hudPowers(c, x, w) {
  const list = [];
  if (G.overdrive > 0) list.push(['overdrive', '×' + G.overdrive]);
  if (G.stasis > 0) list.push(['stasis', Math.ceil(G.stasis) + 's', G.stasis / TUNE.stasisTime]);
  if (G.lightning > 0) list.push(['lightning', '+' + Math.round(G.lightning * 100) + '%']);
  if (G.shield) list.push(['shield', 'ON']);
  if (list.length <= 2) uiLabel(c, 'POWER-UPS', x, HUDL.lab);
  const two = list.length > 2;
  const cw = (w - 4) / 2, ch = two ? 15 : 20;
  if (list.length < 2) {   // empty slots wait as dashed ghosts, the same size as a held power-up
    c.save(); c.setLineDash([3, 3]); c.strokeStyle = 'rgba(160,175,230,0.26)'; c.lineWidth = 1;
    for (let i = list.length; i < 2; i++) {
      const sx = x + i * (cw + 4), sy = HUDL.mid - ch / 2;
      roundRect(c, sx + 0.5, sy + 0.5, cw - 1, ch - 1, 4); c.stroke();
      c.fillStyle = 'rgba(160,175,230,0.24)'; c.beginPath(); c.arc(sx + cw / 2, sy + ch / 2, 1.6, 0, 7); c.fill();
    }
    c.restore();
  }
  list.forEach(([k, s, frac], i) => {
    const col = GIFTS[k].color;
    const cx = x + (i % 2) * (cw + 4), cy = two ? 13 + Math.floor(i / 2) * 20 : HUDL.mid - ch / 2;
    roundRect(c, cx, cy, cw, ch, 4);
    c.fillStyle = hexA(col, 0.13); c.fill();
    c.strokeStyle = hexA(col, 0.5); c.lineWidth = 1; c.stroke();
    if (frac != null) { c.fillStyle = hexA(col, 0.8); c.fillRect(cx + 3, cy + ch - 2.5, (cw - 6) * clamp(frac, 0, 1), 1.5); }
    drawGiftIcon(c, k, cx + (two ? 9 : 11), cy + ch / 2, two ? 0.55 : 0.7, col);
    uiText(c, s, cx + cw - 5, cy + ch / 2 + 0.5, two ? 10 : 11, UIC.ink, 'right', 800);
  });
}

function hudRotate(c, dt) {
  const { x, y, r } = ROT_BTN, t = G.clock;
  const hov = G.mouse.seen && Math.hypot(G.mouse.x - x, G.mouse.y - y) < r;
  const target = G.cursor.orient === 'v' ? Math.PI / 2 : 0;
  UIS.rotA = dt > 0.1 ? target : UIS.rotA + (target - UIS.rotA) * Math.min(1, dt * 20);
  c.save(); c.translate(x, y);
  const g = c.createRadialGradient(0, -6, 2, 0, 0, r);
  g.addColorStop(0, hov ? 'rgba(127,232,255,0.32)' : 'rgba(127,232,255,0.16)'); g.addColorStop(1, 'rgba(127,232,255,0.04)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.strokeStyle = hov ? UIC.cyan : 'rgba(127,232,255,0.65)'; c.lineWidth = 1.5; c.stroke();
  // two short arcs hint that it turns
  c.strokeStyle = c.fillStyle = 'rgba(127,232,255,0.5)'; c.lineWidth = 1.5;
  for (const a0 of [-1.25, Math.PI - 1.25]) {
    const a1 = a0 + 0.8, R = r + 4;
    c.beginPath(); c.arc(0, 0, R, a0, a1); c.stroke();
    const ex = Math.cos(a1) * R, ey = Math.sin(a1) * R, tx = -Math.sin(a1), ty = Math.cos(a1);
    c.beginPath(); c.moveTo(ex + tx * 4, ey + ty * 4); c.lineTo(ex - ty * 3, ey + tx * 3); c.lineTo(ex + ty * 3, ey - tx * 3); c.closePath(); c.fill();
  }
  c.rotate(UIS.rotA);
  c.strokeStyle = '#ffffff'; c.fillStyle = '#ffffff'; c.lineWidth = 2.2; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-8, 0); c.lineTo(8, 0); c.stroke();
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 13, 0); c.lineTo(s * 6.5, -4.5); c.lineTo(s * 6.5, 4.5); c.closePath(); c.fill(); }
  c.restore();
}

// ── Menus ───────────────────────────────────────────────────
// Item hit-rects are rebuilt here every frame; input reads m.rects.
function renderMenu(c) {
  const m = G.menu; if (!m) return;
  const t = G.clock, w = 280, h = 34;
  m.rects = [];
  // "MUSIC: ON" and the like draw as a name and a switch pill; the switches
  // of one menu line up in a column, names right-aligned against them.
  const TOG = /^(.+): (ON|OFF)$/, gap = 14, pw = uiMeasure(c, 'OFF', 10, 800, 1.5) + 18;
  let tn = 0;
  for (const it of m.items) { const q = TOG.exec(it.label); if (q) tn = Math.max(tn, uiMeasure(c, q[1], 15, 800, 3)); }
  m.items.forEach((it, i) => {
    const y = m.y + i * 40, x = VIEW_W / 2 - w / 2;
    m.rects.push([x, y - h / 2, w, h]);
    const sel = i === m.sel, size = sel ? 15 : 14, wt = sel ? 800 : 700, col = sel ? '#ffffff' : '#97a3d6';
    const tog = TOG.exec(it.label);
    const tw = tog ? tn + gap + pw : uiMeasure(c, it.label, size, wt, 3);
    if (sel) {
      const g = c.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, 'rgba(127,232,255,0)'); g.addColorStop(0.5, 'rgba(127,232,255,0.2)'); g.addColorStop(1, 'rgba(127,232,255,0)');
      c.fillStyle = g; c.fillRect(x, y - h / 2, w, h);
      hairline(c, x, x + w, y - h / 2, UIC.cyan, 0.9);
      hairline(c, x, x + w, y + h / 2 - 1, UIC.cyan, 0.9);
      const off = 14 + Math.sin(t * 6) * 2;
      c.fillStyle = UIC.cyan;
      for (const s of [-1, 1]) {
        const ax = VIEW_W / 2 + s * (tw / 2 + off);
        c.beginPath(); c.moveTo(ax, y - 5); c.lineTo(ax + s * 6, y); c.lineTo(ax, y + 5); c.closePath(); c.fill();
      }
    }
    if (!tog) { uiText(c, it.label, VIEW_W / 2, y + 1, size, col, 'center', wt, 3); return; }
    const x0 = VIEW_W / 2 - tw / 2, on = tog[2] === 'ON', px = x0 + tn + gap, ph = 17;
    uiText(c, tog[1], x0 + tn, y + 1, size, col, 'right', wt, 3);
    roundRect(c, px, y - ph / 2 + 0.5, pw, ph, ph / 2);
    if (on) { c.fillStyle = hexA(UIC.mint, sel ? 0.2 : 0.12); c.fill(); }
    c.strokeStyle = on ? hexA(UIC.mint, sel ? 0.85 : 0.55) : 'rgba(160,175,230,0.35)'; c.lineWidth = 1; c.stroke();
    uiText(c, tog[2], px + pw / 2 + 0.75, y + 1.5, 10, on ? UIC.mint : UIC.dim, 'center', 800, 1.5);
  });
}

// ── Title ───────────────────────────────────────────────────
// The painting, its grade and vignette come pre-composed (TITLE_BG, built
// at init); it drifts a few pixels side to side.
function titleBackdrop(c, t) {
  if (revealReady(0) && (!TITLE_BG.cv || Math.abs(TITLE_BG.k - Math.max(1, viewScale)) > 0.01)) buildTitleBackdrop();
  if (TITLE_BG.cv) {
    c.drawImage(TITLE_BG.cv, -TITLE_BG.pan + Math.sin(t * 0.05) * TITLE_BG.pan, 0, VIEW_W + TITLE_BG.pan * 2, VIEW_H);
    return;
  }
  c.drawImage(G.bgLayer, 0, 0, VIEW_W, VIEW_H);
  const g = c.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, 'rgba(4,5,16,0.82)'); g.addColorStop(0.38, 'rgba(4,5,16,0.42)');
  g.addColorStop(0.7, 'rgba(4,5,16,0.5)'); g.addColorStop(1, 'rgba(4,5,16,0.9)');
  c.fillStyle = g; c.fillRect(0, 0, VIEW_W, VIEW_H);
  vignette(c, '#02030a', 0.7, 0.3);
}

// Berths for the title cast [x, y, phase], by G.deco index (drifter, skitter,
// splitter, volatile, seeker, drifter, skitter, seeker): four a side in a
// zigzag, centres at least 110 px apart, between the tagline (y 214) and the
// controls panel (y 476), outside the menu column (x 260-540). Each orbit
// stays within DECO_ORBIT, so two sprites (about 30 px in radius at
// DECO_SCALE) never meet.
const DECO_ORBIT = 9, DECO_SCALE = 2.4;
const DECO_SLOTS = [
  [66, 292, 0.0], [198, 424, 2.1], [734, 292, 4.4], [180, 316, 1.3],
  [88, 404, 3.2], [602, 424, 5.0], [712, 404, 0.7], [620, 316, 2.6],
];

// A glass berth under each cast member, in the intro card's specimen
// language: a dark lens that lifts the sprite off the painting, lit from
// above in the creature's own glow, a hairline rim and a slow dashed orbit.
// Berths sit at least 92 px apart even at the ends of their orbits, so two
// dashed rings (BERTH_R + 5) never touch.
const BERTH_R = 38;
function castBerth(c, x, y, d, t, ph) {
  if (!d) return;
  const R = BERTH_R;
  c.save(); c.translate(x, y);
  const g = c.createRadialGradient(0, -R * 0.45, 2, 0, 0, R);
  g.addColorStop(0, hexA(d.glow, 0.26)); g.addColorStop(0.6, 'rgba(7,9,24,0.64)'); g.addColorStop(1, 'rgba(4,5,14,0.8)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
  c.strokeStyle = hexA(d.color, 0.4); c.lineWidth = 1.25; c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.16)'; c.lineWidth = 1;   // glass catchlight
  c.beginPath(); c.arc(0, 0, R - 3, Math.PI * 1.08, Math.PI * 1.42); c.stroke();
  c.setLineDash([3, 7]); c.lineDashOffset = -(t * 10 + ph * 7);
  c.strokeStyle = hexA(d.color, 0.3);
  c.beginPath(); c.arc(0, 0, R + 5, 0, 7); c.stroke();
  c.restore();
}

function renderTitle(c) {
  const t = G.clock, T = G.stateT;
  titleBackdrop(c, t);
  // The attract-mode swarm, full strength and drawn large: the cast. Each
  // member keeps its own berth beside the menu (DECO_SLOTS) and drifts in a
  // small orbit around it, so no two ever touch and none crosses the logo,
  // menu or controls; its live motion still drives facing, trail and gait.
  G.deco.forEach((e, i) => {
    const s = DECO_SLOTS[i];
    if (!s || e.dead) return;
    const ph = s[2], sx = s[0] + Math.sin(t * 0.55 + ph) * DECO_ORBIT, sy = s[1] + Math.sin(t * 0.8 + ph * 1.7) * DECO_ORBIT * 0.7;
    castBerth(c, sx, sy, ENEMY[e.type], t, ph);
    c.save(); c.translate(sx, sy); c.scale(DECO_SCALE, DECO_SCALE); c.translate(-e.x, -e.y);
    drawEnemy(c, e, t); c.restore();
  });
  // veil so logo and menu always read over the swarm and painting
  const vg = c.createRadialGradient(VIEW_W / 2, 250, 40, VIEW_W / 2, 250, 330);
  vg.addColorStop(0, 'rgba(3,4,12,0.55)'); vg.addColorStop(1, 'rgba(3,4,12,0)');
  c.fillStyle = vg; c.fillRect(0, 0, VIEW_W, VIEW_H);

  renderLogo(c, VIEW_W / 2, 150, T);
  const k = uiEase.out(k01(T, 0.5, 0.5));
  c.save(); c.globalAlpha = k;
  uiText(c, 'SEAL THE FIELD   ·   TRAP THE SWARM   ·   CRUSH THE WARDEN', VIEW_W / 2, 214, 11, '#a9ecff', 'center', 700, 3.2, false, 'alphabetic');
  if (Save.data.best) {
    const bs = 'BEST  ' + fmtNum(Save.data.best);
    uiText(c, bs, VIEW_W / 2, 240, 11, UIC.gold, 'center', 800, 2.5, false, 'alphabetic');
  }
  c.restore();
  c.save(); c.globalAlpha = uiEase.out(k01(T, 0.7, 0.4));
  renderMenu(c);
  c.restore();
  const m = G.menu, last = m ? m.y + (m.items.length - 1) * 40 + 22 : 400;
  renderControls(c, Math.max(476, last + 8));
}

function renderLogo(c, cx, by, T) {
  const word = 'BARRACK', size = 96, ls = 12;
  const k = uiEase.out(k01(T, 0, 0.7));
  const lsA = ls + 26 * (1 - k);
  c.save(); c.globalAlpha = k;
  const spr = uiGlowSprite('logo', word, size, 900, ls, ['#2bd4ff', '#ff4fd0'], [34, 12]);
  drawGlow(c, spr, cx, by - size * 0.36, 0.75 + 0.15 * Math.sin(T * 1.7));
  // extruded shadow layers, then a chrome gradient face
  for (let i = 4; i >= 1; i--) uiText(c, word, cx, by + i * 1.5, size, `rgba(40,20,90,${0.5 - i * 0.08})`, 'center', 900, lsA, true, 'alphabetic');
  const g = c.createLinearGradient(0, by - size * 0.74, 0, by);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#dff8ff'); g.addColorStop(0.52, '#8fdcff'); g.addColorStop(1, '#c48bff');
  uiText(c, word, cx, by, size, g, 'center', 900, lsA, true, 'alphabetic');
  const tw = uiMeasure(c, word, size, 900, ls, true);
  // a light sweep across the letters every few seconds
  const sp = ((T + 1.2) % 4.5) / 1.1;
  if (sp < 1) {
    const sx = cx - tw / 2 - 60 + (tw + 120) * uiEase.inOut(sp);
    const sg = c.createLinearGradient(sx - 50, 0, sx + 50, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.85)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalCompositeOperation = 'lighter';
    uiText(c, word, cx, by, size, sg, 'center', 900, lsA, true, 'alphabetic');
    c.globalCompositeOperation = 'source-over';
  }
  // the game in one line: a wall fires from the centre in two arms and seals
  const p = T % 6, hw = tw / 2 + 24, wy = by + 22;
  const grow = uiEase.out(k01(p, 0.4, 0.9)), fade = 1 - k01(p, 5.3, 0.6);
  const ext = hw * grow;
  if (ext > 1 && fade > 0) {
    c.globalAlpha = k * fade;
    c.fillStyle = 'rgba(191,244,255,0.16)'; c.fillRect(cx - hw, wy - 1, hw * 2, 2);
    c.globalCompositeOperation = 'lighter';
    const bg = c.createLinearGradient(cx - ext, 0, cx + ext, 0);
    bg.addColorStop(0, 'rgba(127,232,255,0.9)'); bg.addColorStop(0.5, 'rgba(255,255,255,1)'); bg.addColorStop(1, 'rgba(127,232,255,0.9)');
    c.fillStyle = bg; c.fillRect(cx - ext, wy - 1.5, ext * 2, 3);
    const seal = 1 - k01(p, 1.3, 0.8);
    for (const s of [-1, 1]) {
      const tx = cx + s * ext;
      uiGlow(c, tx, wy, 16 + seal * 26, grow < 1 ? '#7fe8ff' : '#ffffff', 0.9);
    }
    if (grow >= 1 && seal > 0) uiGlow(c, cx, wy, 60 + 220 * (1 - seal), '#7fe8ff', seal * 0.45);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#ffffff';
    for (const s of [-1, 1]) {   // cursor-style arrowheads ride the tips
      const tx = cx + s * ext;
      c.beginPath(); c.moveTo(tx + s * 7, wy); c.lineTo(tx - s * 3, wy - 5); c.lineTo(tx - s * 3, wy + 5); c.closePath(); c.fill();
    }
    // brackets mark the launch point
    brackets(c, cx - 7, wy - 7, 14, 14, '#ffffff', 0.8 * (1 - grow * 0.6), 5, 0);
  }
  c.restore();
}

function renderControls(c, y) {
  const x = 70, w = VIEW_W - 140, h = 100;
  uiPanel(c, x, y, w, h, UIC.cyan);
  const cols = [['AIM', 220], ['FIRE', 352], ['ROTATE', 492], ['PAUSE', 640]];
  const r1 = y + 40, r2 = y + 64;
  uiLabel(c, 'MOUSE', x + 26, r1 + 3.5);
  uiLabel(c, 'KEYS', x + 26, r2 + 3.5);
  for (const [s, cx] of cols) uiLabel(c, s, cx, y + 20, UIC.cyan, 'center');
  uiBind(c, ['Move'], 220, r1);
  uiBind(c, ['Left-click'], 352, r1);
  uiBind(c, ['Right-click', '·', 'Wheel'], 492, r1);
  uiBind(c, ['Click away'], 640, r1, UIC.dim);
  uiBind(c, [{ k: 'Arrows' }, '/', { k: 'WASD' }], 220, r2);
  uiBind(c, [{ k: 'Space' }], 352, r2);
  uiBind(c, [{ k: 'Q' }, { k: 'E' }, { k: 'Tab' }, 'tap', { k: 'Shift' }], 492, r2);
  uiBind(c, [{ k: 'P' }, { k: 'Esc' }], 640, r2);
  hairline(c, x + 20, x + w - 20, y + 78, '#ffffff', 0.08);
  uiText(c, 'Hold Shift for a fast cursor   ·   M music   ·   N sound', VIEW_W / 2, y + 92, 11, UIC.dim, 'center', 600, 0.4, false, 'alphabetic');
}

// ── Stage intro card ────────────────────────────────────────
function demoEnemy(type, t, seed = 0) {
  const d = ENEMY[type], a = t * 0.6 + seed;
  const trail = [];
  for (let i = 7; i >= 0; i--) trail.push([-Math.cos(a) * i * 2.6, -Math.sin(a) * i * 2.6]);
  return { type, x: 0, y: 0, r: d.r, vx: Math.cos(a) * d.speed, vy: Math.sin(a) * d.speed, spawnT: 0, fuse: -1, burst: 0,
    trail, t, dead: false, isolated: false, baseSpeed: d.speed, nextJitter: 1 };
}
function demoWarden(t) {
  return { type: 'warden', x: 0, y: 0, r: ENEMY.warden.r, vx: 40, vy: 0, t, phase: 1, hp: 1, area: 1, startArea: 1, killArea: 0,
    tele: 0, teleMax: 0.9, volley: null, hurt: 0, dying: -1, spawnT: 0, dead: false, sparkT: 9, hatchT: 9 };
}
// An enemy drawn large on its own lit plate.
function specimen(c, type, x, y, R, t, k = 1) {
  const d = ENEMY[type];
  c.save(); c.translate(x, y); c.scale(k, k);
  const g = c.createRadialGradient(0, -R * 0.3, 4, 0, 0, R);
  g.addColorStop(0, hexA(d.glow, 0.32)); g.addColorStop(0.7, 'rgba(8,10,28,0.92)'); g.addColorStop(1, 'rgba(4,5,14,0.96)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
  c.save(); c.clip();
  c.strokeStyle = hexA(d.color, 0.08); c.lineWidth = 1;   // the field's grid, in miniature
  c.beginPath();
  for (let i = -R; i <= R; i += 16) { c.moveTo(i, -R); c.lineTo(i, R); c.moveTo(-R, i); c.lineTo(R, i); }
  c.stroke();
  const s = type === 'warden' ? (R * 0.6) / d.r : Math.min(4.2, (R * 0.42) / d.r);
  c.translate(0, Math.sin(t * 1.6) * 2.5); c.scale(s, s);
  if (type === 'warden') drawWarden(c, demoWarden(t), t, { cx: Math.cos(t * 0.8) * 40 / CELL - 0.5, cy: (Math.sin(t * 0.6) * 30 + 24) / CELL - 0.5 });
  else drawEnemy(c, demoEnemy(type, t), t);
  c.restore();
  c.strokeStyle = hexA(d.color, 0.55); c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke();
  c.setLineDash([3, 7]); c.lineDashOffset = -t * 12; c.strokeStyle = hexA(d.color, 0.45);
  c.beginPath(); c.arc(0, 0, R + 7, 0, 7); c.stroke(); c.setLineDash([]);
  c.restore();
}

function renderIntro(c) {
  const T = G.stateT, L = G.level, t = G.clock;
  const k = uiEase.out(k01(T, 0, 0.4));
  dimField(c, 0.55 * k);
  // The newcomer is featured; a stage with a single enemy type features that one.
  const roster = Object.entries(L.enemies);
  if (L.boss && L.intro !== 'warden') roster.unshift(['warden', 1]);
  const type = L.intro || (roster.length === 1 ? roster[0][0] : null), d = type ? ENEMY[type] : null, boss = !!L.boss;
  const accent = boss ? UIC.pink : d ? d.color : UIC.cyan;
  const w = 540, h = 344, x = (VIEW_W - w) / 2, y = FIELD_Y + (FIELD_H - h) / 2 + (1 - k) * 22;
  c.save(); c.globalAlpha = k;
  uiPanel(c, x, y, w, h, accent);
  // header
  const kick = G.isEndless() ? `ENDLESS  ·  WAVE ${G.levelIndex - LEVELS.length + 1}` : boss ? `FINAL STAGE  ·  ${G.levelIndex + 1} OF ${LEVELS.length}` : `STAGE ${G.levelIndex + 1} OF ${LEVELS.length}`;
  uiText(c, kick, x + 34, y + 36, 10, accent, 'left', 800, 3, false, 'alphabetic');
  // goal, top right
  const goal = boss ? 'CRUSH THE WARDEN' : `CAPTURE ${Math.round(TARGET * 100)}%`;
  const gw = uiMeasure(c, goal, 14, 800, 1.5, true);
  uiLabel(c, 'GOAL', x + w - 34, y + 36, UIC.dim, 'right');
  uiText(c, goal, x + w - 34, y + 70, 14, boss ? UIC.pink : UIC.mint, 'right', 800, 1.5, true, 'alphabetic');
  const k1 = uiEase.out(k01(T, 0.08, 0.45));
  let ns = 30; while (ns > 18 && uiMeasure(c, stageName(), ns, 900, 2, true) > w - 68 - gw - 24) ns -= 2;
  c.globalAlpha = k * k1;
  uiText(c, stageName(), x + 34 - (1 - k1) * 14, y + 70, ns, '#ffffff', 'left', 900, 2 + 6 * (1 - k1), true, 'alphabetic');
  c.globalAlpha = k;
  hairline(c, x + 24, x + w - 24, y + 94, '#ffffff', 0.12);

  const midY = y + 176;
  if (d) {
    const ks = uiEase.back(k01(T, 0.12, 0.5));
    specimen(c, type, x + 112, midY, 62, t, Math.max(0.01, ks));
    const tx = x + 206, k2 = uiEase.out(k01(T, 0.22, 0.45));
    c.globalAlpha = k * k2;
    const kick2 = type === 'warden' ? 'BOSS' : L.intro ? 'NEW THREAT' : `IN THIS STAGE  ·  ×${roster[0][1]}`;
    uiText(c, kick2, tx, y + 128, 10, accent, 'left', 800, 3, false, 'alphabetic');
    uiText(c, d.name, tx + (1 - k2) * 16, y + 160, 28, d.color, 'left', 900, 2, true, 'alphabetic');
    const lines = wrapLines(c, d.desc, w - 206 - 34, 14, 500);
    lines.forEach((ln, i) => uiText(c, ln, tx, y + 188 + i * 20, 14, UIC.soft, 'left', 500, 0, false, 'alphabetic'));
    c.globalAlpha = k;
  } else {
    // no newcomer: the stage's line-up, large
    const n = roster.length, gap = Math.min(150, (w - 80) / n), x0 = VIEW_W / 2 - gap * (n - 1) / 2;
    uiLabel(c, 'IN THIS STAGE', VIEW_W / 2, y + 116, UIC.dim, 'center');
    roster.forEach(([ty, cnt], i) => {
      const ks = uiEase.back(k01(T, 0.12 + i * 0.08, 0.45));
      specimen(c, ty, x0 + i * gap, midY - 6, 38, t + i, Math.max(0.01, ks));
      c.globalAlpha = k * clamp(ks, 0, 1);
      uiText(c, ENEMY[ty].name, x0 + i * gap, midY + 54, 11, ENEMY[ty].color, 'center', 800, 2, false, 'alphabetic');
      uiText(c, '×' + cnt, x0 + i * gap + 30, midY - 34, 14, UIC.ink, 'center', 800, 0, true, 'alphabetic');
      c.globalAlpha = k;
    });
  }

  // tip strip
  const tip = L.tip || (type && ENEMY_HINT[type]) || 'Every fourth wave the Warden returns.';
  const k3 = uiEase.out(k01(T, 0.3, 0.45));
  c.globalAlpha = k * k3;
  const sy = y + 254, sh = 42;
  roundRect(c, x + 24, sy, w - 48, sh, 8);
  c.fillStyle = 'rgba(255,216,74,0.07)'; c.fill();
  c.strokeStyle = 'rgba(255,216,74,0.25)'; c.lineWidth = 1; c.stroke();
  c.fillStyle = UIC.gold; c.fillRect(x + 24, sy + 8, 2, sh - 16);
  uiLabel(c, 'TIP', x + 40, sy + sh / 2 + 3.5, UIC.gold);
  const tl = wrapLines(c, tip, w - 48 - 70, 13, 600);
  tl.slice(0, 2).forEach((ln, i) => uiText(c, ln, x + 76, sy + sh / 2 + 4.5 + (i - (Math.min(2, tl.length) - 1) / 2) * 16, 13, '#ffe9a6', 'left', 600, 0, false, 'alphabetic'));

  // prompt + auto-start countdown
  c.globalAlpha = k * (0.6 + 0.4 * Math.sin(t * 4));
  uiBind(c, [{ k: 'SPACE' }, 'or click to begin'], VIEW_W / 2, y + h - 22, UIC.soft);
  c.globalAlpha = k;
  c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(x + 24, y + h - 7, w - 48, 2);
  c.fillStyle = hexA(accent, 0.75); c.fillRect(x + 24, y + h - 7, (w - 48) * clamp(T / 4.5, 0, 1), 2);
  c.restore();
}

// ── Pause ───────────────────────────────────────────────────
function renderPause(c) {
  dim(c, 0.72);
  const m = G.menu, n = m ? m.items.length : 5;
  const w = 380, top = (m ? m.y : 300) - 108, h = 108 + n * 40 + 4, x = (VIEW_W - w) / 2;
  uiPanel(c, x, top, w, h, UIC.cyan);
  uiText(c, 'PAUSED', VIEW_W / 2, top + 52, 32, '#ffffff', 'center', 900, 8, true, 'alphabetic');
  const fp = pct(G.grid.frac());
  const f = G.level && G.level.boss ? `${G.boss ? `WARDEN ${Math.max(1, pct(G.boss.hp))}%` : 'WARDEN DOWN'}  ·  FIELD ${fp}%` : `${fp}% CAPTURED`;
  const sub = `${G.stageLabel()}  ·  ${f}  ·  SCORE ${fmtNum(scoreTarget())}`;
  let ls = 2; while (ls > 0.5 && uiMeasure(c, sub, 10, 700, ls) > w - 40) ls -= 0.25;
  uiText(c, sub, VIEW_W / 2, top + 76, 10, UIC.dim, 'center', 700, ls, false, 'alphabetic');
  hairline(c, x + 24, x + w - 24, top + 90, '#ffffff', 0.12);
  renderMenu(c);
}

// ── Stage clear ─────────────────────────────────────────────
// Rows count up one after another, the total lands, then a rank stamps.
// Stages 1-8 share one tally card; beating the Warden earns its own finale.
const CLEAR_T = { row: 0.25, step: 0.2, count: 0.32, total: 1.25, rank: 1.42 };
const CLEAR_W = 440, CLEAR_H = 376;
const CLEAR_TITLE = 'STAGE CLEAR';

function stageRank(T) {
  const speed = clamp(T.timeBonus / (TUNE.timeBonusPar * 25), 0, 1);
  const field = clamp((T.frac - TARGET) / 0.12, 0, 1);
  const lives = clamp(T.lifeBonus / 150 / 3, 0, 1);
  const s = speed * 0.45 + field * 0.3 + lives * 0.25;
  return s >= 0.8 ? ['S', UIC.gold] : s >= 0.6 ? ['A', UIC.mint] : s >= 0.4 ? ['B', UIC.cyan] : ['C', UIC.soft];
}
// Largest title size (from `from` down to 20) that fits maxW.
function fitSize(s, from, maxW, ls) {
  let ts = from; while (ts > 20 && uiMeasure(UI_MEASURE, s, ts, 900, ls, true) > maxW) ts -= 2;
  return ts;
}
function clearTitleSprite() {
  const ts = fitSize(CLEAR_TITLE, 34, CLEAR_W - 216, 3);
  return [ts, uiGlowSprite('clr:' + CLEAR_TITLE + ts, CLEAR_TITLE, ts, 900, 3, [UIC.mint], [18])];
}

// Tally motes live only in the field strips beside the card (field x below
// SIDE_IN or above FIELD_W - SIDE_IN: the strips FX keeps its shimmer to),
// so nothing ever twinkles over the card's edges.
const SIDE_IN = 102;
function sideX(u) {   // u in [0,1): left strip for u < 0.5, right strip otherwise
  const v = (u < 0.5 ? u : u - 0.5) * 2, w = SIDE_IN - 18;
  return FIELD_X + (u < 0.5 ? 10 + v * w : FIELD_W - SIDE_IN + 8 + v * w);
}
// True when a mote of radius r at (x, y) stays clear of every rect [x, y, w, h].
function clearOf(x, y, r, rects) {
  for (const q of rects) if (x + r > q[0] && x - r < q[0] + q[2] && y + r > q[1] && y - r < q[1] + q[3]) return false;
  return true;
}
// Twinkles drifting up over the revealed painting (stateless, no allocation).
function sparkles(c, t, a, keep, n = 30, cols = [UIC.gold, UIC.mint, '#ffffff']) {
  c.save(); c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const h1 = hash2(i, 7), h2 = hash2(i, 13), h3 = hash2(i, 29);
    const p = (t * (0.18 + h3 * 0.2) + h1) % 1, s = Math.sin(p * Math.PI);
    const x = sideX(h2), y = FIELD_Y + FIELD_H - 20 - p * (FIELD_H - 60) - h1 * 40;
    const r = 1 + s * (2 + h3 * 3);
    if (!clearOf(x, y, r * 2 + 2, keep)) continue;
    c.globalAlpha = a * s * 0.9; c.fillStyle = cols[i % cols.length];
    c.fillRect(x - r * 2, y - 0.6, r * 4, 1.2); c.fillRect(x - 0.6, y - r * 2, 1.2, r * 4);
    c.fillRect(x - 1, y - 1, 2, 2);
  }
  c.restore();
}

// Field gauge: a ring that fills to the captured fraction, with the goal tick.
function fieldGauge(c, gx, gy, gr, gf, labelY) {
  c.save();
  c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,0.08)'; c.beginPath(); c.arc(gx, gy, gr, 0, 7); c.stroke();
  c.strokeStyle = UIC.mint; c.lineCap = 'round';
  if (gf > 0.002) { c.beginPath(); c.arc(gx, gy, gr, -Math.PI / 2, -Math.PI / 2 + gf * Math.PI * 2); c.stroke(); }
  const ma = -Math.PI / 2 + TARGET * Math.PI * 2;
  c.strokeStyle = UIC.gold; c.lineWidth = 2; c.lineCap = 'butt';
  c.beginPath(); c.moveTo(gx + Math.cos(ma) * (gr - 6), gy + Math.sin(ma) * (gr - 6)); c.lineTo(gx + Math.cos(ma) * (gr + 6), gy + Math.sin(ma) * (gr + 6)); c.stroke();
  c.restore();
  const p = pct(gf);
  uiText(c, p + '%', gx, gy + 5, p >= 100 ? 12 : 14, UIC.ink, 'center', 800, 0, true, 'alphabetic');
  uiLabel(c, 'FIELD', gx, labelY, UIC.dim, 'center', 9);
}

// Stage multiplier row: label left, a pill right.
function multRow(c, T, lx, rx, yy, a) {
  uiText(c, 'Stage multiplier', lx - (1 - a) * 12, yy, 14, UIC.soft, 'left', 600, 0, false, 'alphabetic');
  const ms = multLabel(T.mult), mw = uiMeasure(c, ms, 13, 900) + 16;
  roundRect(c, rx - mw, yy - 14, mw, 19, 9.5);
  if (T.mult === 1) { c.strokeStyle = 'rgba(200,212,255,0.4)'; c.lineWidth = 1; c.stroke(); }
  else { c.fillStyle = T.mult > 1 ? UIC.gold : UIC.red; c.fill(); }
  uiText(c, ms, rx - mw / 2, yy - 4, 13, T.mult === 1 ? UIC.ink : '#140c00', 'center', 900);
}

// The total lands: scales down into place with a gold bloom and one shine.
function totalLine(c, T, S, t0, lx, rx, yy, k, size, vx = rx) {
  const pt = k01(S, t0, 0.3);
  if (pt <= 0) return;
  const sc = 1 + 0.6 * (1 - uiEase.back(pt)), burst = 1 - k01(S, t0, 0.7);
  const tv = '+' + fmtNum(T.total), tw = uiMeasure(c, tv, size, 900, 1, true);
  c.save();
  if (burst > 0) { c.globalCompositeOperation = 'lighter'; uiGlow(c, vx - tw / 2, yy - 11, 60 + 90 * (1 - burst), UIC.gold, burst * 0.6); c.globalCompositeOperation = 'source-over'; }
  c.globalAlpha = k * Math.min(1, pt * 3);
  uiLabel(c, 'TOTAL', lx, yy - 4, UIC.gold, 'left', 12);
  c.translate(vx - tw / 2, yy - size * 0.34); c.scale(sc, sc);
  drawGlowText(c, tv, 0, size * 0.34, size, UIC.gold, 14, 1, 'center', 0.7);
  uiText(c, tv, 0, size * 0.34, size, UIC.gold, 'center', 900, 1, true, 'alphabetic');
  const sp = k01(S, t0 + 0.15, 0.45);
  if (sp > 0 && sp < 1) {
    const sx = -tw / 2 - 30 + (tw + 60) * sp;
    const sg = c.createLinearGradient(sx - 26, 0, sx + 26, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.9)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalCompositeOperation = 'lighter';
    uiText(c, tv, 0, size * 0.34, size, sg, 'center', 900, 1, true, 'alphabetic');
  }
  c.restore();
}

function renderClear(c) {
  const T = G.tally; if (!T) return;
  if (T.final) { renderFinalClear(c, T); return; }
  const S = G.stateT, t = G.clock;
  const k = uiEase.out(k01(S, 0, 0.35));
  const w = CLEAR_W, h = CLEAR_H, x = (VIEW_W - w) / 2, y = FIELD_Y + (FIELD_H - h) / 2 + (1 - k) * 20;
  const accent = UIC.mint;
  dimField(c, 0.32 * k);
  vignette(c, '#000000', 0.45 * k, 0.4, true);
  sparkles(c, t, k, [[x - 24, y - 24, w + 48, h + 48]], 22);
  c.save(); c.globalAlpha = k;
  uiPanel(c, x, y, w, h, accent);
  // header: field gauge · title · rank
  uiText(c, `${G.stageLabel()}  ·  ${stageName()}`, VIEW_W / 2, y + 32, 10, hexA(accent, 0.85), 'center', 800, 3, false, 'alphabetic');
  const [ts, spr] = clearTitleSprite();
  const ke = uiEase.out(k01(S, 0.05, 0.45));
  drawGlow(c, spr, VIEW_W / 2, y + 74 - ts * 0.36, ke * 0.8);
  const tg = c.createLinearGradient(0, y + 74 - ts * 0.75, 0, y + 74);
  tg.addColorStop(0, '#ffffff'); tg.addColorStop(1, accent);
  c.globalAlpha = k * ke;
  uiText(c, CLEAR_TITLE, VIEW_W / 2, y + 74, ts, tg, 'center', 900, 3 + 14 * (1 - ke), true, 'alphabetic');
  c.globalAlpha = k;
  fieldGauge(c, x + 54, y + 60, 24, T.frac * uiEase.out(k01(S, 0.1, 0.8)), y + 102);

  hairline(c, x + 24, x + w - 24, y + 112, '#ffffff', 0.12);
  // tally rows
  const rows = [
    ['Capture & bonuses', T.capture],
    [`Field ${pct(T.frac)}%`, T.pctBonus],
    ['Speed bonus', T.timeBonus],
    ['Lives bonus', T.lifeBonus],
  ];
  const lx = x + 36, rx = x + w - 36;
  rows.forEach(([l, v], i) => {
    const t0 = CLEAR_T.row + i * CLEAR_T.step, a = uiEase.out(k01(S, t0, 0.22));
    if (a <= 0) return;
    const yy = y + 140 + i * 29, cnt = uiEase.out(k01(S, t0, CLEAR_T.count));
    c.globalAlpha = k * a;
    uiText(c, l, lx - (1 - a) * 12, yy, 14, UIC.soft, 'left', 600, 0, false, 'alphabetic');
    uiText(c, '+' + fmtNum(v * cnt), rx, yy, 15, cnt < 1 ? '#fff3c4' : UIC.ink, 'right', 800, 0.5, true, 'alphabetic');
    c.fillStyle = 'rgba(255,255,255,0.05)'; c.fillRect(lx, yy + 9, rx - lx, 1);
  });
  const ma2 = uiEase.out(k01(S, CLEAR_T.row + rows.length * CLEAR_T.step, 0.22));
  if (ma2 > 0) { c.globalAlpha = k * ma2; multRow(c, T, lx, rx, y + 262, ma2); }
  c.globalAlpha = k;
  hairline(c, x + 24, x + w - 24, y + 280, accent, 0.35);
  totalLine(c, T, S, CLEAR_T.total, lx, rx, y + 322, k, 32);
  // rank stamp
  const rk = k01(S, CLEAR_T.rank, 0.24);
  if (rk > 0) {
    const [L, col] = stageRank(T);
    const bx = x + w - 54, by = y + 60, sc = 1 + 1.3 * (1 - uiEase.back(rk));
    const ring = k01(S, CLEAR_T.rank, 0.5);
    c.save();
    if (ring < 1) { c.strokeStyle = hexA(col, (1 - ring) * 0.8); c.lineWidth = 2; c.beginPath(); c.arc(bx, by, 31 + ring * 30, 0, 7); c.stroke(); }
    c.translate(bx, by); c.rotate(-0.14 - 0.5 * (1 - rk)); c.scale(sc, sc);
    c.globalAlpha = k * Math.min(1, rk * 2);
    c.beginPath();
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 - Math.PI / 2; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 26, Math.sin(a) * 26); }
    c.closePath(); c.fillStyle = hexA(col, 0.16); c.fill(); c.strokeStyle = col; c.lineWidth = 2; c.stroke();
    c.strokeStyle = hexA(col, 0.45); c.lineWidth = 1; c.beginPath(); c.arc(0, 0, 31, 0, 7); c.stroke();
    c.globalCompositeOperation = 'lighter'; uiGlow(c, 0, 0, 40, col, 0.35); c.globalCompositeOperation = 'source-over';
    uiText(c, L, 0, 9, 28, col, 'center', 900, 0, true, 'alphabetic');
    c.restore();
    c.globalAlpha = k * Math.min(1, rk * 2);
    uiLabel(c, 'RANK', bx, y + 102, UIC.dim, 'center', 9);
    c.globalAlpha = k;
  }
  // footer: +1 life and the prompt
  const fy = y + h - 22;
  if (S > CLEAR_T.rank && T.lifeBonus / 150 < TUNE.maxLives) {
    c.globalAlpha = k * uiEase.out(k01(S, CLEAR_T.rank, 0.3));
    heart(c, lx + 7, fy, 0.62, '#ff5f8f');
    uiText(c, '+1 LIFE', lx + 18, fy + 4, 11, '#ff9ab8', 'left', 800, 1.5, false, 'alphabetic');
  }
  if (S > 1.2) {
    c.globalAlpha = k * (0.65 + 0.35 * Math.sin(t * 4));
    clearPrompt(c, 'next stage', rx, fy);
  }
  c.restore();
}
function clearPrompt(c, lab, rx, fy) {
  const lw = uiMeasure(c, lab, 11, 600), kw = uiMeasure(c, 'SPACE', 10, 800) + 12;
  uiBind(c, [{ k: 'SPACE' }, lab], rx - (kw + 5 + lw) / 2, fy, UIC.soft);
}

// ── The final tally: the Warden is beaten ───────────────────
// A gold finale: god-rays and an aurora behind a gilded card, a laurel
// crest, "THE WARDEN / FALLS" set large, the boss bonus on its own row,
// a run summary, and a solid gold rank seal that slams down.
const FINAL_T = { crest: 0.05, title: 0.14, row: 0.36, step: 0.11, count: 0.3, total: 1.12, rank: 1.3, run: 1.42, foot: 1.55 };
const FINAL_W = 500, FINAL_H = 424;
const FINALE = { crest: null, rays: null, aurora: null };
const CONFETTI_COL = ['#ffd84a', '#fff1b0', '#8dffb4', '#7fe8ff', '#ff8fc4', '#c99bff'];

function uiCanvas(w, h, k) {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
  const g = cv.getContext('2d'); g.scale(k, k);
  return [cv, g];
}
function goldGrad(g, y0, y1, a = 1) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, `rgba(255,246,206,${a})`); gr.addColorStop(0.42, `rgba(255,214,84,${a})`);
  gr.addColorStop(0.75, `rgba(222,150,36,${a})`); gr.addColorStop(1, `rgba(150,86,14,${a})`);
  return gr;
}
// Laurel crest around a trophy medallion (132 x 100, medallion centre at 66, 52).
function buildCrest() {
  const W = 132, H = 100, [cv, g] = uiCanvas(W, H, 3), cx = W / 2, cy = 52, R = 25;
  g.lineJoin = 'round'; g.lineCap = 'round';
  // laurel: two branches sweeping up from beneath the medallion
  for (const s of [-1, 1]) {
    const rr = R + 10;
    g.strokeStyle = goldGrad(g, cy - rr, cy + rr, 0.9); g.lineWidth = 1.4;
    g.beginPath(); g.arc(cx, cy, rr, Math.PI / 2 + s * 0.35, Math.PI / 2 + s * 2.75, s < 0); g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 2 + s * (0.42 + i * 0.3), z = 1 - i * 0.055;
      const lx = cx + Math.cos(a) * rr, ly = cy + Math.sin(a) * rr, dir = a + s * Math.PI / 2;
      for (const side of [1, -1]) {
        g.save(); g.translate(lx, ly); g.rotate(dir - s * side * 0.62);
        g.beginPath(); g.ellipse(6.2 * z, 0, 6.6 * z, 2.5 * z, 0, 0, 7);
        g.fillStyle = goldGrad(g, -4, 4); g.fill();
        g.strokeStyle = 'rgba(110,60,8,0.7)'; g.lineWidth = 0.6; g.stroke();
        g.restore();
      }
    }
  }
  // ribbon tied beneath
  g.fillStyle = goldGrad(g, cy + R, cy + R + 14);
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(cx, cy + R + 2); g.lineTo(cx + s * 13, cy + R + 13); g.lineTo(cx + s * 8, cy + R + 14); g.lineTo(cx + s * 10, cy + R + 9); g.closePath(); g.fill();
  }
  // medallion: gilt ring, dark enamel, trophy
  const sh = g.createRadialGradient(cx, cy + 4, R * 0.6, cx, cy + 4, R + 8);
  sh.addColorStop(0, 'rgba(0,0,0,0.55)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sh; g.beginPath(); g.arc(cx, cy + 4, R + 8, 0, 7); g.fill();
  g.fillStyle = goldGrad(g, cy - R, cy + R); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 0.8; g.beginPath(); g.arc(cx, cy, R - 1.2, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
  const en = g.createRadialGradient(cx, cy - 8, 2, cx, cy, R - 4);
  en.addColorStop(0, '#5a3209'); en.addColorStop(1, '#170b02');
  g.fillStyle = en; g.beginPath(); g.arc(cx, cy, R - 4.5, 0, 7); g.fill();
  g.strokeStyle = 'rgba(120,64,6,0.9)'; g.lineWidth = 1; g.stroke();
  // trophy cup
  const tg = goldGrad(g, cy - 13, cy + 13);
  g.fillStyle = tg; g.strokeStyle = tg;
  g.beginPath(); g.moveTo(cx - 9, cy - 12); g.lineTo(cx + 9, cy - 12);
  g.bezierCurveTo(cx + 9, cy - 1, cx + 5, cy + 3, cx, cy + 3); g.bezierCurveTo(cx - 5, cy + 3, cx - 9, cy - 1, cx - 9, cy - 12); g.fill();
  g.lineWidth = 2;
  g.beginPath(); g.arc(cx - 9, cy - 7, 4, Math.PI * 0.5, Math.PI * 1.5); g.stroke();
  g.beginPath(); g.arc(cx + 9, cy - 7, 4, -Math.PI * 0.5, Math.PI * 0.5); g.stroke();
  g.fillRect(cx - 1.6, cy + 2.5, 3.2, 5);
  roundRect(g, cx - 6, cy + 7, 12, 3, 1); g.fill();
  roundRect(g, cx - 8, cy + 10, 16, 3, 1); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(cx - 4.6, cy - 6.5, 1.3, 3.6, 0.15, 0, 7); g.fill();
  // a star on the cup
  g.fillStyle = '#7a4306'; star(g, cx + 0.5, cy - 6, 3.4, 1.4, 5); g.fill();
  // jewel on top of the ring
  g.fillStyle = '#fff6d0'; g.beginPath(); g.moveTo(cx, cy - R - 5); g.lineTo(cx + 3.5, cy - R - 0.5); g.lineTo(cx, cy - R + 4); g.lineTo(cx - 3.5, cy - R - 0.5); g.closePath(); g.fill();
  FINALE.crest = { cv, w: W, h: H, cx, cy };
}
function star(g, x, y, R, r, n) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r : R; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath();
}
// Soft gold god-rays (drawn additively, centred, at any size).
function buildRays() {
  const S = 256, [cv, g] = uiCanvas(S, S, 1), c0 = S / 2;
  const gr = g.createRadialGradient(c0, c0, 0, c0, c0, c0);
  gr.addColorStop(0, 'rgba(255,236,170,1)'); gr.addColorStop(0.2, 'rgba(255,214,100,0.8)');
  gr.addColorStop(0.6, 'rgba(255,190,70,0.42)'); gr.addColorStop(1, 'rgba(255,170,50,0)');
  g.filter = 'blur(1.5px)';
  g.fillStyle = gr; g.beginPath();
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2, wa = i % 2 ? 0.035 : 0.07;
    g.moveTo(c0, c0); g.arc(c0, c0, c0 - 2, a - wa, a + wa); g.closePath();
  }
  g.fill();
  FINALE.rays = cv;
}
// An aurora curtain: rays rising from a bright, wavering lower edge, mint
// at the sides warming to gold in the middle, soft-edged.
function buildAurora() {
  const W = 384, H = 150, [cv, g] = uiCanvas(W, H, 1), N = 192;
  g.filter = 'blur(2px)';
  for (let i = 0; i < N; i++) {
    const u = i / N, x = u * W;
    const base = 104 + 16 * Math.sin(u * 7.3) + 7 * Math.sin(u * 17 + 1);
    const len = 64 + 26 * Math.sin(u * 5.1 + 0.4) + 12 * Math.sin(u * 31);
    const hue = 150 - 105 * Math.pow(Math.sin(u * Math.PI), 1.6);
    const lum = 0.45 + 0.55 * Math.pow(Math.sin(u * 43 + Math.sin(u * 11) * 2), 2);
    const gr = g.createLinearGradient(0, base - len, 0, base + 4);
    gr.addColorStop(0, `hsla(${hue},100%,70%,0)`); gr.addColorStop(0.75, `hsla(${hue},100%,68%,${0.42 * lum})`);
    gr.addColorStop(0.93, `hsla(${hue},100%,78%,${0.85 * lum})`); gr.addColorStop(1, `hsla(${hue},100%,70%,0)`);
    g.fillStyle = gr; g.fillRect(x, base - len, W / N + 1, len + 4);
  }
  FINALE.aurora = cv;
}

// Confetti fluttering down the painting, kept off the card.
function confetti(c, t, a, keep) {
  c.save();
  for (let i = 0; i < 40; i++) {
    const h1 = hash2(i, 3), h2 = hash2(i, 11), h3 = hash2(i, 17), h4 = hash2(i, 23);
    const p = (t * (0.07 + h3 * 0.07) + h1) % 1;
    const x = sideX(h2) + Math.sin(t * (1.1 + h4) + i) * (4 + h4 * 6);
    const y = FIELD_Y + 4 + p * (FIELD_H - 8);
    if (!clearOf(x, y, 5, keep)) continue;
    c.globalAlpha = a * Math.min(1, p * 10, (1 - p) * 10) * 0.9;
    c.fillStyle = CONFETTI_COL[i % CONFETTI_COL.length];
    c.save(); c.translate(x, y); c.rotate(t * (1.2 + h3 * 2) + i);
    c.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(t * (2.5 + h4 * 3) + i * 1.7)));
    c.fillRect(-4, -2, 8, 4);
    c.restore();
  }
  c.restore();
}

function uiPanelFinal(c, x, y, w, h) {
  c.save();
  roundRect(c, x - 4, y + 6, w + 8, h + 12, 18); c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill();
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(44,28,12,0.97)'); g.addColorStop(0.45, 'rgba(24,14,8,0.97)'); g.addColorStop(1, 'rgba(13,8,6,0.98)');
  roundRect(c, x, y, w, h, 14); c.fillStyle = g; c.fill();
  const rg = c.createRadialGradient(x + w / 2, y, 0, x + w / 2, y, 300);
  rg.addColorStop(0, 'rgba(255,200,90,0.15)'); rg.addColorStop(1, 'rgba(255,200,90,0)');
  c.fillStyle = rg; c.fill();
  c.strokeStyle = 'rgba(255,216,74,0.45)'; c.lineWidth = 1; c.stroke();
  roundRect(c, x + 6, y + 6, w - 12, h - 12, 10); c.strokeStyle = 'rgba(255,216,74,0.14)'; c.stroke();
  hairline(c, x + 12, x + w - 12, y, UIC.gold, 1, 2);
  hairline(c, x + 40, x + w - 40, y + h - 1, UIC.gold, 0.55, 1);
  // gold studs at the side midpoints
  c.fillStyle = UIC.gold;
  for (const sx of [x, x + w]) { c.beginPath(); c.moveTo(sx, y + h / 2 - 5); c.lineTo(sx + 3.5, y + h / 2); c.lineTo(sx, y + h / 2 + 5); c.lineTo(sx - 3.5, y + h / 2); c.closePath(); c.fill(); }
  c.restore();
  brackets(c, x, y, w, h, UIC.gold, 0.9, 16, 6);
}

// The rank seal: solid gold for S, slammed in with shockwaves, rays behind.
function finalSeal(c, rank, col, bx, by, S, t, k) {
  const rk = k01(S, FINAL_T.rank, 0.26);
  if (rk <= 0) return;
  const solid = rank === 'S';
  c.save();
  const ra = k01(S, FINAL_T.rank + 0.08, 0.5);
  if (ra > 0) {
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = k * ra * 0.7;
    c.translate(bx, by); c.rotate(t * 0.3); c.drawImage(FINALE.rays, -62, -62, 124, 124);
  }
  c.restore();
  c.save();
  for (const [d, r1] of [[0, 78], [0.12, 58]]) {
    const q = k01(S, FINAL_T.rank + d, 0.6);
    if (q > 0 && q < 1) {
      c.globalAlpha = k * (1 - q) * 0.85; c.strokeStyle = shade(col, 0.4); c.lineWidth = 0.8 + 3 * (1 - q);
      c.beginPath(); c.arc(bx, by, 30 + (r1 - 30) * uiEase.out(q), 0, 7); c.stroke();
    }
  }
  c.translate(bx, by); c.rotate(-0.12 - 0.6 * (1 - rk));
  const sc = 1 + 1.6 * (1 - uiEase.back(rk)); c.scale(sc, sc);
  c.globalAlpha = k * Math.min(1, rk * 2);
  c.globalCompositeOperation = 'lighter'; uiGlow(c, 0, 0, 50, col, 0.4); c.globalCompositeOperation = 'source-over';
  const hex = r => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 - Math.PI / 2; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); };
  c.save(); c.rotate(t * 0.4); c.setLineDash([2, 4]); c.strokeStyle = hexA(col, 0.6); c.lineWidth = 1.2;
  c.beginPath(); c.arc(0, 0, 35, 0, 7); c.stroke(); c.restore();
  hex(29);
  if (solid) { c.fillStyle = goldGrad(c, -29, 29); c.fill(); c.strokeStyle = '#fff3c4'; c.lineWidth = 1.5; c.stroke(); }
  else { c.fillStyle = hexA(col, 0.18); c.fill(); c.strokeStyle = col; c.lineWidth = 2; c.stroke(); }
  hex(23.5); c.strokeStyle = solid ? 'rgba(110,60,6,0.55)' : hexA(col, 0.45); c.lineWidth = 1; c.stroke();
  uiText(c, rank, 0, 12, 34, solid ? '#3a1d00' : col, 'center', 900, 0, true, 'alphabetic');
  if (solid) uiText(c, rank, 0, 11, 34, 'rgba(255,250,225,0.35)', 'center', 900, 0, true, 'alphabetic');
  c.restore();
}

function renderFinalClear(c, T) {
  const S = G.stateT, t = G.clock, FT = FINAL_T;
  const k = uiEase.out(k01(S, 0, 0.4));
  const w = FINAL_W, h = FINAL_H, x = (VIEW_W - w) / 2, cx = VIEW_W / 2;
  const y = FIELD_Y + (FIELD_H - h) / 2 + 20 + (1 - k) * 24;
  const CR = FINALE.crest;
  // keep-out zones for every mote: the card and the crest, with a margin
  const keep = [[x - 22, y - 22, w + 44, h + 44], [cx - CR.w / 2 - 12, y - CR.cy - 16, CR.w + 24, CR.cy + 16]];

  // ── behind the card: the painting, warmed and lit from behind ──
  dimField(c, 0.3 * k);
  vignette(c, '#000000', 0.5 * k, 0.38, true);
  c.save();
  c.beginPath(); c.rect(FIELD_X, FIELD_Y, FIELD_W, FIELD_H); c.clip();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = 0.5 * k;
  c.save(); c.translate(cx, y + h * 0.4); c.rotate(t * 0.05); c.drawImage(FINALE.rays, -600, -600, 1200, 1200); c.restore();
  c.globalAlpha = 0.6 * k;
  const sway = Math.sin(t * 0.4) * 30;
  c.drawImage(FINALE.aurora, FIELD_X - 40 + sway, FIELD_Y - 10, FIELD_W + 80, 230);
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  confetti(c, t, k, keep);
  sparkles(c, t, k, keep, 22, [UIC.gold, '#fff1b0', UIC.mint]);
  c.restore();

  c.save(); c.globalAlpha = k;
  uiPanelFinal(c, x, y, w, h);
  // crest: pops up out of the card's top edge
  const kc = k01(S, FT.crest, 0.45);
  if (kc > 0) {
    const sc = uiEase.back(kc), my = y - 2;
    c.save();
    const fl = 1 - k01(S, FT.crest + 0.15, 0.6);
    c.globalCompositeOperation = 'lighter';
    uiGlow(c, cx, my, 46 + 30 * (1 - fl), UIC.gold, 0.35 + 0.4 * fl);
    if (fl > 0 && fl < 1) { c.strokeStyle = `rgba(255,236,170,${fl * 0.8})`; c.lineWidth = 2; c.beginPath(); c.arc(cx, my, 30 + 50 * (1 - fl), 0, 7); c.stroke(); }
    c.globalCompositeOperation = 'source-over';
    c.translate(cx, my); c.scale(sc, sc);
    c.drawImage(CR.cv, -CR.cx, -CR.cy, CR.w, CR.h);
    c.restore();
  }
  // header: kicker, then THE WARDEN / FALLS
  const kk = uiEase.out(k01(S, FT.title, 0.35));
  c.globalAlpha = k * kk;
  uiText(c, `FINAL STAGE  ·  ${stageName()}`, cx, y + 50, 10, hexA(UIC.gold, 0.85), 'center', 800, 3, false, 'alphabetic');
  uiText(c, 'THE WARDEN', cx, y + 78, 17, '#ffeebc', 'center', 800, 9 + 8 * (1 - kk), true, 'alphabetic');
  const kf = uiEase.out(k01(S, FT.title + 0.08, 0.45));
  c.globalAlpha = k * kf;
  const fy = y + 124, fs = 52;
  drawGlow(c, UI_CACHE.get('fin:FALLS'), cx, fy - fs * 0.36, kf * (0.85 + 0.1 * Math.sin(t * 2.2)));
  for (let i = 3; i >= 1; i--) uiText(c, 'FALLS', cx, fy + i * 1.4, fs, `rgba(70,34,0,${0.55 - i * 0.12})`, 'center', 900, 12 + 18 * (1 - kf), true, 'alphabetic');
  uiText(c, 'FALLS', cx, fy, fs, goldGrad(c, fy - fs * 0.74, fy), 'center', 900, 12 + 18 * (1 - kf), true, 'alphabetic');
  const sp = ((S - FT.title - 0.35) % 3.2) / 0.9;
  if (S > FT.title + 0.35 && sp < 1) {
    const fw = uiMeasure(c, 'FALLS', fs, 900, 12, true), sx = cx - fw / 2 - 50 + (fw + 100) * uiEase.inOut(sp);
    const sg = c.createLinearGradient(sx - 36, 0, sx + 36, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.85)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalCompositeOperation = 'lighter';
    uiText(c, 'FALLS', cx, fy, fs, sg, 'center', 900, 12, true, 'alphabetic');
    c.globalCompositeOperation = 'source-over';
  }
  c.globalAlpha = k;
  // field gauge (left) and rank seal (right) flank the title
  fieldGauge(c, x + 70, y + 92, 25, T.frac * uiEase.out(k01(S, 0.15, 0.75)), y + 138);
  const [rank, rcol] = stageRank(T);
  finalSeal(c, rank, rcol, x + w - 70, y + 92, S, t, k);
  if (S > FT.rank) { c.globalAlpha = k * uiEase.out(k01(S, FT.rank, 0.3)); uiLabel(c, 'RANK', x + w - 70, y + 138, UIC.dim, 'center', 9); c.globalAlpha = k; }

  hairline(c, x + 24, x + w - 24, y + 152, UIC.gold, 0.28);
  // rows: the kill bonus the rules reported is split out of the capture score
  const bb = UIS.bossBonus > 0 && T.capture >= UIS.bossBonus ? UIS.bossBonus : 0;
  const rows = [['Capture & bonuses', T.capture - bb]];
  if (bb) rows.push(['Boss bonus', bb, true]);
  rows.push([`Field ${pct(T.frac)}%`, T.pctBonus], ['Speed bonus', T.timeBonus], ['Lives bonus', T.lifeBonus]);
  const lx = x + 38, rx = x + w - 38, ROW0 = 176, ROWH = 23;
  rows.forEach(([l, v, boss], i) => {
    const t0 = FT.row + i * FT.step, a = uiEase.out(k01(S, t0, 0.22));
    if (a <= 0) return;
    const yy = y + ROW0 + i * ROWH, cnt = uiEase.out(k01(S, t0, FT.count));
    c.globalAlpha = k * a;
    if (boss) {
      roundRect(c, lx - 12, yy - 17, rx - lx + 24, 24, 6);
      c.fillStyle = 'rgba(255,216,74,0.09)'; c.fill(); c.strokeStyle = 'rgba(255,216,74,0.28)'; c.lineWidth = 1; c.stroke();
      const lw = uiMeasure(c, l, 14, 700);
      uiText(c, l, lx - (1 - a) * 12, yy, 14, '#ffe08a', 'left', 700, 0, false, 'alphabetic');
      const tag = 'WARDEN KILL', tw = uiMeasure(c, tag, 8, 800, 1.6) + 12, tx = lx + lw + 10;
      roundRect(c, tx, yy - 11, tw, 13, 6.5); c.strokeStyle = hexA(UIC.pink, 0.7); c.stroke();
      uiText(c, tag, tx + tw / 2, yy - 4.2, 8, '#ff9ccf', 'center', 800, 1.6);
      uiText(c, '+' + fmtNum(v * cnt), rx, yy, 15, UIC.gold, 'right', 900, 0.5, true, 'alphabetic');
    } else {
      uiText(c, l, lx - (1 - a) * 12, yy, 14, UIC.soft, 'left', 600, 0, false, 'alphabetic');
      uiText(c, '+' + fmtNum(v * cnt), rx, yy, 15, cnt < 1 ? '#fff3c4' : UIC.ink, 'right', 800, 0.5, true, 'alphabetic');
      if (!(rows[i + 1] && rows[i + 1][2])) { c.fillStyle = 'rgba(255,255,255,0.05)'; c.fillRect(lx, yy + 8, rx - lx, 1); }
    }
  });
  const ma = uiEase.out(k01(S, FT.row + rows.length * FT.step, 0.22));
  if (ma > 0) { c.globalAlpha = k * ma; multRow(c, T, lx, rx, y + ROW0 + rows.length * ROWH + 2, ma); }
  c.globalAlpha = k;
  const hy = y + ROW0 + rows.length * ROWH + 16;
  hairline(c, x + 24, x + w - 24, hy, UIC.gold, 0.5);
  hairline(c, x + 60, x + w - 60, hy + 3, UIC.gold, 0.22);
  totalLine(c, T, S, FT.total, lx, rx, hy + 39, k, 34);

  // run summary: the whole campaign in one line
  const kr = uiEase.out(k01(S, FT.run, 0.35));
  if (kr > 0) {
    const sy = hy + 53, sh = 28;
    c.globalAlpha = k * kr;
    roundRect(c, x + 24, sy, w - 48, sh, 8);
    c.fillStyle = 'rgba(255,216,74,0.06)'; c.fill(); c.strokeStyle = 'rgba(255,216,74,0.22)'; c.lineWidth = 1; c.stroke();
    const score = Math.round(G.score - T.total + T.total * uiEase.out(k01(S, FT.total, 0.55)));
    const parts = [['RUN COMPLETE', null], ['STAGES', `${LEVELS.length}/${LEVELS.length}`], ['FINAL SCORE', fmtNum(score)]];
    const sizes = parts.map(([lab, v]) => uiMeasure(c, lab, 9, 800, 2) + (v ? 6 + uiMeasure(c, v, 14, 900, 0.5, true) : 0));
    const gap = 30, total = sizes.reduce((s1, s2) => s1 + s2, 0) + gap * (parts.length - 1);
    let px = cx - total / 2;
    const by = sy + sh / 2 + 4.5;
    parts.forEach(([lab, v], i) => {
      if (i) { c.fillStyle = hexA(UIC.gold, 0.5); c.beginPath(); c.arc(px - gap / 2, by - 3.5, 1.6, 0, 7); c.fill(); }
      uiText(c, lab, px, by - 0.5, 9, v ? UIC.dim : UIC.gold, 'left', 800, 2, false, 'alphabetic');
      if (v) uiText(c, v, px + uiMeasure(c, lab, 9, 800, 2) + 6, by + 1, 14, '#ffffff', 'left', 900, 0.5, true, 'alphabetic');
      px += sizes[i] + gap;
    });
  }
  // footer
  const fyy = y + h - 18;
  if (S > FT.foot) {
    c.globalAlpha = k * uiEase.out(k01(S, FT.foot, 0.3));
    uiText(c, 'ENDLESS MODE UNLOCKED', lx, fyy + 4, 9, UIC.mint, 'left', 800, 2.2, false, 'alphabetic');
    c.globalAlpha = k * (0.65 + 0.35 * Math.sin(t * 4)) * uiEase.out(k01(S, FT.foot, 0.3));
    clearPrompt(c, 'continue', rx, fyy);
  }
  c.restore();
}

// ── Game over / victory ─────────────────────────────────────
function bandPlate(c, cy, h, accent, k) {
  const bh = h * k;
  const hg = c.createLinearGradient(0, 0, VIEW_W, 0);
  hg.addColorStop(0, 'rgba(3,4,12,0)'); hg.addColorStop(0.15, 'rgba(3,4,12,0.88)'); hg.addColorStop(0.85, 'rgba(3,4,12,0.88)'); hg.addColorStop(1, 'rgba(3,4,12,0)');
  c.fillStyle = hg; c.fillRect(0, cy - bh / 2, VIEW_W, bh);
  hairline(c, 60, VIEW_W - 60, cy - bh / 2, accent, 0.9, 2);
  hairline(c, 60, VIEW_W - 60, cy + bh / 2 - 2, accent, 0.9, 2);
}

function renderOver(c) {
  const S = G.stateT, t = G.clock, k = uiEase.out(k01(S, 0, 0.45));
  dim(c, 0.62 * k);
  vignette(c, '#ff1030', 0.35 * k, 0.25);
  bandPlate(c, 252, 170, UIC.red, uiEase.back(k));
  c.save(); c.globalAlpha = k;
  const ty = 236, ls = 10 + 20 * (1 - k);
  const spr = uiGlowSprite('over', 'BREACHED', 68, 900, 10, ['#ff2040'], [24]);
  drawGlow(c, spr, VIEW_W / 2, ty - 25, 0.8);
  // chromatic split that settles
  const j = 3 + 6 * (1 - k);
  c.globalCompositeOperation = 'lighter';
  uiText(c, 'BREACHED', VIEW_W / 2 - j, ty, 68, 'rgba(255,40,80,0.6)', 'center', 900, ls, true, 'alphabetic');
  uiText(c, 'BREACHED', VIEW_W / 2 + j, ty, 68, 'rgba(60,200,255,0.35)', 'center', 900, ls, true, 'alphabetic');
  c.globalCompositeOperation = 'source-over';
  const tg = c.createLinearGradient(0, ty - 50, 0, ty);
  tg.addColorStop(0, '#ffffff'); tg.addColorStop(1, '#ff8a96');
  uiText(c, 'BREACHED', VIEW_W / 2, ty, 68, tg, 'center', 900, ls, true, 'alphabetic');
  uiText(c, `THE SWARM BROKE THROUGH ON ${G.stageLabel()}`, VIEW_W / 2, ty + 30, 10, hexA(UIC.red, 0.9), 'center', 800, 4, false, 'alphabetic');
  // score block
  const k2 = uiEase.out(k01(S, 0.25, 0.4));
  c.globalAlpha = k * k2;
  uiLabel(c, 'SCORE', VIEW_W / 2 - 90, ty + 62, UIC.dim, 'center');
  uiText(c, fmtNum(G.score), VIEW_W / 2 - 90, ty + 90, 24, '#ffffff', 'center', 900, 1, true, 'alphabetic');
  const best = Math.max(Save.data.best, G.score), nb = G.score > 0 && G.score >= best;
  uiLabel(c, nb ? 'NEW BEST' : 'BEST', VIEW_W / 2 + 90, ty + 62, nb ? UIC.gold : UIC.dim, 'center');
  uiText(c, fmtNum(best), VIEW_W / 2 + 90, ty + 90, 24, UIC.gold, 'center', 900, 1, true, 'alphabetic');
  c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(VIEW_W / 2, ty + 52, 1, 42);
  c.globalAlpha = k * uiEase.out(k01(S, 0.4, 0.4));
  renderMenu(c);
  c.restore();
}

function renderVictory(c) {
  const S = G.stateT, t = G.clock, k = uiEase.out(k01(S, 0, 0.6));
  dim(c, 0.45 * k);
  vignette(c, '#ffb020', 0.22 * k, 0.3);
  bandPlate(c, 262, 212, UIC.gold, uiEase.back(k));
  c.save(); c.globalAlpha = k;
  const ty = 226, ls = 14 + 24 * (1 - k);
  const spr = uiGlowSprite('victory', 'VICTORY', 76, 900, 14, ['#ffb020', '#ffffff'], [30, 8]);
  drawGlow(c, spr, VIEW_W / 2, ty - 28, 0.75 + 0.2 * Math.sin(t * 2));
  const tg = c.createLinearGradient(0, ty - 56, 0, ty);
  tg.addColorStop(0, '#ffffff'); tg.addColorStop(0.5, '#fff1b0'); tg.addColorStop(1, '#ffb020');
  uiText(c, 'VICTORY', VIEW_W / 2, ty, 76, tg, 'center', 900, ls, true, 'alphabetic');
  sheen(c, 60, ty - 70, VIEW_W - 120, 90, ((S + 0.4) % 3.5) / 1.4, 0.3, '#fff6cc');
  uiText(c, 'THE REALM IS SEALED   ·   THE WARDEN IS NO MORE', VIEW_W / 2, ty + 30, 10, hexA(UIC.gold, 0.9), 'center', 800, 4, false, 'alphabetic');
  const k2 = uiEase.out(k01(S, 0.4, 0.5));
  c.globalAlpha = k * k2;
  uiLabel(c, 'FINAL SCORE', VIEW_W / 2, ty + 62, UIC.dim, 'center');
  uiText(c, fmtNum(G.score), VIEW_W / 2, ty + 94, 30, '#ffffff', 'center', 900, 1, true, 'alphabetic');
  const cs = 'ENDLESS MODE UNLOCKED', cw = uiMeasure(c, cs, 10, 800, 2.5) + 24;
  roundRect(c, VIEW_W / 2 - cw / 2, ty + 112, cw, 20, 10);
  c.fillStyle = 'rgba(141,255,180,0.12)'; c.fill(); c.strokeStyle = 'rgba(141,255,180,0.55)'; c.lineWidth = 1; c.stroke();
  uiText(c, cs, VIEW_W / 2, ty + 126, 10, UIC.mint, 'center', 800, 2.5, false, 'alphabetic');
  c.globalAlpha = k * uiEase.out(k01(S, 0.7, 0.4));
  renderMenu(c);
  c.restore();
}

// ── Init: pre-build every cached sprite before the first frame ──
// Glow text, the finale art and the title backdrop are all painted here,
// so no screen pays a first-use cost when it appears.
const TITLE_BG = { cv: null, k: 0, pan: 14 };
function buildTitleBackdrop() {
  const im = REVEAL_IMAGES[0];
  if (!revealReady(0)) return;
  const k = Math.max(1, viewScale), pan = TITLE_BG.pan, W = VIEW_W + pan * 2, H = VIEW_H;
  const [cv, g] = uiCanvas(W, H, k);
  const s = Math.max(VIEW_W / im.naturalWidth, VIEW_H / im.naturalHeight) * 1.04;
  const w = im.naturalWidth * s, h = im.naturalHeight * s;
  g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
  const vg = g.createLinearGradient(0, 0, 0, H);
  vg.addColorStop(0, 'rgba(4,5,16,0.82)'); vg.addColorStop(0.38, 'rgba(4,5,16,0.42)');
  vg.addColorStop(0.7, 'rgba(4,5,16,0.5)'); vg.addColorStop(1, 'rgba(4,5,16,0.9)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  const rg = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, VIEW_W * 0.72);
  rg.addColorStop(0, 'rgba(2,3,10,0)'); rg.addColorStop(1, 'rgba(2,3,10,0.7)');
  g.fillStyle = rg; g.fillRect(0, 0, W, H);
  TITLE_BG.cv = cv; TITLE_BG.k = k;
  uiFlush(cv);
}

// Rasterize a sprite now: canvases record draw calls lazily, and the first
// frame to use one would otherwise pay for painting it.
function uiFlush(cv) { cv.getContext('2d').getImageData(0, 0, 1, 1); }
// Every font the UI sets, so glyphs are rasterized at load at the device scale.
const UI_WARM = [
  // [sizes, weight, display face, glyphs]
  [[14], 500, false, 'lc'], [[11, 13, 14], 600, false, 'all'], [[9, 10, 11, 12, 14], 700, false, 'all'],
  [[8, 9, 9.5, 10, 11, 15], 800, false, 'all'], [[9, 12, 13], 900, false, 'up'],
  [[12, 14, 15, 17, 21], 800, true, 'up'], [[14, 15, 18, 24, 28, 32, 34, 38, 40, 52], 900, true, 'up'],
  [[68, 76, 96], 900, true, 'logo'],
];
function uiWarmGlyphs() {
  const k = Math.max(1, viewScale), cv = document.createElement('canvas');
  cv.width = Math.ceil(900 * k); cv.height = Math.ceil(140 * k);
  const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  const up = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+-%×/,.·:!&—', lc = 'abcdefghijklmnopqrstuvwxyz';
  const sets = { up, lc, all: up + lc, logo: 'BARCKHEDVITOY' };
  for (const [sizes, weight, disp, set] of UI_WARM) for (const size of sizes) {
    uiSetFont(g, size, weight, disp);
    let line = '', y = size + 2;
    for (const ch of sets[set]) {
      if (g.measureText(line + ch).width > 880) { g.fillText(line, 4, y); line = ''; y += size * 1.1; if (y > 136) { g.getImageData(0, 0, 1, 1); y = size + 2; } }
      line += ch;
    }
    if (line) g.fillText(line, 4, y);
    g.getImageData(0, 0, 1, 1);
  }
}

function uiInit() {
  if (UI_READY) return;
  uiGlowSprite('logo', 'BARRACK', 96, 900, 12, ['#2bd4ff', '#ff4fd0'], [34, 12]);
  for (const b of Object.values(BANNERS)) bannerSprite(b);
  clearTitleSprite();
  uiGlowSprite('fin:FALLS', 'FALLS', 52, 900, 12, [UIC.gold, '#fff1b0'], [22, 6]);
  uiGlowSprite('over', 'BREACHED', 68, 900, 10, ['#ff2040'], [24]);
  uiGlowSprite('victory', 'VICTORY', 76, 900, 14, ['#ffb020', '#ffffff'], [30, 8]);
  buildGlowAtlas(32, UIC.gold, 14);
  buildGlowAtlas(34, UIC.gold, 14);
  buildCrest(); buildRays(); buildAurora();
  for (const v of UI_CACHE.values()) uiFlush(v.cv);
  uiFlush(FINALE.crest.cv); uiFlush(FINALE.rays); uiFlush(FINALE.aurora);
  uiWarmGlyphs();
  onRevealReady(0, buildTitleBackdrop);
  UI_READY = true;
}
// game.js raises the first stateChange (to the title) once the canvas is sized.
Bus.on('stateChange', uiInit);
