'use strict';
// ─────────────────────────────────────────────────────────────
//  View: composes the frame. The playfield, the aim, the few words
//  and numbers around it, and the quiet screens in between.
// ─────────────────────────────────────────────────────────────

// All type goes through here. shade: soft dark halo for text over a painting.
function type(c, s, x, y, size, { font = SERIF, color = IVORY, align = 'left', alpha = 1, shade = 0.6, track = 0 } = {}) {
  const t = lettering(s, size, font, color, shade, track); if (alpha <= 0.01) return t.w;
  const was = c.globalAlpha; c.globalAlpha = was * alpha;
  c.drawImage(t.cv, x - (align === 'center' ? t.w / 2 : align === 'right' ? t.w : 0) - t.pad, y - t.top, t.cv.width / viewScale, t.cv.height / viewScale);
  c.globalAlpha = was; return t.w;
}
// Soft shadows are slow to draw, so each piece of text is set once and kept.
const set = new Map();
function lettering(s, size, font, color, shade, track) {
  const key = `${s}|${size}|${font}|${color}|${shade}|${viewScale}|${document.fonts.status}`; let t = set.get(key); if (t) return t;
  const pad = Math.ceil(size * 0.9) + 2, top = size + pad, k = viewScale, prep = g => { g.font = `${size}px ${font}`; if (track && 'letterSpacing' in g) g.letterSpacing = track + 'px'; };
  prep(ctx); const w = ctx.measureText(s).width; if (track && 'letterSpacing' in ctx) ctx.letterSpacing = '0px';
  const [cv, g] = layer(Math.ceil((w + pad * 2) * k), Math.ceil((size * 1.4 + pad * 2) * k));
  g.scale(k, k); prep(g); g.fillStyle = color;
  if (shade) { g.shadowColor = `rgba(6,8,16,${shade})`; g.shadowOffsetY = k; if (shade >= 1) { g.shadowBlur = size * 0.8 * k; g.fillText(s, pad, top); } g.shadowBlur = size * 0.45 * k; }
  g.fillText(s, pad, top);
  if (set.size > 160) set.delete(set.keys().next().value);
  set.set(key, t = { cv, w, pad, top }); return t;
}
const small = (c, s, x, y, o) => type(c, s, x, y, 16, { font: SANS, ...o });
const count = n => Math.round(n).toLocaleString('en');
const clockText = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ── Frame ───────────────────────────────────────────────────
function render(c) {
  const k = smooth(G.cam), S = lerp(1, VIEW_H / FIELD_H, k), x = lerp(FIELD_X, (VIEW_W - FIELD_W * VIEW_H / FIELD_H) / 2, k), y = lerp(FIELD_Y, 0, k);
  c.setTransform(viewScale, 0, 0, viewScale, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, VIEW_W, VIEW_H);
  ambient();

  c.save();
  const q = FX.shake, t = G.clock;
  c.translate(x + Math.sin(t * 71) * q * 0.6, y + Math.cos(t * 83) * q * 0.6); c.scale(S, S);
  drawField(c);
  c.restore();

  if (FX.hurt > 0) { const v = c.createRadialGradient(400, 328, 220, 400, 328, 520); v.addColorStop(0, 'rgba(255,70,50,0)'); v.addColorStop(1, `rgba(255,70,50,${FX.hurt * 0.4})`); c.fillStyle = v; c.fillRect(0, 0, VIEW_W, VIEW_H); }
  if (FX.flash > 0) { c.fillStyle = `rgba(255,244,224,${Math.min(0.85, FX.flash)})`; c.fillRect(0, 0, VIEW_W, VIEW_H); }
  if (G.curtain > 0) { c.fillStyle = `rgba(6,8,16,${smooth(G.curtain)})`; c.fillRect(0, 0, VIEW_W, VIEW_H); }

  c.save(); if (!(G.next && G.next.sceneOnly) && (G.next || !G.demo || G.stateT < 0.6)) c.globalAlpha = 1 - smooth(G.curtain);
  if (k < 0.99) { c.save(); c.globalAlpha *= 1 - k; drawHud(c); c.restore(); }
  if (SCREENS[G.state]) SCREENS[G.state](c, G.stateT);
  c.restore();
}

