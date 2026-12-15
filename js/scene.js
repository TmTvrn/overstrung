'use strict';
// ─────────────────────────────────────────────────────────────
//  Scene: composes each frame. Draws the playfield (backdrop, live
//  grid, captured tiles, walls, cursor, enemies, boss, sparks) and
//  asks UI for the HUD and overlays and FX for particles and flashes.
// ─────────────────────────────────────────────────────────────

const SCENE_HUD_H = 66;
const SCENE = { ox: 0, oy: 0, bg: {}, fill: {} };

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
  // shake and blasts may spill past the field, but never over the HUD
  c.beginPath(); c.rect(0, SCENE_HUD_H, VIEW_W, VIEW_H - SCENE_HUD_H); c.clip();
  const s = FX.shake * 0.5, sx = s ? fxRand(-s, s) : 0, sy = s ? fxRand(-s, s) : 0;
  // the field origin snaps to a device pixel so the cached layers blit 1:1
  SCENE.ox = Math.round((FIELD_X + sx) * viewScale); SCENE.oy = Math.round((FIELD_Y + sy) * viewScale);
  c.setTransform(viewScale, 0, 0, viewScale, SCENE.ox, SCENE.oy);
  renderField(c);
  c.restore();

  FX.drawFlash(c);
  UI.drawOverlay(c);
}

// Device-resolution copy of a supersampled field layer, rebuilt only when
// the layer or its key changes: a 1:1 blit is far cheaper than resampling
// both full-field layers every frame.
function sceneLayer(c, slot, src, key) {
  const W = Math.round(FIELD_W * viewScale), H = Math.round(FIELD_H * viewScale), L = SCENE[slot];
  if (!L.cv || L.cv.width !== W || L.cv.height !== H) { L.cv = document.createElement('canvas'); L.cv.width = W; L.cv.height = H; L.src = null; }
  if (L.src !== src || L.key !== key) {
    const g = L.cv.getContext('2d');
    g.clearRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, W, H);
    L.src = src; L.key = key;
  }
  c.save(); c.setTransform(1, 0, 0, 1, SCENE.ox, SCENE.oy); c.drawImage(L.cv, 0, 0); c.restore();
}

function renderField(c) {
  const t = G.clock;
  let shown = 0;
  for (let i = 0; i < G.shown.length; i++) shown += G.shown[i];   // new tiles are drawn only when a cell is shown
  sceneLayer(c, 'bg', G.bgLayer, 0);
  FX.drawGrid(c);                       // captured tiles cover it, so it lives in open space only
  sceneLayer(c, 'fill', G.fillLayer, shown);
  scenePops(c);
  sceneEdges(c, t);
  if (G.stasis > 0) sceneStasis(c, t);

  if (G.state === 'play' || G.state === 'paused') renderCursorPreview(c, t);
  renderArms(c, t);
  for (const p of G.pickups) drawPickup(c, p, t);
  for (const e of G.enemies) drawEnemy(c, e, t, { showBlast: true });
  if (G.boss) drawWarden(c, G.boss, t, G.cursor);
  sceneSparks(c);
  FX.drawWorld(c);
  FX.drawTexts(c);
  if (G.state === 'play' || G.state === 'paused') renderCursor(c, t);
}

// Freshly captured cells flash: a white-hot tile frame that cools through
// the stage hue over a light wash, so the painting shows through the wave.
const POP_STYLE = { hue: -1, fill: [], line: [] };
function scenePops(c) {
  const ps = G.pops;
  if (!ps.length) return;
  if (POP_STYLE.hue !== G.hue) {
    const h = G.hue | 0;
    POP_STYLE.hue = G.hue;
    POP_STYLE.fill = Array.from({ length: 6 }, (_, b) => `hsla(${h},100%,${Math.round(96 - 30 * b / 5)}%,${(0.5 * (1 - b / 6) ** 2).toFixed(3)})`);
    POP_STYLE.line = Array.from({ length: 6 }, (_, b) => `hsla(${h},100%,${Math.round(100 - 22 * b / 5)}%,${(1 - b / 6).toFixed(3)})`);
  }
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.lineWidth = 1.5;
  for (let b = 0; b < 6; b++) {
    c.beginPath();
    let any = false;
    for (const p of ps) if (Math.min(5, (p.t / 0.35 * 6) | 0) === b) { c.rect(p.x * CELL + 1, p.y * CELL + 1, CELL - 2, CELL - 2); any = true; }
    if (!any) continue;
    c.fillStyle = POP_STYLE.fill[b]; c.fill();
    if (b < 3) { c.strokeStyle = POP_STYLE.line[b]; c.stroke(); }   // the frame only while white-hot
  }
  c.restore();
}

