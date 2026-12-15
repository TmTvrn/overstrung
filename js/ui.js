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
function vignette(c, color, a, inner = 0.35) {
  const g = c.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * inner, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.72);
  g.addColorStop(0, hexA(color, 0)); g.addColorStop(1, hexA(color, a));
  c.fillStyle = g; c.fillRect(0, 0, VIEW_W, VIEW_H);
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

// Offscreen glow sprites, rendered once per key (shadowBlur is costly per frame).
const UI_CACHE = new Map();
function uiGlowSprite(key, s, size, weight, ls, colors, blurs, display = true) {
  let spr = UI_CACHE.get(key);
  if (spr) return spr;
  if (UI_CACHE.size > 32) UI_CACHE.clear();
  const m = document.createElement('canvas').getContext('2d');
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
  spr = { cv, w, h };
  UI_CACHE.set(key, spr);
  return spr;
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
  score: { from: 0, to: 0, t0: -99, gain: 0, gainT: -99 },
  goalT: -99, chainT: -99, lostT: -99, lostIdx: 0, lifeT: -99,
  trail: { from: 1, t0: -99 },
  rotA: 0, lastClock: 0,
};
function scoreTarget() { return G.score + Math.round(G.levelScore); }
function scoreNow() {
  const S = UIS.score, k = k01(G.clock, S.t0, 0.3);
  return k >= 1 ? S.to : S.from + (S.to - S.from) * uiEase.expo(k);
}
function scoreSync(snap) {
  const S = UIS.score, target = scoreTarget();
  if (snap) { S.from = S.to = target; S.t0 = -99; S.gain = 0; S.gainT = -99; return; }
  if (target === S.to) return;
  const delta = target - S.to;
  S.from = scoreNow(); S.to = target; S.t0 = G.clock;
  if (delta > 0) { S.gain = (G.clock - S.gainT < 1.2 ? S.gain : 0) + delta; S.gainT = G.clock; }
}
function bossTrail(hp) {
  const T = UIS.trail;
  return Math.max(hp, T.from - Math.max(0, G.clock - T.t0 - 0.35) * 1.4);
}

Bus.on('levelStart', () => {
  scoreSync(true);
  UIS.goalT = UIS.chainT = UIS.lostT = UIS.lifeT = -99;
  UIS.trail.from = 1; UIS.trail.t0 = -99;
  Banner.cur = null;
});
for (const ev of ['capture', 'massive', 'lockdown', 'detonate', 'pickup', 'levelClear', 'bossDefeated', 'kill', 'stateChange']) Bus.on(ev, () => scoreSync());
Bus.on('capture', ({ chain }) => {
  if (chain > 1) UIS.chainT = G.clock;
  if (G.level && !G.level.boss && UIS.goalT < 0 && G.grid.frac() >= TARGET) UIS.goalT = G.clock;
});
Bus.on('levelClear', () => { if (G.level && !G.level.boss && UIS.goalT < 0) UIS.goalT = G.clock; });
Bus.on('armBreak', ({ shielded, lives }) => { if (!shielded) { UIS.lostT = G.clock; UIS.lostIdx = Math.max(0, lives); } });
Bus.on('pickup', ({ kind, value }) => { if (kind === 'gift' && value === 'life') UIS.lifeT = G.clock; });
// bossHurt fires before the area shrinks, so b.hp is still the old value.
Bus.on('bossHurt', ({ boss }) => { UIS.trail.from = Math.max(bossTrail(boss.hp), boss.hp); UIS.trail.t0 = G.clock; });

