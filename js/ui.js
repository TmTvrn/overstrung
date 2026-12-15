'use strict';
// ─────────────────────────────────────────────────────────────
//  UI: HUD, menus, title screen and full-screen overlays (stage
//  intro, pause, stage clear, game over, victory). Reads game
//  state; never changes the rules.
// ─────────────────────────────────────────────────────────────

const ROT_BTN = { x: 760, y: 34, r: 20 };   // HUD rotate button (also hit-tested by input)

const UI = {
  drawHUD(c) { renderHUD(c); },
  drawTitle(c) { renderTitle(c); },
  // Overlays drawn above the playfield, in view coordinates.
  drawOverlay(c) {
    if (G.state === 'intro') renderIntro(c);
    if (G.state === 'paused') { dim(c); text(c, 'PAUSED', VIEW_W / 2, 250, 40, '#fff', 'center', 800); renderMenu(c); }
    if (G.state === 'clear') renderClear(c);
    if (G.state === 'over') renderOver(c);
    if (G.state === 'victory') renderVictory(c);
  },
};

// ── drawing primitives ──────────────────────────────────────
function roundRect(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

function panel(c, x, y, w, h, accent = '#7fe8ff') {
  c.save();
  roundRect(c, x, y, w, h, 12);
  c.fillStyle = 'rgba(8,10,28,0.88)'; c.fill();
  c.strokeStyle = accent; c.globalAlpha = 0.6; c.lineWidth = 1.5; c.stroke();
  c.restore();
}

function text(c, s, x, y, size, color, align = 'center', weight = 700) {
  c.font = `${weight} ${size}px ${FONT}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle';
  c.fillText(s, x, y);
}

function wrapText(c, s, x, y, maxW, lh, size, color, align = 'center') {
  c.font = `500 ${size}px ${FONT}`;
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (c.measureText(test).width > maxW && line) { text(c, line, x, yy, size, color, align, 500); line = w; yy += lh; }
    else line = test;
  }
  if (line) text(c, line, x, yy, size, color, align, 500);
  return yy;
}

function dim(c, a = 0.6) { c.fillStyle = `rgba(3,4,12,${a})`; c.fillRect(0, 0, VIEW_W, VIEW_H); }

// ── HUD ─────────────────────────────────────────────────────
function renderHUD(c) {
  const g = c;
  const grd = g.createLinearGradient(0, 0, 0, 64);
  grd.addColorStop(0, '#0d1130'); grd.addColorStop(1, '#070917');
  g.fillStyle = grd; g.fillRect(0, 0, VIEW_W, 66);
  g.fillStyle = 'rgba(127,232,255,0.25)'; g.fillRect(0, 65, VIEW_W, 1);

  text(g, G.stageLabel(), 18, 20, 11, THEME.hudDim, 'left', 700);
  text(g, G.level && G.level.boss ? 'BOSS' : `${G.levelIndex < LEVELS.length ? G.levelIndex + 1 + ' / ' + LEVELS.length : '∞'}`, 18, 42, 20, THEME.hud, 'left', 800);

  text(g, 'SCORE', 112, 20, 11, THEME.hudDim, 'left');
  text(g, String(G.score + Math.round(G.levelScore)).padStart(7, '0'), 112, 42, 20, THEME.hud, 'left', 800);

  // progress / boss bar
  const bx = 262, bw = 250, by = 36, bh = 12;
  g.fillStyle = 'rgba(255,255,255,0.08)'; roundRect(g, bx, by, bw, bh, 6); g.fill();
  if (G.level && G.level.boss) {
    const hp = G.boss ? G.boss.hp : 0;
    text(g, 'THE WARDEN', bx, 20, 11, '#ff7ac0', 'left');
    text(g, `TERRITORY ${G.boss ? Math.round(hp * 100) : 0}%`, bx + bw, 20, 11, THEME.hudDim, 'right');
    const bg = g.createLinearGradient(bx, 0, bx + bw, 0); bg.addColorStop(0, '#ff0077'); bg.addColorStop(1, '#ff9ad0');
    g.fillStyle = bg; roundRect(g, bx, by, Math.max(6, bw * hp), bh, 6); g.fill();
    for (const m of [0.3, 0.62]) { g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(bx + bw * m, by - 2, 1.5, bh + 4); }
  } else {
    const f = G.grid.frac();
    text(g, 'CAPTURED', bx, 20, 11, THEME.hudDim, 'left');
    text(g, `${Math.floor(f * 100)}% / ${Math.round(TARGET * 100)}%`, bx + bw, 20, 12, f >= TARGET ? '#8dffb4' : THEME.hud, 'right', 800);
    const pg = g.createLinearGradient(bx, 0, bx + bw, 0); pg.addColorStop(0, '#1fb8ff'); pg.addColorStop(1, '#8dffb4');
    g.fillStyle = pg; roundRect(g, bx, by, Math.max(6, bw * Math.min(1, f)), bh, 6); g.fill();
    g.fillStyle = '#ffd84a'; g.fillRect(bx + bw * TARGET, by - 3, 2, bh + 6);
  }

  // lives
  text(g, 'LIVES', 532, 20, 11, THEME.hudDim, 'left');
  if (G.lives <= 6) for (let i = 0; i < G.lives; i++) drawGiftIcon(g, 'life', 539 + i * 15, 42, 0.7, '#ff5f8f');
  else { drawGiftIcon(g, 'life', 539, 42, 0.8, '#ff5f8f'); text(g, '×' + G.lives, 552, 42, 18, THEME.hud, 'left', 800); }

  // multiplier + power-ups
  const m = G.levelMult;
  text(g, 'MULT', 662, 20, 11, THEME.hudDim, 'left');
  text(g, m < 1 ? `×${m}` : `×${m}`, 662, 42, 18, m > 1 ? '#ffd84a' : m < 1 ? '#ff6070' : THEME.hud, 'left', 800);
  let px = 702;
  const icons = [];
  if (G.overdrive) icons.push(['overdrive', String(G.overdrive)]);
  if (G.stasis > 0) icons.push(['stasis', Math.ceil(G.stasis) + 's']);
  if (G.lightning) icons.push(['lightning', '+' + Math.round(G.lightning * 100) + '%']);
  if (G.shield) icons.push(['shield', '']);
  icons.forEach(([k, l], i) => { px = 704 + (i % 2) * 22; drawGiftIcon(g, k, px, i < 2 ? 22 : 48, 0.6, GIFTS[k].color); if (l) text(g, l, px, (i < 2 ? 22 : 48) + 11, 8, GIFTS[k].color); });

  // rotate button (also tells mouse/touch players the orientation)
  const hov = Math.hypot(G.mouse.x - ROT_BTN.x, G.mouse.y - ROT_BTN.y) < ROT_BTN.r;
  g.save(); g.translate(ROT_BTN.x, ROT_BTN.y);
  g.fillStyle = hov ? 'rgba(127,232,255,0.25)' : 'rgba(127,232,255,0.1)';
  g.beginPath(); g.arc(0, 0, ROT_BTN.r, 0, 7); g.fill();
  g.strokeStyle = '#7fe8ff'; g.lineWidth = 1; g.stroke();
  if (G.cursor.orient === 'v') g.rotate(Math.PI / 2);
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(-9, 0); g.lineTo(9, 0); g.stroke();
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 12, 0); g.lineTo(s * 6, -4); g.lineTo(s * 6, 4); g.closePath(); g.fill(); }
  g.restore();

  // chain meter
  if (G.chain > 1 && G.state === 'play') {
    const k = clamp(1 - (G.clock - G.lastCapture) / TUNE.chainWindow, 0, 1);
    g.fillStyle = '#ffd84a'; g.fillRect(bx, 54, bw * k, 2);
    text(g, `CHAIN ×${G.chain}`, bx + bw / 2, 60, 9, '#ffd84a');
  }
}

function renderMenu(c) {
  const m = G.menu; if (!m) return;
  m.rects = [];
  m.items.forEach((it, i) => {
    const y = m.y + i * 40, w = 280, h = 32, x = VIEW_W / 2 - w / 2;
    m.rects.push([x, y - h / 2, w, h]);
    const sel = i === m.sel;
    if (sel) {
      roundRect(c, x, y - h / 2, w, h, 8);
      c.fillStyle = 'rgba(127,232,255,0.16)'; c.fill();
      c.strokeStyle = 'rgba(127,232,255,0.7)'; c.lineWidth = 1.5; c.stroke();
    }
    text(c, it.label, VIEW_W / 2, y + 1, 16, sel ? '#ffffff' : '#9aa6d8', 'center', sel ? 800 : 600);
  });
}

// ── Screens ─────────────────────────────────────────────────
function renderTitle(c) {
  const t = G.clock;
  c.save(); c.translate(FIELD_X, FIELD_Y - 40);
  c.drawImage(G.bgLayer, 0, 0, FIELD_W, FIELD_H + 64);
  const tim = REVEAL_IMAGES[0];
  if (revealReady(0)) { c.globalAlpha = 0.35; c.drawImage(tim, 0, 0, FIELD_W, FIELD_H + 64); c.globalAlpha = 1; }
  c.globalAlpha = 0.55;
  for (const e of G.deco) drawEnemy(c, e, t);
  c.globalAlpha = 1;
  c.restore();
  dim(c, 0.35);
  // logo
  const word = 'BARRACK';
  c.save();
  c.font = `900 84px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const total = c.measureText(word).width;
  let x = VIEW_W / 2 - total / 2;
  for (let i = 0; i < word.length; i++) {
    const ch = word[i], w = c.measureText(ch).width;
    const y = 128 + Math.sin(t * 2 + i * 0.6) * 5;
    const hue = (200 + i * 12 + t * 20) % 360;
    c.fillStyle = `hsla(${hue},100%,60%,0.35)`; c.fillText(ch, x + w / 2 + 3, y + 4);
    const g = c.createLinearGradient(0, y - 40, 0, y + 40);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, `hsl(${hue},100%,75%)`); g.addColorStop(1, `hsl(${hue + 40},100%,45%)`);
    c.fillStyle = g; c.fillText(ch, x + w / 2, y);
    x += w;
  }
  c.restore();
  text(c, 'SEAL THE FIELD  ·  TRAP THE SWARM  ·  CRUSH THE WARDEN', VIEW_W / 2, 190, 13, '#9fe6ff', 'center', 600);
  if (Save.data.best) text(c, `BEST ${Save.data.best}`, VIEW_W / 2, 220, 12, '#ffd84a', 'center', 700);
  renderMenu(c);
  panel(c, 130, 488, 540, 90, '#7fe8ff');
  text(c, 'MOUSE', 180, 510, 11, '#7fe8ff', 'left', 800);
  text(c, 'Click: fire wall   ·   Right-click / wheel: rotate', 240, 510, 12, '#c8d2ff', 'left', 500);
  text(c, 'KEYS', 180, 534, 11, '#7fe8ff', 'left', 800);
  text(c, 'Arrows/WASD: move   ·   Space: fire   ·   Q/E/Tab/tap Shift: rotate', 240, 534, 12, '#c8d2ff', 'left', 500);
  text(c, 'Hold Shift: fast cursor   ·   P/Esc: pause   ·   M: music   ·   N: sound', 240, 558, 12, '#8a96c8', 'left', 500);
}