// The page behind the canvas carries the same painting, far out of focus,
// and brightens as the land does. Only opacity changes, so it is free.
const ambients = document.querySelectorAll('.ambient'); let ambientOf = -1, ambientOn = 0;
function ambient() {
  if (ambientOf !== G.painting && Paintings.has(G.painting)) {
    ambientOf = G.painting; ambientOn ^= 1;
    const g = ambients[ambientOn].getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(Paintings.images[ambientOf], 0, 0, 12, 8); g.fillStyle = 'rgba(8,10,20,0.5)'; g.fillRect(0, 0, 12, 8);
    ambients[ambientOn ^ 1].style.opacity = 0;
  }
  if (ambients[ambientOn]) { const o = (0.18 + 0.5 * G.grid.frac()).toFixed(2); if (ambients[ambientOn].style.opacity !== o) ambients[ambientOn].style.opacity = o; }
}

// ── Playfield (field pixels) ────────────────────────────────
let edge = null, edgeStamp = '';
function edges() {                              // the line where our ground meets the dark
  const stamp = `${G.painting}|${G.grid.filled}|${G.landT < 0.1}`; if (stamp === edgeStamp) return edge;
  edgeStamp = stamp; edge = new Path2D();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (G.grid.get(x, y)) continue;
    const a = x * CELL, b = y * CELL, z = CELL;
    if (G.grid.get(x, y - 1)) { edge.moveTo(a, b); edge.lineTo(a + z, b); }
    if (G.grid.get(x, y + 1)) { edge.moveTo(a, b + z); edge.lineTo(a + z, b + z); }
    if (G.grid.get(x - 1, y)) { edge.moveTo(a, b); edge.lineTo(a, b + z); }
    if (G.grid.get(x + 1, y)) { edge.moveTo(a + z, b); edge.lineTo(a + z, b + z); }
  }
  return edge;
}

function drawField(c) {
  const live = G.state === 'play' || G.state === 'paused' || G.demo;
  c.save(); c.beginPath(); c.rect(0, 0, FIELD_W, FIELD_H); c.clip();
  if (G.state === 'victory') { gallery(c); c.restore(); return; }
  Light.update(); Light.draw(c);

  const E = edges(), dawn = smooth((G.landT - 1) / 0.5); c.lineCap = 'round';
  c.strokeStyle = `rgba(255,214,150,${0.13 * dawn})`; c.lineWidth = 7; c.stroke(E);
  c.strokeStyle = `rgba(255,241,216,${0.85 * dawn})`; c.lineWidth = 1.4; c.stroke(E);
  if (G.hush > 0) { c.fillStyle = `rgba(150,190,255,${0.1 * Math.min(1, G.hush * 2)})`; c.fillRect(0, 0, FIELD_W, FIELD_H); }
  FX.drawDust(c);

  if (live && !G.demo && G.landT > 1.2) drawAim(c);
  for (const a of G.arms) if (!a.dead && !a.done) drawArm(c, a);
  for (const p of G.gifts) drawGift(c, p);
  for (const e of G.enemies) if (e.fuse >= 0) drawFuse(c, e);
  if (G.boss) drawWarden(c, G.boss);
  c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  for (const s of G.sparks) {
    const v = Math.hypot(s.vx, s.vy), ux = s.vx / v, uy = s.vy / v, L = Math.min(34, s.t * v); glow(c, s.x, s.y, 14, s.color, 0.9);
    c.fillStyle = s.color; c.globalAlpha = 0.6; c.beginPath(); c.moveTo(s.x - uy * 3.2, s.y + ux * 3.2); c.lineTo(s.x - ux * L, s.y - uy * L); c.lineTo(s.x + uy * 3.2, s.y - ux * 3.2); c.fill(); c.globalAlpha = 1;
    c.fillStyle = '#fff8ec'; c.beginPath(); c.arc(s.x, s.y, 3.2, 0, TAU); c.fill();
  }
  c.restore();
  for (const e of G.enemies) drawCreature(c, e);
  FX.draw(c); FX.drawWords(c);
  if (live && !G.demo) meet(c);
  c.restore();
}