// ── Banners: big screen-space announcements (C4) ────────────
// One at a time; a newer one replaces the current. Each sits in the
// third of the field away from the action and never covers the HUD.
const Banner = {
  cur: null,
  show(o) {
    this.cur = Object.assign({ t0: G.clock, life: 2.4, accent: UIC.pink, sub: '', value: '', y: bannerY(null), size: 44 }, o);
  },
  exit(within) { const b = this.cur; if (b) b.life = Math.min(b.life, G.clock - b.t0 + within); },
};
function bannerY(fy) {
  if (fy == null) return FIELD_Y + FIELD_H / 2;
  const up = FIELD_Y + FIELD_H * 0.17, dn = FIELD_Y + FIELD_H * 0.86, y = FIELD_Y + fy;
  return Math.abs(y - up) >= Math.abs(y - dn) ? up : dn;
}

Bus.on('bossPhase', ({ boss, phase }) => {
  const rage = phase >= 3;
  Banner.show({
    title: rage ? 'THE WARDEN RAGES' : 'THE WARDEN STIRS',
    sub: rage ? 'FINAL PHASE  ·  CRUSH IT' : `PHASE ${ROMAN[phase] || phase}  ·  FASTER  ·  MORE SPARKS`,
    accent: rage ? '#ff3b52' : UIC.orange, life: rage ? 2.9 : 2.4, y: bannerY(boss ? boss.y : null),
  });
});
Bus.on('bossCrushed', ({ boss }) => {
  Banner.show({ title: 'CRUSHED', sub: 'NOWHERE LEFT TO RUN', accent: UIC.pink, life: 2.3, y: bannerY(boss ? boss.y : null), size: 52 });
});
Bus.on('bossDefeated', ({ y, bonus }) => {
  Banner.show({ title: 'WARDEN DESTROYED', sub: 'BOSS BONUS', value: '+' + fmtNum(bonus != null ? bonus : 10000), accent: UIC.gold, life: 3.2, y: bannerY(y) });
});
Bus.on('gameOver', () => {
  // The rules already float "BREACHED" where the wall broke; the banner names the stakes.
  Banner.show({ title: 'OUT OF LIVES', sub: 'THE SWARM BROKE THROUGH', accent: UIC.red, life: 1.7, size: 50 });
});
Bus.on('stateChange', ({ to }) => {
  if (to === 'title') Banner.cur = null;
  else if (to !== 'play' && to !== 'dying' && to !== 'paused') Banner.exit(0.3);
});

