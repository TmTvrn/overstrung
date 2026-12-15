'use strict';
// ─────────────────────────────────────────────────────────────
//  Scene: composes each frame. Draws the playfield (backdrop,
//  captured tiles, walls, cursor, enemies, boss, sparks) and asks
//  UI for the HUD and overlays and FX for particles and flashes.
// ─────────────────────────────────────────────────────────────

function render() {
  const c = ctx;
  const cur = G.state === 'play' ? 'none' : 'default';
  if (canvas.style.cursor !== cur) canvas.style.cursor = cur;
  c.setTransform(viewScale, 0, 0, viewScale, 0, 0);
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.setLineDash([]);
  c.fillStyle = '#04050d'; c.fillRect(0, 0, VIEW_W, VIEW_H);
  if (G.state === 'title') { UI.drawTitle(c); return; }

  UI.drawHUD(c);
  c.save();
  const sx = FX.shake ? rand(-FX.shake, FX.shake) * 0.5 : 0, sy = FX.shake ? rand(-FX.shake, FX.shake) * 0.5 : 0;
  c.translate(FIELD_X + sx, FIELD_Y + sy);
  renderField(c);
  c.restore();

  FX.drawFlash(c);
  UI.drawOverlay(c);
}

function renderField(c) {
  const t = G.clock;
  c.drawImage(G.bgLayer, 0, 0, FIELD_W, FIELD_H);
  c.drawImage(G.fillLayer, 0, 0, FIELD_W, FIELD_H);
  // pop-in highlight on freshly captured cells
  c.globalCompositeOperation = 'lighter';
  for (const p of G.pops) {
    const k = 1 - p.t / 0.35;
    c.fillStyle = `rgba(200,240,255,${k * 0.55})`;
    const s = CELL * (0.6 + 0.4 * (1 - k));
    c.fillRect(p.x * CELL + (CELL - s) / 2, p.y * CELL + (CELL - s) / 2, s, s);
  }
  c.globalCompositeOperation = 'source-over';
  if (G.edgeDirty) G.buildEdges();
  c.save();
  c.strokeStyle = `hsla(${(G.hue + 160) % 360},90%,70%,0.25)`; c.lineWidth = 5; c.stroke(G.edgePath);
  c.strokeStyle = `hsl(${(G.hue + 160) % 360},100%,80%)`; c.lineWidth = 1.5; c.stroke(G.edgePath);
  c.restore();

  // stasis tint
  if (G.stasis > 0) { c.fillStyle = `rgba(110,200,255,${0.06 + 0.03 * Math.sin(t * 6)})`; c.fillRect(0, 0, FIELD_W, FIELD_H); }

  if (G.state === 'play' || G.state === 'intro' || G.state === 'paused') renderCursorPreview(c, t);
  renderArms(c, t);
  for (const p of G.pickups) drawPickup(c, p, t);
  for (const e of G.enemies) drawEnemy(c, e, t, { showBlast: true });
  if (G.boss) drawWarden(c, G.boss, t, G.cursor);
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const s of G.sparks) { glow(c, s.x, s.y, 12, '#ff4fa8', 0.6); c.fillStyle = '#ffe0f0'; c.beginPath(); c.arc(s.x, s.y, s.r * 0.7, 0, 7); c.fill(); }
  c.restore();
  FX.drawWorld(c);
  FX.drawTexts(c);
  if (G.state === 'play' || G.state === 'paused') renderCursor(c, t);
}

function armDanger(a) {
  const [x0, y0, x1, y1] = a.rect();
  for (const h of G.hostiles()) if (circleRect(h.x, h.y, h.r + CELL * 2, x0, y0, x1, y1)) return true;
  return false;
}

function renderArms(c, t) {
  for (const a of G.arms) {
    if (a.dead || a.done) continue;
    const [x0, y0, x1, y1] = a.rect();
    const danger = armDanger(a) && Math.floor(t * 14) % 2;
    const col = a.fast ? '#ffb15c' : danger ? '#ff6a7a' : '#bff4ff';
    const th = CELL * 0.62;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = a.fast ? 'rgba(255,150,60,0.25)' : 'rgba(120,220,255,0.22)';
    if (a.dx) c.fillRect(x0, (y0 + y1) / 2 - th, x1 - x0, th * 2); else c.fillRect((x0 + x1) / 2 - th, y0, th * 2, y1 - y0);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = col;
    if (a.dx) c.fillRect(x0, (y0 + y1) / 2 - th / 2, x1 - x0, th); else c.fillRect((x0 + x1) / 2 - th / 2, y0, th, y1 - y0);
    // energy stripes
    c.fillStyle = 'rgba(0,40,80,0.35)';
    const off = (t * 60) % 8;
    if (a.dx) for (let x = x0 - 8 + off; x < x1; x += 8) c.fillRect(Math.max(x0, x), (y0 + y1) / 2 - th / 2, 2, th);
    else for (let y = y0 - 8 + off; y < y1; y += 8) c.fillRect((x0 + x1) / 2 - th / 2, Math.max(y0, y), th, 2);
    const [tx, ty] = a.tip();
    c.globalCompositeOperation = 'lighter';
    glow(c, tx, ty, 14, a.fast ? '#ff9a3c' : '#7fe8ff', 0.9);
    c.restore();
  }
}

function previewExtent(cx, cy, dx, dy) {
  let n = 0;
  while (!G.grid.get(cx + dx * (n + 1), cy + dy * (n + 1))) n++;
  return n;
}

function renderCursorPreview(c, t) {
  if (G.arms.length) return;
  const { cx, cy, orient } = G.cursor;
  if (G.grid.get(cx, cy)) return;
  const [dx, dy] = orient === 'h' ? [1, 0] : [0, 1];
  const a = previewExtent(cx, cy, -dx, -dy), b = previewExtent(cx, cy, dx, dy);
  c.save();
  c.strokeStyle = 'rgba(191,244,255,0.28)'; c.lineWidth = 2; c.setLineDash([4, 5]); c.lineDashOffset = -t * 20;
  const x = (cx + 0.5) * CELL, y = (cy + 0.5) * CELL;
  c.beginPath();
  c.moveTo(x - dx * (a + 0.5) * CELL, y - dy * (a + 0.5) * CELL);
  c.lineTo(x + dx * (b + 0.5) * CELL, y + dy * (b + 0.5) * CELL);
  c.stroke();
  c.restore();
}

function renderCursor(c, t) {
  const { cx, cy, orient } = G.cursor;
  const x = (cx + 0.5) * CELL, y = (cy + 0.5) * CELL;
  const blocked = G.grid.get(cx, cy) || G.arms.length;
  const col = blocked ? 'rgba(255,110,120,0.9)' : G.overdrive > 0 ? '#ffb15c' : '#ffffff';
  c.save(); c.translate(x, y);
  if (orient === 'v') c.rotate(Math.PI / 2);
  c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 2; c.lineCap = 'round';
  const L = 13;
  c.beginPath(); c.moveTo(-L, 0); c.lineTo(L, 0); c.stroke();
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * (L + 4), 0); c.lineTo(s * (L - 3), -5); c.lineTo(s * (L - 3), 5); c.closePath(); c.fill(); }
  c.restore();
  c.save();
  c.strokeStyle = col; c.lineWidth = 1;
  c.strokeRect(cx * CELL + 0.5, cy * CELL + 0.5, CELL - 1, CELL - 1);
  if (G.shield) { c.strokeStyle = `rgba(141,255,180,${0.5 + 0.3 * Math.sin(t * 5)})`; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 20, 0, 7); c.stroke(); }
  c.restore();
}