function renderIntro(c) {
  const k = Math.min(1, G.stateT * 4);
  c.globalAlpha = k;
  dim(c, 0.45);
  const L = G.level;
  const intro = L.intro ? ENEMY[L.intro] : null;
  const h = intro ? 200 : 140;
  const y0 = 300 - h / 2;
  panel(c, 180, y0, 440, h, L.boss ? '#ff4fa8' : '#7fe8ff');
  text(c, G.stageLabel(), VIEW_W / 2, y0 + 30, 30, '#ffffff', 'center', 900);
  let y = y0 + 62;
  if (intro) {
    const demo = L.intro === 'warden'
      ? { type: 'warden', x: 230, y: y + 48, r: 21, vx: 1, vy: 0, t: 0, phase: 1, tele: 0, hurt: 0, dying: -1, spawnT: 0 }
      : { type: L.intro, x: 230, y: y + 48, r: ENEMY[L.intro].r * 2, vx: Math.cos(G.clock), vy: Math.sin(G.clock), spawnT: 0, fuse: -1, burst: 0, trail: [] };
    if (L.intro === 'warden') drawWarden(c, demo, G.clock, { cx: 14 + Math.cos(G.clock) * 3, cy: 16 });
    else drawEnemy(c, demo, G.clock);
    text(c, (L.intro === 'warden' ? 'BOSS: ' : 'NEW: ') + intro.name, 280, y + 22, 16, intro.color, 'left', 800);
    wrapText(c, intro.desc, 280, y + 46, 320, 18, 13, '#c8d2ff', 'left');
    y += 110;
  }
  if (L.tip) wrapText(c, L.tip, VIEW_W / 2, y + 6, 400, 18, 13, '#ffd84a');
  const blink = Math.floor(G.clock * 2) % 2;
  if (blink) text(c, 'CLICK OR PRESS SPACE', VIEW_W / 2, y0 + h - 14, 10, '#8a96c8', 'center', 700);
  c.globalAlpha = 1;
}