// ── Building ────────────────────────────────────────────────
function drawArm(c, a) {
  const x = mid(a.ox), y = mid(a.oy), [tx, ty] = a.tip(), ex = mid(a.ox + a.dx * (a.reach - 1)) + a.dx * CELL / 2, ey = mid(a.oy + a.dy * (a.reach - 1)) + a.dy * CELL / 2;
  const R = a.rect(), near = G.hostiles().some(h => circleRect(h.x, h.y, h.hit + 26, ...R));
  const hue = near && Math.sin(G.clock * 40) > 0 ? DANGER : a.swift ? '#fff1d8' : GOLD;
  c.save(); c.lineCap = 'round';
  c.strokeStyle = 'rgba(255,241,216,0.3)'; c.lineWidth = 1; c.setLineDash([2, 6]); c.beginPath(); c.moveTo(tx, ty); c.lineTo(ex, ey); c.stroke(); c.setLineDash([]);
  c.globalCompositeOperation = 'lighter';
  c.beginPath(); c.moveTo(x, y); c.lineTo(tx, ty);
  c.strokeStyle = hue; c.globalAlpha = 0.16; c.lineWidth = 14; c.stroke(); c.globalAlpha = 0.45; c.lineWidth = 6; c.stroke();
  c.globalAlpha = 1; c.strokeStyle = '#fffaf0'; c.lineWidth = 2.2; c.stroke();
  glow(c, tx, ty, 24 + Math.sin(G.clock * 50) * 3, hue, 0.95); glow(c, tx, ty, 8, '#ffffff', 1);
  c.restore();
}

// The aim carries everything you need while building: where the wall will
// run, the chain still open, Swift walls in hand, and a Ward if you hold one.
function drawAim(c) {
  const { cx, cy, orient } = G.cursor, x = mid(cx), y = mid(cy), h = orient === 'h', shut = G.grid.get(cx, cy), busy = G.arms.length > 0;
  if (G.boss && G.boss.dying >= 0 || G.endAt || (G.pointer === 'touch' && !G.swipe)) return;
  c.save(); c.lineCap = 'round';
  if (!shut && !busy) {
    let a = 0, b = 0; const dx = h ? 1 : 0, dy = h ? 0 : 1;
    while (!G.grid.get(cx - dx * (a + 1), cy - dy * (a + 1))) a++; while (!G.grid.get(cx + dx * (b + 1), cy + dy * (b + 1))) b++;
    const A = (a + 0.5) * CELL, B = (b + 0.5) * CELL;
    c.strokeStyle = 'rgba(6,8,16,0.4)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - dx * A, y - dy * A); c.lineTo(x + dx * B, y + dy * B); c.stroke();
    c.strokeStyle = 'rgba(255,241,216,0.55)'; c.lineWidth = 1.2; c.stroke();
  }
  c.translate(x, y);
  c.save(); if (!h) c.rotate(Math.PI / 2);
  c.strokeStyle = c.fillStyle = shut ? 'rgba(255,241,216,0.45)' : IVORY;
  if (shut) { c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 4, 0, TAU); c.stroke(); }
  else for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 13, 0); c.lineTo(s * 6, -4.2); c.lineTo(s * 6, 4.2); c.closePath(); c.save(); c.strokeStyle = 'rgba(6,8,16,0.6)'; c.lineWidth = 3; c.stroke(); c.restore(); c.fill(); }
  c.restore();
  if (!shut) { c.fillStyle = IVORY; c.beginPath(); c.arc(0, 0, 1.8, 0, TAU); c.fill(); }
  if (G.ward) { c.strokeStyle = 'rgba(255,241,216,0.75)'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, 21 + Math.sin(G.clock * 3), 0, TAU); c.stroke(); }
  if (G.chain > 0) {
    c.strokeStyle = GOLD; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 17, -Math.PI / 2, -Math.PI / 2 + TAU * G.chainT / TUNE.chainWindow); c.stroke();
    if (G.chain > 1) type(c, `×${G.chain}`, 23, -11, 14, { color: GOLD, shade: 0.9 });
  }
  for (let i = 0; i < Math.min(6, G.swift); i++) { c.fillStyle = GOLD; c.beginPath(); c.arc((i - (Math.min(6, G.swift) - 1) / 2) * 7, 25, 2.2, 0, TAU); c.fill(); }
  c.restore();
}