// The border between captured and open ground.
function sceneEdges(c, t) {
  if (G.edgeDirty) G.buildEdges();
  const h = ((G.hue | 0) + 160) % 360;
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.strokeStyle = `hsla(${h},90%,62%,${0.2 + 0.05 * Math.sin(t * 3)})`; c.lineWidth = 6; c.stroke(G.edgePath);
  c.globalCompositeOperation = 'source-over';
  c.strokeStyle = `hsl(${h},100%,82%)`; c.lineWidth = 1.5; c.stroke(G.edgePath);
  c.restore();
}

// Stasis: the field frosts over: a cold tint, frosted edges and a sheen
// drifting down it (the grid itself turns icy in FX.drawGrid).
function sceneStasis(c, t) {
  const k = Math.min(1, G.stasis / 0.5), E = CELL * 4;
  c.save();
  c.fillStyle = `rgba(110,200,255,${(0.08 + 0.025 * Math.sin(t * 6)) * k})`; c.fillRect(0, 0, FIELD_W, FIELD_H);
  c.globalCompositeOperation = 'lighter';
  const edge = (x0, y0, x1, y1, x, y, w, h) => {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `rgba(150,225,255,${0.16 * k})`); g.addColorStop(1, 'rgba(150,225,255,0)');
    c.fillStyle = g; c.fillRect(x, y, w, h);
  };
  edge(CELL, 0, CELL + E, 0, CELL, CELL, E, FIELD_H - CELL * 2);
  edge(FIELD_W - CELL, 0, FIELD_W - CELL - E, 0, FIELD_W - CELL - E, CELL, E, FIELD_H - CELL * 2);
  edge(0, CELL, 0, CELL + E, CELL, CELL, FIELD_W - CELL * 2, E);
  edge(0, FIELD_H - CELL, 0, FIELD_H - CELL - E, CELL, FIELD_H - CELL - E, FIELD_W - CELL * 2, E);
  const y = ((t * 90) % (FIELD_H + 160)) - 80, g = c.createLinearGradient(0, y - 60, 0, y + 60);
  g.addColorStop(0, 'rgba(150,225,255,0)'); g.addColorStop(0.5, `rgba(150,225,255,${0.1 * k})`); g.addColorStop(1, 'rgba(150,225,255,0)');
  c.fillStyle = g; c.fillRect(0, y - 60, FIELD_W, 120);
  c.strokeStyle = `rgba(160,230,255,${(0.4 + 0.15 * Math.sin(t * 5)) * k})`; c.lineWidth = 2;
  c.strokeRect(CELL + 1, CELL + 1, FIELD_W - CELL * 2 - 2, FIELD_H - CELL * 2 - 2);
  c.restore();
}

// Sparks: velocity-aligned streak, pink glow, dark rim and a white-hot core,
// so they read as projectiles over dark field and bright painting alike.
function sceneSparks(c) {
  const ss = G.sparks;
  if (!ss.length) return;
  const gs = FX.glowSprite('#ff3d9e');
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.lineCap = 'round';
  for (const s of ss) {
    const v = Math.hypot(s.vx, s.vy) || 1, L = 30, tx = s.x - s.vx / v * L, ty = s.y - s.vy / v * L;
    const g = c.createLinearGradient(tx, ty, s.x, s.y);
    g.addColorStop(0, 'rgba(255,30,140,0)'); g.addColorStop(0.7, 'rgba(255,70,170,0.55)'); g.addColorStop(1, 'rgba(255,190,230,0.95)');
    c.strokeStyle = g; c.lineWidth = s.r * 1.7;
    c.beginPath(); c.moveTo(tx, ty); c.lineTo(s.x, s.y); c.stroke();
    c.drawImage(gs, s.x - s.r * 5, s.y - s.r * 5, s.r * 10, s.r * 10);
  }
  c.globalCompositeOperation = 'source-over';
  const disc = (col, k) => { c.fillStyle = col; c.beginPath(); for (const s of ss) { c.moveTo(s.x + s.r * k, s.y); c.arc(s.x, s.y, s.r * k, 0, 7); } c.fill(); };
  disc('rgba(45,0,26,0.85)', 1.45);
  disc('#ff4fb0', 1.05);
  disc('#ffffff', 0.62);
  c.restore();
}