function renderClear(c) {
  dim(c, Math.min(0.55, G.stateT));
  const T = G.tally; if (!T) return;
  panel(c, 220, 150, 360, 290, '#8dffb4');
  text(c, T.final ? 'THE WARDEN FALLS' : 'STAGE CLEAR', VIEW_W / 2, 186, 28, '#8dffb4', 'center', 900);
  const rows = [
    ['Capture & bonuses', T.capture],
    [`Field ${Math.round(T.frac * 100)}%`, T.pctBonus],
    ['Speed bonus', T.timeBonus],
    ['Lives bonus', T.lifeBonus],
  ];
  const reveal = Math.min(rows.length + 2, Math.floor(G.stateT * 5));
  rows.forEach(([l, v], i) => {
    if (i >= reveal) return;
    text(c, l, 250, 230 + i * 28, 14, '#c8d2ff', 'left', 600);
    text(c, '+' + v, 550, 230 + i * 28, 14, '#ffffff', 'right', 800);
  });
  if (reveal > rows.length) {
    text(c, 'Stage multiplier', 250, 352, 14, '#c8d2ff', 'left', 600);
    text(c, '×' + T.mult, 550, 352, 16, T.mult > 1 ? '#ffd84a' : T.mult < 1 ? '#ff6070' : '#fff', 'right', 800);
  }
  if (reveal > rows.length + 1) {
    text(c, 'TOTAL  +' + T.total, VIEW_W / 2, 392, 20, '#ffd84a', 'center', 900);
    if (G.stateT > 1.2 && Math.floor(G.clock * 2) % 2) text(c, 'CLICK OR PRESS SPACE', VIEW_W / 2, 422, 10, '#8a96c8', 'center', 700);
  }
}

function renderOver(c) {
  dim(c, 0.7);
  text(c, 'BREACHED', VIEW_W / 2, 220, 52, '#ff5a6a', 'center', 900);
  text(c, `SCORE ${G.score}`, VIEW_W / 2, 280, 20, '#ffffff', 'center', 800);
  text(c, `BEST ${Save.data.best}`, VIEW_W / 2, 310, 14, '#ffd84a', 'center', 700);
  renderMenu(c);
}

function renderVictory(c) {
  dim(c, 0.6);
  const t = G.clock;
  text(c, 'VICTORY', VIEW_W / 2, 200 + Math.sin(t * 2) * 4, 64, '#ffffff', 'center', 900);
  text(c, 'The realm is sealed. The Warden is no more.', VIEW_W / 2, 262, 15, '#c8d2ff', 'center', 500);
  text(c, `FINAL SCORE ${G.score}`, VIEW_W / 2, 310, 22, '#ffd84a', 'center', 900);
  text(c, 'Endless mode unlocked', VIEW_W / 2, 345, 12, '#8dffb4', 'center', 700);
  renderMenu(c);
}