// ── Words in the field ──────────────────────────────────────
let label = null;
// How strongly the land's name shows: on arrival, until you start building.
function naming() { const T = G.landT; return smooth((T - 0.9) / 0.5) * (1 - Math.max(G.begun ? smooth(G.time / 0.4) : 0, smooth((T - 3.2) / 0.6))); }
function meet(c) {
  const T = G.landT, a = naming();
  if (a > 0) type(c, G.land.name, FIELD_W / 2, 196, 56, { align: 'center', alpha: a, shade: 1 });

  // a new creature is introduced where it is, not on a card
  const kind = G.land.meet, who = kind && (kind === 'warden' ? G.boss : G.enemies.find(e => e.type === kind));
  const b = who ? (G.begun ? smooth((G.time - 0.4) / 0.5) * (1 - smooth((G.time - 5) / 0.6)) : smooth((T - 3.8) / 0.5) * (1 - smooth((T - 14) / 1))) : 0;
  if (b > 0) {
    const d = ENEMY[kind], left = who.x > FIELD_W * 0.56, up = who.y > 90 ? -1 : 1, tx = who.x + (left ? -1 : 1) * (who.r + 34), ty = clamp(who.y + up * (who.r + 26), 40, FIELD_H - 60);
    if (!label || label.kind !== kind || b < 0.05) label = { kind, x: tx, y: ty };
    label.x += (tx - label.x) * 0.12; label.y += (ty - label.y) * 0.12;
    c.save(); c.globalAlpha = b; const s = label.x < who.x ? -1 : 1, al = s < 0 ? 'right' : 'left';
    c.strokeStyle = 'rgba(255,241,216,0.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(who.x + s * (who.r + 5), who.y + up * (who.r + 3)); c.lineTo(label.x, label.y); c.stroke();
    type(c, d.name, label.x + s * 6, label.y + 2, 21, { align: al, shade: 1 }); small(c, d.note, label.x + s * 6, label.y + 22, { align: al, shade: 1 });
    c.restore();
  }

  // the first land teaches by doing, one line at a time
  if (G.lesson && T > 3.4) {
    const how = { mouse: ['Click to raise a wall.', 'Right-click turns the next one.'], keys: ['Space raises a wall. Arrows move.', 'Q turns the next one.'], touch: ['Swipe to raise a wall along it.', 'Swipe the other way to cross it.'] }[G.pointer] || ['Click to raise a wall.', 'Right-click turns the next one.'];
    const s = [how[0], how[1], 'Close off ground they cannot reach, and it is yours.'][G.lesson - 1];
    type(c, s, FIELD_W / 2, FIELD_H - 34, 21, { align: 'center', alpha: smooth((T - 3.4) * 2), shade: 1 });
  }
}