function armDanger(a) {
  const [x0, y0, x1, y1] = a.rect();
  for (const h of G.hostiles()) if (circleRect(h.x, h.y, h.r + CELL * 2, x0, y0, x1, y1)) return true;
  return false;
}

// Stretches of the segment (as [from, to] distances along it) that a
// hostile or spark is within `pad` of: where a wall there would be hit.
function sceneDanger(x0, y0, x1, y1, pad) {
  const L = Math.hypot(x1 - x0, y1 - y0), out = [];
  if (L < 1) return out;
  const ux = (x1 - x0) / L, uy = (y1 - y0) / L;
  const test = (hx, hy, r) => {
    const s = (hx - x0) * ux + (hy - y0) * uy, d = Math.abs((hx - x0) * uy - (hy - y0) * ux), reach = r + pad;
    if (d >= reach || s < -reach || s > L + reach) return;
    const half = Math.sqrt(reach * reach - d * d);
    out.push([Math.max(0, s - half), Math.min(L, s + half)]);
  };
  for (const h of G.hostiles()) test(h.x, h.y, h.r);
  for (const s of G.sparks) if (!s.dead) test(s.x, s.y, s.r);
  return out;
}

function sceneLine(c, x0, y0, x1, y1) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }

// Where a wall will stop: a bar across the path at the wall face and a
// chevron pointing into it, outlined dark so it reads on any ground.
function sceneCap(c, x, y, dx, dy, col) {
  const px = -dy, py = dx;
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round';
  const shape = () => {
    c.beginPath();
    c.moveTo(x + px * 8, y + py * 8); c.lineTo(x - px * 8, y - py * 8);
    const bx = x - dx * 9, by = y - dy * 9;
    c.moveTo(bx - dx * 4 + px * 5, by - dy * 4 + py * 5); c.lineTo(bx, by); c.lineTo(bx - dx * 4 - px * 5, by - dy * 4 - py * 5);
  };
  shape(); c.strokeStyle = 'rgba(0,0,0,0.75)'; c.lineWidth = 5; c.stroke();
  shape(); c.strokeStyle = col; c.lineWidth = 2.2; c.stroke();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = 0.7; c.drawImage(FX.glowSprite(col), x - 14, y - 14, 28, 28);
  c.restore();
}

// A dashed guide from (x0,y0) to (x1,y1), red over its danger stretches.
function sceneGuide(c, x0, y0, x1, y1, col, alpha, flow, t) {
  const L = Math.hypot(x1 - x0, y1 - y0);
  if (L < 1) return false;
  const ux = (x1 - x0) / L, uy = (y1 - y0) / L, spans = sceneDanger(x0, y0, x1, y1, CELL * 2);
  c.save();
  c.lineCap = 'butt';
  c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 5; sceneLine(c, x0, y0, x1, y1);
  c.setLineDash([7, 6]); c.lineDashOffset = -t * flow;
  c.globalAlpha = alpha; c.strokeStyle = col; c.lineWidth = 2.2; sceneLine(c, x0, y0, x1, y1);
  c.setLineDash([]);
  if (spans.length) {
    const blink = 0.75 + 0.25 * Math.sin(t * 22);
    c.globalAlpha = 1;
    for (const [a, b] of spans) {
      const ax = x0 + ux * a, ay = y0 + uy * a, bx = x0 + ux * b, by = y0 + uy * b;
      c.strokeStyle = `rgba(255,40,70,${0.35 * blink})`; c.lineWidth = 8; sceneLine(c, ax, ay, bx, by);
      c.strokeStyle = `rgba(255,80,100,${blink})`; c.lineWidth = 3; sceneLine(c, ax, ay, bx, by);
    }
  }
  c.restore();
  return spans.some(([, b]) => b >= L - 1);
}