function renderBanner(c) {
  const B = Banner.cur;
  if (!B || G.state === 'paused' || G.state === 'intro' || G.state === 'title') return;
  const a = G.clock - B.t0;
  if (a > B.life || a < 0) { if (a > B.life) Banner.cur = null; return; }
  const kin = k01(a, 0, 0.32), ein = uiEase.out(kin), kout = clamp((B.life - a) / 0.32, 0, 1);
  const x0 = FIELD_X, x1 = FIELD_X + FIELD_W, cx = VIEW_W / 2, cy = B.y;
  const H = B.value ? 116 : 92;
  const open = (kin < 1 ? uiEase.back(kin) : 1) * uiEase.out(kout);
  const bh = H * open;
  c.save();
  // band
  const hg = c.createLinearGradient(x0, 0, x1, 0);
  hg.addColorStop(0, 'rgba(3,4,12,0)'); hg.addColorStop(0.18, 'rgba(3,4,12,0.9)');
  hg.addColorStop(0.82, 'rgba(3,4,12,0.9)'); hg.addColorStop(1, 'rgba(3,4,12,0)');
  c.fillStyle = hg; c.fillRect(x0, cy - bh / 2, x1 - x0, bh);
  // accent light bleeding in from both edges, fading toward the ends
  c.globalCompositeOperation = 'lighter';
  const wash = (yy, hh) => {
    const g = c.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, hexA(B.accent, 0)); g.addColorStop(0.5, hexA(B.accent, 0.16)); g.addColorStop(1, hexA(B.accent, 0));
    c.fillStyle = g; c.fillRect(x0, yy, x1 - x0, hh);
  };
  const wh = Math.min(16, bh / 3);
  wash(cy - bh / 2, wh); wash(cy + bh / 2 - wh, wh);
  c.globalCompositeOperation = 'source-over';
  const lw = (x1 - x0) * 0.5 * ein;
  hairline(c, cx - lw, cx + lw, cy - bh / 2, B.accent, 1, 2);
  hairline(c, cx - lw, cx + lw, cy + bh / 2 - 2, B.accent, 1, 2);
  sheen(c, x0 + (x1 - x0) * 0.16, cy - bh / 2 + 2, (x1 - x0) * 0.68, bh - 4, k01(a, 0.16, 0.75), 0.14, '#ffffff', 70);

  // title: tracks in from wide, glows in the accent, shines once
  const vis = Math.min(ein, kout);
  c.globalAlpha = vis;
  const size = B.size, ls = 6 + 22 * (1 - ein);
  const ty = B.value ? cy - 4 : cy + 6 - (1 - kout) * 8;
  const tw = uiMeasure(c, B.title, size, 900, ls, true);
  const spr = uiGlowSprite('bn:' + B.title + B.accent + size, B.title, size, 900, 6, [B.accent, B.accent], [26, 8]);
  drawGlow(c, spr, cx, ty - size * 0.36, vis * ein * ein * (0.85 + 0.15 * Math.sin(a * 9)));
  const tg = c.createLinearGradient(0, ty - size * 0.75, 0, ty);
  tg.addColorStop(0, '#ffffff'); tg.addColorStop(1, shade(B.accent, 0.55));
  uiText(c, B.title, cx, ty, size, tg, 'center', 900, ls, true, 'alphabetic');
  const sp = k01(a, 0.2, 0.55);
  if (sp > 0 && sp < 1) {
    const sx = cx - tw / 2 - 60 + (tw + 120) * uiEase.inOut(sp);
    const sg = c.createLinearGradient(sx - 40, 0, sx + 40, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.95)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalCompositeOperation = 'lighter';
    uiText(c, B.title, cx, ty, size, sg, 'center', 900, ls, true, 'alphabetic');
    c.globalCompositeOperation = 'source-over';
  }
  // second line
  const k2 = uiEase.out(k01(a, 0.14, 0.3));
  c.globalAlpha = Math.min(k2, kout);
  if (B.value) {
    const vw = uiMeasure(c, B.value, 28, 900, 1, true), lw2 = uiMeasure(c, B.sub, 11, 800, 4);
    const left = cx - (vw + lw2 + 16) / 2;
    uiText(c, B.sub, left, cy + 38, 11, hexA(B.accent, 0.85), 'left', 800, 4, false, 'alphabetic');
    uiText(c, B.value, left + lw2 + 16, cy + 40 + (1 - k2) * 6, 28, B.accent, 'left', 900, 1, true, 'alphabetic');
  } else if (B.sub) {
    uiText(c, B.sub, cx, cy + 32 + (1 - k2) * 5, 11, hexA(B.accent, 0.9), 'center', 800, 5, false, 'alphabetic');
  }
  // flanking ticks that slide out from the title
  c.globalAlpha = vis;
  c.fillStyle = B.accent;
  const fx = tw / 2 + 22 + 10 * (1 - ein);
  for (const s of [-1, 1]) {
    c.fillRect(cx + s * fx - (s < 0 ? 26 : 0), ty - size * 0.36 - 1, 26, 2);
    c.beginPath(); c.arc(cx + s * (fx + 32), ty - size * 0.36, 2.5, 0, 7); c.fill();
  }
  c.restore();
}

function dyingVignette(c) {
  const k = clamp(G.stateT / 0.6, 0, 1);
  vignette(c, '#ff2040', 0.55 * k, 0.2);
}

// ── HUD ─────────────────────────────────────────────────────
// Modules left to right, each a tracked label over a value:
// STAGE · SCORE (+ stage multiplier) · CAPTURED or WARDEN bar · CHAIN
// · LIVES · POWER-UPS · rotate button.
const HUDL = { lab: 21, val: 49, mid: 41 };