// ── Around the field ────────────────────────────────────────
let shownScore = 0;
function drawHud(c) {
  const b = G.boss, y = 42, line = 61, X0 = FIELD_X, X1 = FIELD_X + FIELD_W;
  shownScore = Math.abs(G.score - shownScore) < 2 || G.score < shownScore ? G.score : lerp(shownScore, G.score, 0.18);
  type(c, G.land.name, X0, y, 20, { alpha: 0.85 * (1 - naming()) * smooth(G.landT - 0.6) });
  // lives, right to left, and what they have earned
  const n = Math.max(G.lives, TUNE.startLives), touch = G.pointer === 'touch' ? 34 : 0;
  for (let i = 0; i < n; i++) { const x = X1 - 7 - touch - i * 17, on = i < G.lives; if (on) { c.globalCompositeOperation = 'lighter'; glow(c, x, y - 6, 15, '#ffb35c', 0.45); c.globalCompositeOperation = 'source-over'; } icon(c, 'flame', x, y - 6, 0.95, on ? '#ffd592' : 'rgba(255,241,216,0.18)'); }
  if (touch) { c.fillStyle = 'rgba(255,241,216,0.8)'; c.fillRect(X1 - 13, y - 13, 4, 14); c.fillRect(X1 - 5, y - 13, 4, 14); }
  if (G.score) type(c, count(shownScore), X1 - touch - n * 17 - 14, y, 20, { align: 'right', alpha: 0.85 });

  c.fillStyle = 'rgba(255,241,216,0.16)'; c.fillRect(X0, line, FIELD_W, 2);
  if (G.land.boss) {                            // the Warden's ground closes from both sides
    const hp = b ? b.hp : 0, w = FIELD_W * hp, col = b ? b.P.color : IVORY;
    if (b) type(c, 'The Warden', VIEW_W / 2, y, 24, { align: 'center', color: mix(col.startsWith('#') ? col : IVORY, IVORY, 0.4) });
    c.fillStyle = col; c.fillRect(VIEW_W / 2 - w / 2, line - 0.5, w, 3);
    return;
  }
  const f = G.grid.frac(), k = Math.min(1, f / TARGET), tip = X0 + FIELD_W * f, goal = X0 + FIELD_W * TARGET;
  type(c, `${Math.floor(f * 100)}%`, VIEW_W / 2, y, 28, { align: 'center' });
  const g = c.createLinearGradient(X0, 0, X1, 0); g.addColorStop(0, '#c98a4a'); g.addColorStop(TARGET, '#ffe2ae');
  c.fillStyle = g; c.fillRect(X0, line - 0.5, FIELD_W * f, 3);
  c.save(); c.globalCompositeOperation = 'lighter'; if (f > 0) glow(c, tip, line + 1, 14, GOLD, 0.8); c.restore();
  c.save(); c.translate(goal, line + 1); c.rotate(Math.PI / 4); c.fillStyle = k >= 1 ? IVORY : '#0b0d18'; c.strokeStyle = IVORY; c.lineWidth = 1.3; c.fillRect(-3.4, -3.4, 6.8, 6.8); c.strokeRect(-3.4, -3.4, 6.8, 6.8); c.restore();
}