function renderArms(c, t) {
  for (const a of G.arms) {
    if (a.dead || a.done) continue;
    // the guide runs from the tip to the wall the arm will stop at
    const n = previewExtent(a.ox, a.oy, a.dx, a.dy), [tx, ty] = a.tip();
    const ex = (a.ox + 0.5 + a.dx * (n + 0.5)) * CELL, ey = (a.oy + 0.5 + a.dy * (n + 0.5)) * CELL;
    const col = a.fast ? '#ffc27a' : '#e4fbff';
    const hot = sceneGuide(c, tx, ty, ex, ey, col, 0.95, 70, t);
    sceneCap(c, ex, ey, a.dx, a.dy, hot ? '#ff4a5e' : col);
  }
  for (const a of G.arms) if (!a.dead && !a.done) sceneBeam(c, a, t);
}

// A growing arm as an energy beam: coloured glow, white-hot core, pulses
// running out to the tip and crackle where it is still being built.
function sceneBeam(c, a, t) {
  const [x0, y0, x1, y1] = a.rect();
  const danger = armDanger(a), blink = danger && Math.floor(t * 14) % 2;
  const col = blink ? '255,60,80' : a.fast ? '255,150,50' : '90,215,255';
  const horiz = !!a.dx, mid = horiz ? (y0 + y1) / 2 : (x0 + x1) / 2, W = CELL * 1.15;
  const fl = 0.9 + 0.1 * Math.sin(t * 50);
  c.save();
  c.globalCompositeOperation = 'lighter';
  const g = horiz ? c.createLinearGradient(0, mid - W, 0, mid + W) : c.createLinearGradient(mid - W, 0, mid + W, 0);
  g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(0.28, `rgba(${col},${0.22 * fl})`); g.addColorStop(0.4, `rgba(${col},${0.8 * fl})`);
  g.addColorStop(0.5, `rgba(255,255,255,${fl})`); g.addColorStop(0.6, `rgba(${col},${0.8 * fl})`); g.addColorStop(0.72, `rgba(${col},${0.22 * fl})`); g.addColorStop(1, `rgba(${col},0)`);
  c.fillStyle = g;
  if (horiz) c.fillRect(x0, mid - W, x1 - x0, W * 2); else c.fillRect(mid - W, y0, W * 2, y1 - y0);
  // energy pulses travelling from the origin to the tip
  const ox = (a.ox + 0.5) * CELL, oy = (a.oy + 0.5) * CELL, len = a.extent();
  c.fillStyle = 'rgba(255,255,255,0.7)';
  for (let s = (t * 260) % 22; s < len; s += 22) {
    const px = ox + a.dx * s, py = oy + a.dy * s;
    if (horiz) c.fillRect(px - 3, mid - 2.5, 6, 5); else c.fillRect(mid - 2.5, py - 3, 5, 6);
  }
  const [tx, ty] = a.tip(), tc = blink ? '#ff3a50' : a.fast ? '#ff9a3c' : '#6fe4ff';
  c.drawImage(FX.glowSprite(tc), tx - 26, ty - 26, 52, 52);
  c.drawImage(FX.glowSprite('#ffffff'), tx - 9, ty - 9, 18, 18);
  c.drawImage(FX.glowSprite(tc), ox - 14, oy - 14, 28, 28);
  if (danger) { c.globalAlpha = 0.5 + 0.4 * blink; c.drawImage(FX.glowSprite('#ff2a40'), tx - 36, ty - 36, 72, 72); c.globalAlpha = 1; }
  // crackle: short jagged bolts flickering off the tip
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath();
  for (let b = 0; b < 3; b++) {
    let px = tx, py = ty; c.moveTo(px, py);
    for (let s = 0; s < 3; s++) {
      const f = fxRand(1, 6), l = fxRand(-6, 6);
      px += a.dx * f + (horiz ? 0 : l); py += a.dy * f + (horiz ? l : 0);
      c.lineTo(px, py);
    }
  }
  c.strokeStyle = `rgba(${col},0.6)`; c.lineWidth = 3; c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 1.1; c.stroke();
  c.restore();
}

function previewExtent(cx, cy, dx, dy) {
  let n = 0;
  while (!G.grid.get(cx + dx * (n + 1), cy + dy * (n + 1))) n++;
  return n;
}