function renderHUD(c) {
  const dt = clamp(G.clock - UIS.lastClock, 0, 1); UIS.lastClock = G.clock;
  scoreSync();
  c.save();
  hudFrame(c);
  hudStage(c, 18);
  hudScore(c, 98, 100);
  if (G.level && G.level.boss) hudBoss(c, 224, 196); else hudCapture(c, 224, 196);
  hudChain(c, 470);
  hudLives(c, 520);
  hudPowers(c, 622, 106);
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
  for (const x of [85, 211, 433, 507, 609]) c.fillRect(x, 13, 1, 40);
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
function hudDigits(c, v, x, y, size, minLen, color, lead0) {
  const s = String(Math.max(0, Math.round(v))), str = s.padStart(minLen, '0');
  uiSetFont(c, size, 800, true);
  const p = DIGIT_PITCH[size] || (DIGIT_PITCH[size] = c.measureText('0').width);
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  const lead = str.length - s.length;
  for (let i = 0; i < str.length; i++) {
    c.fillStyle = i < lead ? lead0 : color;
    c.fillText(str[i], x + p * (i + 0.5), y);
  }
}

function hudScore(c, x, w) {
  const S = UIS.score, v = scoreNow(), rolling = v !== S.to;
  const ga = G.clock - S.gainT;
  if (S.gain > 0 && ga < 1.3) {
    c.save(); c.globalAlpha = clamp((1.3 - ga) / 0.35, 0, 1);
    uiText(c, '+' + fmtNum(S.gain), x, HUDL.lab - 2 * (1 - k01(ga, 0, 0.15)), 11, UIC.gold, 'left', 800, 0.5, false, 'alphabetic');
    c.restore();
  } else uiLabel(c, 'SCORE', x, HUDL.lab);
  // stage multiplier pill, right-aligned on the label row
  const m = G.levelMult, ms = multLabel(m);
  const pw = uiMeasure(c, ms, 10, 800) + 10, px = x + w - pw, py = HUDL.lab - 10;
  roundRect(c, px, py, pw, 13, 6.5);
  if (m === 1) { c.strokeStyle = 'rgba(160,175,230,0.35)'; c.lineWidth = 1; c.stroke(); }
  else { c.fillStyle = m > 1 ? UIC.gold : UIC.red; c.fill(); }
  uiText(c, ms, px + pw / 2, py + 6.8, 10, m === 1 ? UIC.dim : '#140c00', 'center', 800);
  hudDigits(c, v, x, HUDL.val, 21, 7, rolling ? '#fff3c4' : UIC.ink, 'rgba(200,212,255,0.2)');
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
  uiText(c, Math.floor(f * 100) + '%', x + w - rw - 5, HUDL.lab + 0.5, 14, goal ? UIC.mint : UIC.ink, 'right', 800, 0, true, 'alphabetic');
  if (goal) {   // check mark ahead of the number
    const cw = uiMeasure(c, Math.floor(f * 100) + '%', 14, 800, 0, true), cx0 = x + w - rw - 5 - cw - 14;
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

function hudBoss(c, x, w) {
  const b = G.boss, t = G.clock;
  const hp = b ? b.hp : 0, ph = b ? b.phase : 3, col = PHASE_COL[ph] || UIC.pink;
  const y = HUDL.mid - 4, h = 8, dying = b && b.dying >= 0;
  uiText(c, 'THE WARDEN', x, HUDL.lab, 10, b ? col : UIC.dim, 'left', 800, 1.8, false, 'alphabetic');
  if (!b || dying) {
    uiText(c, b ? 'CRUSHED' : 'DESTROYED', x + w, HUDL.lab, 10, b ? UIC.ink : UIC.gold, 'right', 800, 1.8, false, 'alphabetic');
  } else {
    const pct = Math.round(hp * 100) + '%';
    const pw = uiMeasure(c, pct, 14, 800, 0, true);
    uiText(c, pct, x + w, HUDL.lab + 0.5, 14, UIC.ink, 'right', 800, 0, true, 'alphabetic');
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
}

function hudChain(c, cx) {
  const cy = HUDL.mid, r = 12, t = G.clock;
  uiLabel(c, 'CHAIN', cx, HUDL.lab, UIC.dim, 'center');
  const live = G.state === 'play' && G.chain >= 1 && G.clock - G.lastCapture < TUNE.chainWindow;
  const k = live ? clamp(1 - (G.clock - G.lastCapture) / TUNE.chainWindow, 0, 1) : 0;
  const hot = live && G.chain >= 2;
  const pulse = 1 - k01(t, UIS.chainT, 0.35);
  c.save();
  c.strokeStyle = 'rgba(255,255,255,0.09)'; c.lineWidth = 3;
  c.beginPath(); c.arc(cx, cy, r, 0, 7); c.stroke();
  if (k > 0) {
    const col = hot ? UIC.gold : UIC.cyan;
    if (hot) { c.globalCompositeOperation = 'lighter'; uiGlow(c, cx, cy, r + 7 + pulse * 6, UIC.gold, 0.22 + pulse * 0.25); c.globalCompositeOperation = 'source-over'; }
    c.strokeStyle = col; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.arc(cx, cy, r + pulse * 3, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); c.stroke();
  }
  const s = '×' + (live ? G.chain : 1);
  uiText(c, s, cx + 0.5, cy + 0.5, 12 + pulse * 3, hot ? UIC.gold : live ? UIC.ink : UIC.faint, 'center', 800, 0, true);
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
  if (n <= 5) {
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
  if (!list.length) { c.fillStyle = 'rgba(160,175,230,0.22)'; c.fillRect(x, HUDL.mid, 14, 2); return; }
  const two = list.length > 2;
  const cw = (w - 4) / 2, ch = two ? 15 : 20;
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
  m.items.forEach((it, i) => {
    const y = m.y + i * 40, x = VIEW_W / 2 - w / 2;
    m.rects.push([x, y - h / 2, w, h]);
    const sel = i === m.sel;
    if (sel) {
      const g = c.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, 'rgba(127,232,255,0)'); g.addColorStop(0.5, 'rgba(127,232,255,0.2)'); g.addColorStop(1, 'rgba(127,232,255,0)');
      c.fillStyle = g; c.fillRect(x, y - h / 2, w, h);
      hairline(c, x, x + w, y - h / 2, UIC.cyan, 0.9);
      hairline(c, x, x + w, y + h / 2 - 1, UIC.cyan, 0.9);
      const tw = uiMeasure(c, it.label, 15, 800, 3), off = 14 + Math.sin(t * 6) * 2;
      c.fillStyle = UIC.cyan;
      for (const s of [-1, 1]) {
        const ax = VIEW_W / 2 + s * (tw / 2 + off);
        c.beginPath(); c.moveTo(ax, y - 5); c.lineTo(ax + s * 6, y); c.lineTo(ax, y + 5); c.closePath(); c.fill();
      }
    }
    uiText(c, it.label, VIEW_W / 2, y + 1, sel ? 15 : 14, sel ? '#ffffff' : '#97a3d6', 'center', sel ? 800 : 700, 3);
  });
}

// ── Title ───────────────────────────────────────────────────
function titleBackdrop(c, t) {
  const im = REVEAL_IMAGES[0];
  if (revealReady(0)) {
    const s = Math.max(VIEW_W / im.naturalWidth, VIEW_H / im.naturalHeight) * 1.04;
    const w = im.naturalWidth * s, h = im.naturalHeight * s;
    c.drawImage(im, (VIEW_W - w) / 2 + Math.sin(t * 0.05) * 14, (VIEW_H - h) / 2, w, h);
  } else c.drawImage(G.bgLayer, 0, 0, VIEW_W, VIEW_H);
  const g = c.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, 'rgba(4,5,16,0.82)'); g.addColorStop(0.38, 'rgba(4,5,16,0.42)');
  g.addColorStop(0.7, 'rgba(4,5,16,0.5)'); g.addColorStop(1, 'rgba(4,5,16,0.9)');
  c.fillStyle = g; c.fillRect(0, 0, VIEW_W, VIEW_H);
  vignette(c, '#02030a', 0.7, 0.3);
}

function renderTitle(c) {
  const t = G.clock, T = G.stateT;
  titleBackdrop(c, t);
  // The attract-mode swarm, full strength and two sizes up: the cast. Each
  // half of the field maps onto a stage beside the menu, so the swarm
  // flanks the logo and menu instead of crossing them.
  for (const e of G.deco) {
    const left = e.x < FIELD_W / 2, u = left ? e.x / (FIELD_W / 2) : (e.x - FIELD_W / 2) / (FIELD_W / 2);
    const sx = left ? 34 + u * 196 : 570 + u * 196, sy = 250 + (e.y / FIELD_H) * 205;
    c.save(); c.translate(sx, sy); c.scale(2, 2); c.translate(-e.x, -e.y);
    drawEnemy(c, e, t); c.restore();
  }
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
  uiText(c, goal, x + w - 34, y + 66, 14, boss ? UIC.pink : UIC.mint, 'right', 800, 1.5, true, 'alphabetic');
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
  const f = G.level && G.level.boss ? (G.boss ? `WARDEN ${Math.round(G.boss.hp * 100)}%` : 'WARDEN DOWN') : `${Math.floor(G.grid.frac() * 100)}% CAPTURED`;
  uiText(c, `${G.stageLabel()}  ·  ${f}  ·  SCORE ${fmtNum(scoreTarget())}`, VIEW_W / 2, top + 76, 10, UIC.dim, 'center', 700, 2, false, 'alphabetic');
  hairline(c, x + 24, x + w - 24, top + 90, '#ffffff', 0.12);
  renderMenu(c);
}

// ── Stage clear ─────────────────────────────────────────────
// Rows count up one after another, the total lands, then a rank stamps.
const CLEAR_T = { row: 0.25, step: 0.2, count: 0.32, total: 1.25, rank: 1.42 };

function stageRank(T) {
  const speed = clamp(T.timeBonus / (TUNE.timeBonusPar * 25), 0, 1);
  const field = clamp((T.frac - TARGET) / 0.12, 0, 1);
  const lives = clamp(T.lifeBonus / 150 / 3, 0, 1);
  const s = speed * 0.45 + field * 0.3 + lives * 0.25;
  return s >= 0.8 ? ['S', UIC.gold] : s >= 0.6 ? ['A', UIC.mint] : s >= 0.4 ? ['B', UIC.cyan] : ['C', UIC.soft];
}

// Twinkles drifting up over the revealed painting (stateless, no allocation).
function sparkles(c, t, a) {
  c.save(); c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 30; i++) {
    const h1 = hash2(i, 7), h2 = hash2(i, 13), h3 = hash2(i, 29);
    const p = (t * (0.18 + h3 * 0.2) + h1) % 1, s = Math.sin(p * Math.PI);
    const x = FIELD_X + 20 + h2 * (FIELD_W - 40), y = FIELD_Y + FIELD_H - 20 - p * (FIELD_H - 60) - h1 * 40;
    const col = i % 3 === 0 ? UIC.gold : i % 3 === 1 ? UIC.mint : '#ffffff';
    c.globalAlpha = a * s * 0.9; c.fillStyle = col;
    const r = 1 + s * (2 + h3 * 3);
    c.fillRect(x - r * 2, y - 0.6, r * 4, 1.2); c.fillRect(x - 0.6, y - r * 2, 1.2, r * 4);
    c.fillRect(x - 1, y - 1, 2, 2);
  }
  c.restore();
}

function renderClear(c) {
  const T = G.tally; if (!T) return;
  const S = G.stateT, t = G.clock;
  const k = uiEase.out(k01(S, 0, 0.35));
  dimField(c, 0.32 * k);
  vignette(c, '#000000', 0.45 * k, 0.4);
  sparkles(c, t, k);
  const w = T.final ? 470 : 440, h = 376, x = (VIEW_W - w) / 2, y = FIELD_Y + (FIELD_H - h) / 2 + (1 - k) * 20;
  const accent = T.final ? UIC.gold : UIC.mint;
  c.save(); c.globalAlpha = k;
  uiPanel(c, x, y, w, h, accent);
  // header: field gauge · title · rank
  uiText(c, `${G.stageLabel()}  ·  ${stageName()}`, VIEW_W / 2, y + 32, 10, hexA(accent, 0.85), 'center', 800, 3, false, 'alphabetic');
  const title = T.final ? 'THE WARDEN FALLS' : 'STAGE CLEAR';
  let ts = 34; while (ts > 20 && uiMeasure(c, title, ts, 900, 3, true) > w - 216) ts -= 2;
  const ke = uiEase.out(k01(S, 0.05, 0.45));
  const spr = uiGlowSprite('clr:' + title + ts + accent, title, ts, 900, 3, [accent], [18]);
  drawGlow(c, spr, VIEW_W / 2, y + 74 - ts * 0.36, ke * 0.8);
  const tg = c.createLinearGradient(0, y + 74 - ts * 0.75, 0, y + 74);
  tg.addColorStop(0, '#ffffff'); tg.addColorStop(1, accent);
  c.globalAlpha = k * ke;
  uiText(c, title, VIEW_W / 2, y + 74, ts, tg, 'center', 900, 3 + 14 * (1 - ke), true, 'alphabetic');
  c.globalAlpha = k;
  // field gauge
  const gx = x + 54, gy = y + 60, gr = 24, gf = T.frac * uiEase.out(k01(S, 0.1, 0.8));
  c.save();
  c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,0.08)'; c.beginPath(); c.arc(gx, gy, gr, 0, 7); c.stroke();
  c.strokeStyle = UIC.mint; c.lineCap = 'round';
  c.beginPath(); c.arc(gx, gy, gr, -Math.PI / 2, -Math.PI / 2 + gf * Math.PI * 2); c.stroke();
  const ma = -Math.PI / 2 + TARGET * Math.PI * 2;
  c.strokeStyle = UIC.gold; c.lineWidth = 2; c.lineCap = 'butt';
  c.beginPath(); c.moveTo(gx + Math.cos(ma) * (gr - 6), gy + Math.sin(ma) * (gr - 6)); c.lineTo(gx + Math.cos(ma) * (gr + 6), gy + Math.sin(ma) * (gr + 6)); c.stroke();
  c.restore();
  uiText(c, Math.round(gf * 100) + '%', gx, gy + 5, gf >= 0.995 ? 12 : 14, UIC.ink, 'center', 800, 0, true, 'alphabetic');
  uiLabel(c, 'FIELD', gx, gy + gr + 18, UIC.dim, 'center', 9);

  hairline(c, x + 24, x + w - 24, y + 100, '#ffffff', 0.12);
  // tally rows
  const rows = [
    ['Capture & bonuses', T.capture],
    [`Field ${Math.round(T.frac * 100)}%`, T.pctBonus],
    ['Speed bonus', T.timeBonus],
    ['Lives bonus', T.lifeBonus],
  ];
  const lx = x + 36, rx = x + w - 36;
  rows.forEach(([l, v], i) => {
    const t0 = CLEAR_T.row + i * CLEAR_T.step, a = uiEase.out(k01(S, t0, 0.22));
    if (a <= 0) return;
    const yy = y + 134 + i * 30, cnt = uiEase.out(k01(S, t0, CLEAR_T.count));
    c.globalAlpha = k * a;
    uiText(c, l, lx - (1 - a) * 12, yy, 14, UIC.soft, 'left', 600, 0, false, 'alphabetic');
    uiText(c, '+' + fmtNum(v * cnt), rx, yy, 15, cnt < 1 ? '#fff3c4' : UIC.ink, 'right', 800, 0.5, true, 'alphabetic');
    c.fillStyle = 'rgba(255,255,255,0.05)'; c.fillRect(lx, yy + 9, rx - lx, 1);
  });
  const mt = CLEAR_T.row + rows.length * CLEAR_T.step, ma2 = uiEase.out(k01(S, mt, 0.22));
  if (ma2 > 0) {
    const yy = y + 260;
    c.globalAlpha = k * ma2;
    uiText(c, 'Stage multiplier', lx - (1 - ma2) * 12, yy, 14, UIC.soft, 'left', 600, 0, false, 'alphabetic');
    const ms = multLabel(T.mult), mw = uiMeasure(c, ms, 13, 900) + 16;
    roundRect(c, rx - mw, yy - 14, mw, 19, 9.5);
    if (T.mult === 1) { c.strokeStyle = 'rgba(200,212,255,0.4)'; c.lineWidth = 1; c.stroke(); }
    else { c.fillStyle = T.mult > 1 ? UIC.gold : UIC.red; c.fill(); }
    uiText(c, ms, rx - mw / 2, yy - 4, 13, T.mult === 1 ? UIC.ink : '#140c00', 'center', 900);
  }
  c.globalAlpha = k;
  hairline(c, x + 24, x + w - 24, y + 280, accent, 0.35);
  // the total lands
  const pt = k01(S, CLEAR_T.total, 0.3);
  if (pt > 0) {
    const yy = y + 322, sc = 1 + 0.6 * (1 - uiEase.back(pt));
    const burst = 1 - k01(S, CLEAR_T.total, 0.7);
    c.save();
    c.globalCompositeOperation = 'lighter';
    if (burst > 0) uiGlow(c, rx - 70, yy - 11, 60 + 90 * (1 - burst), UIC.gold, burst * 0.6);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = k * Math.min(1, pt * 3);
    uiLabel(c, 'TOTAL', lx, yy - 4, UIC.gold, 'left', 12);
    const tv = '+' + fmtNum(T.total);
    const vspr = uiGlowSprite('tot:' + tv, tv, 32, 900, 1, [UIC.gold], [14]);
    const tw = uiMeasure(c, tv, 32, 900, 1, true);
    c.translate(rx - tw / 2, yy - 11); c.scale(sc, sc);
    drawGlow(c, vspr, 0, 0, 0.7);
    uiText(c, tv, 0, 11, 32, UIC.gold, 'center', 900, 1, true, 'alphabetic');
    const sp = k01(S, CLEAR_T.total + 0.15, 0.45);
    if (sp > 0 && sp < 1) {
      const sx = -tw / 2 - 30 + (tw + 60) * sp;
      const sg = c.createLinearGradient(sx - 26, 0, sx + 26, 0);
      sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.9)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
      c.globalCompositeOperation = 'lighter';
      uiText(c, tv, 0, 11, 32, sg, 'center', 900, 1, true, 'alphabetic');
    }
    c.restore();
  }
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
    uiLabel(c, 'RANK', bx, by + 44, UIC.dim, 'center', 9);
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
    const lab = T.final ? 'continue' : 'next stage';
    const lw = uiMeasure(c, lab, 11, 600), kw = uiMeasure(c, 'SPACE', 10, 800) + 12;
    uiBind(c, [{ k: 'SPACE' }, lab], rx - (kw + 5 + lw) / 2, fy, UIC.soft);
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