function menu(c, x, y, align = 'left') {
  let sx = x;
  G.menu.items.forEach((it, i) => {
    const s = typeof it.label === 'function' ? it.label() : it.label, on = i === G.menu.sel;
    if (it.small) {                             // sound settings share one quiet row
      const w = small(c, s, sx, y + 8, { alpha: on ? 1 : 0.6, align: 'left' }); it.rect = [sx - 8, y - 12, w + 16, 30]; sx += w + 26; return;
    }
    const w = type(c, s, x, y, 27, { align, alpha: on ? 1 : 0.62 }), x0 = align === 'center' ? x - w / 2 : x;
    if (on) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, x0 - 17, y - 9, 15, '#ffb35c', 0.6); c.restore(); icon(c, 'flame', x0 - 17, y - 9, 0.95, '#ffd592'); }
    it.rect = [x0 - 30, y - 29, w + 46, 40]; y += 40;
  });
}
let pool = null;
function shadeCorner(c, a) {                    // a pool of dark for words to sit in
  if (!pool) {
    let g; [pool, g] = layer(200, 150); g.scale(0.25, 0.25);
    const f = g.createRadialGradient(60, 620, 40, 60, 620, 640); f.addColorStop(0, 'rgba(6,8,16,1)'); f.addColorStop(0.45, 'rgba(6,8,16,0.74)'); f.addColorStop(1, 'rgba(6,8,16,0)'); g.fillStyle = f; g.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  const was = c.globalAlpha; c.globalAlpha = was * a; c.drawImage(pool, 0, 0, VIEW_W, VIEW_H); c.globalAlpha = was;
}
function dim(c, a) { c.fillStyle = `rgba(6,8,16,${a})`; c.fillRect(-4, -4, VIEW_W + 8, VIEW_H + 8); }

const SCREENS = {
  title(c, t) {
    shadeCorner(c, 0.92);
    const n = G.menu.items.filter(i => !i.small).length, y = 548 - n * 40;
    type(c, 'Barrack', 60, y - 80, 92, { track: 1, shade: 0.8 });
    type(c, 'Nine lands have gone dark. Wall by wall, bring the light back.', 65, y - 48, 17, { font: SANS, alpha: 0.9 });
    menu(c, 65, y);
    if (Save.data.best) small(c, `Best ${count(Save.data.best)}`, VIEW_W - 40, 556, { align: 'right', alpha: 0.75 });
  },
  paused(c) { dim(c, 0.62); type(c, 'Paused', 60, 262, 58); menu(c, 63, 322); },
  clear(c, t) {
    const a = smooth((t - 1.1) / 0.7), T = G.tally; if (a <= 0) return;
    c.save(); c.globalAlpha *= a; shadeCorner(c, 0.85);
    type(c, G.land.name, 60, 500, 48);
    small(c, (G.land.boss ? ['The Warden has fallen', clockText(T.time)] : [`${Math.floor(T.frac * 100)}% reclaimed`, clockText(T.time)]).concat(T.bonus ? `+${count(T.bonus)}` : []).join('   ·   '), 62, 527, { alpha: 0.95 });
    if (t > 1.9) small(c, G.pointer === 'keys' ? 'Space to go on' : G.pointer === 'touch' ? 'Tap to go on' : 'Click to go on', 62, 560, { alpha: 0.45 + 0.25 * Math.sin(t * 2.5) });
    type(c, count(G.score), VIEW_W - 44, 527, 26, { align: 'right' });
    c.restore();
  },
  dying(c, t) { dim(c, 0.6 * smooth(t / 1.4)); },
  over(c, t) {
    dim(c, 0.6 + 0.12 * smooth(t));
    type(c, 'The dark holds', 60, 262, 58, { alpha: smooth(t * 2) });
    small(c, G.newBest ? `${count(G.score)}, your best yet` : `${count(G.score)}   ·   best ${count(Save.data.best)}`, 63, 292, { alpha: smooth(t * 2 - 0.4) });
    menu(c, 63, 354);
  },
  victory(c, t) {
    shadeCorner(c, 0.92);
    type(c, 'The light is back', 60, 440, 60, { alpha: smooth(t - 0.4) });
    small(c, G.newBest ? `${count(G.score)}, your best yet` : `${count(G.score)}   ·   best ${count(Save.data.best)}`, 63, 470, { alpha: smooth(t - 0.9) });
    menu(c, 63, 520);
  },
};

// The ending: every land you relit, one after another.
function gallery(c) {
  const hold = 4.2, n = LANDS.length, t = G.stateT / hold, i = Math.floor(t) % n, f = smooth((t % 1 - 0.75) / 0.25);
  const show = (k, a, u) => { if (!Paintings.has(k)) return; const z = 1.03 + u * 0.05; c.globalAlpha = a; c.drawImage(Paintings.images[k], FIELD_W * (1 - z) / 2, FIELD_H * (1 - z) / 2, FIELD_W * z, FIELD_H * z); };
  show(i, 1, t % 1 + (Math.floor(t) ? 0.25 : 0)); if (f > 0) show((i + 1) % n, f, t % 1 - 0.75); c.globalAlpha = 1;
}