// Where a wall fired now would go: dashes flowing out from the cursor to
// both stopping walls, end caps on each, red where something is in the way.
function renderCursorPreview(c, t) {
  if (G.arms.length) return;
  const { cx, cy, orient } = G.cursor;
  if (G.grid.get(cx, cy)) return;
  const [dx, dy] = orient === 'h' ? [1, 0] : [0, 1];
  const a = previewExtent(cx, cy, -dx, -dy), b = previewExtent(cx, cy, dx, dy);
  const x = (cx + 0.5) * CELL, y = (cy + 0.5) * CELL;
  const ax = x - dx * (a + 0.5) * CELL, ay = y - dy * (a + 0.5) * CELL, bx = x + dx * (b + 0.5) * CELL, by = y + dy * (b + 0.5) * CELL;
  const col = G.overdrive > 0 ? '#ffc27a' : '#d8f7ff';
  const hotA = sceneGuide(c, x, y, ax, ay, col, 0.8, 40, t), hotB = sceneGuide(c, x, y, bx, by, col, 0.8, 40, t);
  sceneCap(c, ax, ay, -dx, -dy, hotA ? '#ff4a5e' : col);
  sceneCap(c, bx, by, dx, dy, hotB ? '#ff4a5e' : col);
}

// High-contrast reticle: dark outline under a white (cyan-glowing) core,
// corner brackets that breathe, and the wall axis with arrowheads.
function renderCursor(c, t) {
  const { cx, cy, orient } = G.cursor;
  const x = (cx + 0.5) * CELL, y = (cy + 0.5) * CELL;
  const blocked = !!G.grid.get(cx, cy), busy = G.arms.length > 0;
  const col = blocked ? '#ff4a5e' : G.overdrive > 0 ? '#ffd2a0' : '#ffffff';
  const aura = blocked ? '#ff2a40' : G.overdrive > 0 ? '#ff9a3c' : '#3fe0ff';
  const pulse = 0.5 + 0.5 * Math.sin(t * 6), h = CELL / 2 + 3 + pulse * 1.5, A = h + 11;
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = (busy ? 0.25 : 0.45) + 0.2 * pulse;
  c.drawImage(FX.glowSprite(aura), x - 26, y - 26, 52, 52);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  c.translate(x, y);
  if (orient === 'v') c.rotate(Math.PI / 2);
  c.lineCap = 'round'; c.lineJoin = 'round';
  const strokes = () => {
    c.beginPath();
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      c.moveTo(sx * h, sy * (h - 5)); c.lineTo(sx * h, sy * h); c.lineTo(sx * (h - 5), sy * h);
    }
    c.moveTo(-A + 4, 0); c.lineTo(-h - 2, 0); c.moveTo(h + 2, 0); c.lineTo(A - 4, 0);
    if (blocked) { c.moveTo(-4, -4); c.lineTo(4, 4); c.moveTo(4, -4); c.lineTo(-4, 4); }
  };
  const heads = () => { c.beginPath(); for (const s of [-1, 1]) { c.moveTo(s * (A + 3), 0); c.lineTo(s * (A - 5), -5); c.lineTo(s * (A - 5), 5); c.closePath(); } };
  strokes(); c.strokeStyle = 'rgba(0,0,0,0.8)'; c.lineWidth = 5; c.stroke();
  heads(); c.fillStyle = 'rgba(0,0,0,0.8)'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.8)'; c.stroke();
  strokes(); c.strokeStyle = col; c.lineWidth = 2; c.stroke();
  heads(); c.fillStyle = col; c.fill();
  if (!blocked) {
    c.fillStyle = 'rgba(0,0,0,0.8)'; c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill();
    c.fillStyle = aura; c.beginPath(); c.arc(0, 0, 1.8, 0, 7); c.fill();
  }
  c.restore();
  if (G.shield) {
    c.save();
    c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 4; c.beginPath(); c.arc(x, y, A + 9, 0, 7); c.stroke();
    c.strokeStyle = `rgba(141,255,180,${0.6 + 0.3 * Math.sin(t * 5)})`; c.lineWidth = 1.8; c.stroke();
    c.restore();
  }
}
