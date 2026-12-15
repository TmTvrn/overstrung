'use strict';
// ─────────────────────────────────────────────────────────────
//  Scene: composes each frame. Draws the playfield (backdrop, live
//  grid, captured tiles, walls, cursor, enemies, boss, sparks) and
//  asks UI for the HUD and overlays and FX for particles and flashes.
// ─────────────────────────────────────────────────────────────

const SCENE_HUD_H = 66;
const SCENE = {
  ox: 0, oy: 0, bg: {}, fill: { known: new Uint8Array(COLS * ROWS) }, ghost: {}, scratch: null,
  edge: { gen: 0, key: '', path: null, open: [0, 0, 0, 0] },   // the territory border (from the grid's filled state) and the open field's bounds
  claim: { at: -99 },                           // the last capture time
  waves: [],                                    // reveal fronts in flight: { x, y, t0, v, end, path, rgb }
  popRgb: '255,255,255', mask: new Uint8Array(COLS * ROWS),
};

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

// ── field layers ─────────────────────────────────────────────
// The backdrop and the captured tiles live in device-resolution canvases
// blitted 1:1 each frame. Both are built when a level starts (not on its
// first frame), and captured tiles are added one by one as they are shown,
// so no frame ever pays for a full-field resample.
function sceneSize() { return [Math.round(FIELD_W * viewScale), Math.round(FIELD_H * viewScale)]; }
function sceneCanvas(L, W, H) {
  if (L.cv && L.cv.width === W && L.cv.height === H) return false;
  L.cv = document.createElement('canvas'); L.cv.width = W; L.cv.height = H; L.g = L.cv.getContext('2d'); L.src = null;
  return true;
}
function sceneBgSync() {
  const [W, H] = sceneSize(), L = SCENE.bg;
  sceneCanvas(L, W, H);
  if (L.src === G.bgLayer) return;
  L.g.setTransform(1, 0, 0, 1, 0, 0); L.g.clearRect(0, 0, W, H);
  L.g.imageSmoothingQuality = 'high'; L.g.drawImage(G.bgLayer, 0, 0, W, H);
  L.src = G.bgLayer;
}
// Each newly shown cell is drawn with the shared drawTile, mapped onto its
// own whole-pixel rectangle so neighbouring tiles meet without seams.
function sceneFillSync() {
  const [W, H] = sceneSize(), L = SCENE.fill, sh = G.shown, kn = L.known, g = (sceneCanvas(L, W, H), L.g);
  if (L.src !== G.reveal || L.layer !== G.fillLayer) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); kn.fill(0);
    L.src = G.reveal; L.layer = G.fillLayer;
  }
  const sx = W / FIELD_W, sy = H / FIELD_H;
  let n = 0;
  for (let i = 0; i < sh.length; i++) {
    if (sh[i] === kn[i]) continue;
    kn[i] = sh[i]; n++;
    const x = i % COLS, y = (i / COLS) | 0;
    const x0 = Math.round(x * CELL * sx), x1 = Math.round((x + 1) * CELL * sx), y0 = Math.round(y * CELL * sy), y1 = Math.round((y + 1) * CELL * sy);
    if (!sh[i]) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(x0, y0, x1 - x0, y1 - y0); continue; }
    const kx = (x1 - x0) / CELL, ky = (y1 - y0) / CELL;
    g.setTransform(kx, 0, 0, ky, x0 - x * CELL * kx, y0 - y * CELL * ky);
    drawTile(g, G.reveal, x, y, x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1, G.hue);
  }
  return n;
}
function sceneBlit(c, L) { c.save(); c.setTransform(1, 0, 0, 1, SCENE.ox, SCENE.oy); c.drawImage(L.cv, 0, 0); c.restore(); }

// Rasterise canvases now (a snapshot flushes their queued drawing), then
// drop the snapshots again so later drawing needs no copy.
function sceneFlush(...srcs) {
  const s = SCENE.scratch || (SCENE.scratch = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d'));
  for (const src of srcs) s.drawImage(src, 0, 0, 1, 1, 0, 0, 1, 1);
  s.clearRect(0, 0, 1, 1);
}
// Level start: build both layers and touch the backdrop painting now, so
// its decode and rasterisation happen at load rather than mid-play.
Bus.on('levelStart', () => {
  SCENE.edge.gen++; SCENE.claim.at = -99; SCENE.waves.length = 0; SCENE.popRgb = sceneTintRgb(80);
  if (typeof viewScale === 'undefined' || !G.bgLayer || !G.reveal) return;
  sceneBgSync(); sceneFillSync(); sceneGhostSync();
  sceneFlush(G.reveal, SCENE.bg.cv, SCENE.fill.cv, SCENE.ghost.cv);
});
// A capture's land is claimed at once (the dimmed painting) and revealed by
// a front that rides the tile schedule outward from the sealing wall (cells
// show at d / 900 s, never later than 0.6 s).
Bus.on('capture', ev => {
  SCENE.claim.at = G.clock; SCENE.popRgb = sceneTintRgb(80);
  if (Array.isArray(ev.region) && ev.region.length) sceneWave(ev.x, ev.y, 900, 0.6, ev.region, sceneTintRgb(74));
});
// The Warden's kill reveals all that is left at 1100 px/s from where it died.
Bus.on('bossDefeated', ({ x, y }) => {
  const g = G.grid.c, cells = [];
  for (let yy = 1; yy < ROWS - 1; yy++) for (let xx = 1; xx < COLS - 1; xx++) if (!g[yy * COLS + xx]) cells.push(yy * COLS + xx);
  SCENE.popRgb = '255,150,215';
  if (cells.length) sceneWave(x, y, 1100, 0.55, cells, '255,110,196');
});
function sceneTintRgb(l) { return FX.rgb(`hsl(${((G.hue | 0) + 160) % 360},100%,${l}%)`); }
// A reveal front over a set of cells, clipped to them (rows merged into runs).
function sceneWave(x, y, v, end, cells, rgb) {
  const m = SCENE.mask, path = new Path2D();
  m.fill(0);
  for (const i of cells) m[i] = 1;
  for (let yy = 0; yy < ROWS; yy++) {
    let run = -1;
    for (let xx = 0; xx <= COLS; xx++) {
      const on = xx < COLS && m[yy * COLS + xx];
      if (on && run < 0) run = xx;
      else if (!on && run >= 0) { path.rect(run * CELL, yy * CELL, (xx - run) * CELL, CELL); run = -1; }
    }
  }
  SCENE.waves.push({ x, y, t0: G.clock, v, end, path, rgb });
  if (SCENE.waves.length > 4) SCENE.waves.shift();
}
// Every simulation tick (from FX.update): tiles revealed since the last
// tick are drawn and rasterised right away, so a frame never has to catch
// up on a whole capture's worth of tiles at once.
function sceneTick() {
  if (G.state === 'title' || !G.reveal || !SCENE.fill.cv || typeof viewScale === 'undefined') return;
  if (sceneFillSync()) sceneFlush(SCENE.fill.cv);
}

// The player's aim (cursor, preview) only shows while they can act on it:
// not in menus, overlays or the boss kill sequence.
function sceneAiming() {
  return G.state === 'play' && !(G.boss && G.boss.dying >= 0) && !(G.clearAt > 0);
}

// Layers, bottom to top: the ground (backdrop, the Warden's light, the live
// grid, captured art, claimed land), the kill's darkening, reveal light,
// the territory border; then sparks, the Warden over them, the player's
// guides, pickups and the swarm over all of those; then FX; then floating
// texts, the top layer of the field (only the reticle sits above them).
function renderField(c) {
  const t = G.clock, aim = sceneAiming(), L = FX.lightOf(), dim = FX.killDim();
  sceneBgSync(); sceneBlit(c, SCENE.bg);
  if (L) sceneArenaLight(c, L);         // the Warden lights its arena (captured art covers it)
  FX.drawGrid(c);                       // open space only: claimed cells skip it
  sceneFillSync(); sceneBlit(c, SCENE.fill);
  sceneClaimed(c);                      // taken but not yet revealed: the painting, dimmed
  if (dim > 0.003) sceneKillDim(c, dim);
  scenePops(c);                         // reveal light: always under every blast
  sceneFronts(c);
  FX.drawFieldFlash(c);
  if (L) sceneVignette(c, L);
  sceneEdges(c, t);
  if (G.stasis > 0) sceneStasis(c, t);

  // the Warden over its own sparks; its additive aura and lanes never tint the swarm
  sceneSparks(c);
  if (G.boss) drawWarden(c, G.boss, t, G.cursor);
  if (aim) renderCursorPreview(c, t);
  renderArms(c, t);
  for (const p of G.pickups) drawPickup(c, p, t);
  for (const e of G.enemies) drawEnemy(c, e, t, { showBlast: true });
  FX.drawWorld(c);
  FX.drawTexts(c);
  if (aim) renderCursor(c, t);
}

// Reveal light. Freshly shown cells flare in the capture colour and cool
// within 0.06 s, filled (never outlined, so no tile lattice is left
// behind) and under every blast.
const POP_BANDS = [[0.03, 0.13], [0.06, 0.05]];   // [age limit, glow]
function scenePops(c) {
  const ps = G.pops;
  if (!ps.length) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let b = 0, lo = 0; b < POP_BANDS.length; lo = POP_BANDS[b++][0]) {
    const hi = POP_BANDS[b][0];
    let any = false;
    c.beginPath();
    for (const p of ps) if (p.t >= lo && p.t < hi) { c.rect(p.x * CELL, p.y * CELL, CELL, CELL); any = true; }
    if (any) { c.fillStyle = `rgba(${SCENE.popRgb},${POP_BANDS[b][1]})`; c.fill(); }
  }
  c.restore();
}
// The leading edge of each reveal: a bright additive arc in the capture
// colour with a white-hot rim, riding the tile schedule and clipped to the
// land being revealed, so it sweeps the painting open and nothing else.
function sceneFronts(c) {
  const ws = SCENE.waves;
  if (!ws.length) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const w of ws) {
    const t = G.clock - w.t0, R = w.v * Math.min(t, w.end), a = t <= w.end ? Math.min(1, t / 0.04) : 1 - (t - w.end) / 0.12;
    if (a <= 0 || R < 3) continue;
    // a crisp rim on the front, its light thrown ahead onto the claimed
    // (still dim) land; little behind it, where the art is already bright
    const r0 = Math.max(0, R - 10), r1 = R + 34, k = (R - r0) / (r1 - r0);
    const g = c.createRadialGradient(w.x, w.y, r0, w.x, w.y, r1);
    g.addColorStop(0, `rgba(${w.rgb},0)`); g.addColorStop(k * 0.6, `rgba(${w.rgb},${(0.22 * a).toFixed(3)})`);
    g.addColorStop(k, `rgba(255,255,255,${(0.62 * a).toFixed(3)})`); g.addColorStop(k + 0.08, `rgba(${w.rgb},${(0.42 * a).toFixed(3)})`);
    g.addColorStop(k + 0.35, `rgba(${w.rgb},${(0.15 * a).toFixed(3)})`); g.addColorStop(1, `rgba(${w.rgb},0)`);
    c.save();
    c.clip(w.path);
    c.strokeStyle = g; c.lineWidth = r1 - r0;
    c.beginPath(); c.arc(w.x, w.y, (r0 + r1) / 2, 0, 7); c.stroke();
    c.restore();
  }
  c.restore();
  if (ws.some(w => G.clock - w.t0 > w.end + 0.12)) SCENE.waves = ws.filter(w => G.clock - w.t0 <= w.end + 0.12);
}

// The border between claimed and open ground, traced from the grid itself
// (not from revealed tiles), so it jumps to a new wall on the frame the
// capture happens. Runs are merged into long segments. A steady line.
function sceneEdgePath() {
  const E = SCENE.edge, key = E.gen + ':' + G.grid.filled;
  if (E.key === key && E.path) return E.path;
  const g = G.grid.c, p = new Path2D(), o = E.open;
  o[0] = o[1] = 1e9; o[2] = o[3] = -1e9;
  for (let i = 0; i < g.length; i++) if (!g[i]) {
    const x = (i % COLS) * CELL, y = ((i / COLS) | 0) * CELL;
    if (x < o[0]) o[0] = x; if (y < o[1]) o[1] = y; if (x + CELL > o[2]) o[2] = x + CELL; if (y + CELL > o[3]) o[3] = y + CELL;
  }
  for (let y = 1; y < ROWS; y++) {
    let run = -1;
    for (let x = 0; x <= COLS; x++) {
      const on = x < COLS && g[(y - 1) * COLS + x] !== g[y * COLS + x];
      if (on && run < 0) run = x;
      else if (!on && run >= 0) { p.moveTo(run * CELL, y * CELL); p.lineTo(x * CELL, y * CELL); run = -1; }
    }
  }
  for (let x = 1; x < COLS; x++) {
    let run = -1;
    for (let y = 0; y <= ROWS; y++) {
      const on = y < ROWS && g[y * COLS + x - 1] !== g[y * COLS + x];
      if (on && run < 0) run = y;
      else if (!on && run >= 0) { p.moveTo(x * CELL, run * CELL); p.lineTo(x * CELL, y * CELL); run = -1; }
    }
  }
  E.key = key; E.path = p;
  return p;
}
function sceneEdges(c, t) {
  const path = sceneEdgePath(), h = ((G.hue | 0) + 160) % 360;
  c.save();
  c.lineJoin = 'round'; c.lineCap = 'square';
  c.strokeStyle = 'rgba(2,3,10,0.55)'; c.lineWidth = 4; c.stroke(path);
  c.globalCompositeOperation = 'lighter';
  c.strokeStyle = `hsla(${h},85%,60%,${0.16 + 0.03 * Math.sin(t * 3)})`; c.lineWidth = 6; c.stroke(path);
  c.globalCompositeOperation = 'source-over';
  c.strokeStyle = `hsl(${h},90%,78%)`; c.lineWidth = 1.6; c.stroke(path);
  c.restore();
}

// Claimed but not yet revealed: the land reads as taken on the capture
// frame, as the painting itself at partial strength (muted and dimmed),
// with a brief flare in the capture colour. The reveal then brings each
// tile up to full brightness behind its leading edge.
// The ghost is half the field's device resolution: a soft, slightly out of
// focus painting (the reveal snaps it sharp), and a quarter of the cost to
// build at level start.
const SCENE_GHOST_A = 0.46;
function sceneGhostSync() {
  const [FW, FH] = sceneSize(), W = Math.ceil(FW / 2), H = Math.ceil(FH / 2), L = SCENE.ghost;
  if (sceneCanvas(L, W, H) || L.vs !== viewScale) L.pat = null;
  if (L.src !== G.reveal) {
    const g = L.g;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, W, H);
    g.imageSmoothingQuality = 'high'; g.drawImage(G.reveal, 0, 0, W, H);
    g.globalCompositeOperation = 'saturation'; g.globalAlpha = 0.4; g.fillStyle = '#808080'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = 'rgba(4,6,18,0.14)'; g.fillRect(0, 0, W, H);
    L.src = G.reveal; L.pat = null;   // a pattern holds a snapshot: make a fresh one
  }
  if (!L.pat) {
    L.pat = ctx.createPattern(L.cv, 'no-repeat'); L.vs = viewScale;
    L.pat.setTransform(new DOMMatrix([FIELD_W / W, 0, 0, FIELD_H / H, 0, 0]));
  }
  return L.pat;
}
function sceneClaimed(c) {
  if (!G.pending.length) return;
  const g = G.grid.c, sh = G.shown, path = new Path2D();
  let any = false;
  for (let y = 1; y < ROWS - 1; y++) {
    let run = -1;
    for (let x = 1; x < COLS; x++) {
      const i = y * COLS + x, on = x < COLS - 1 && g[i] && !sh[i];
      if (on && run < 0) run = x;
      else if (!on && run >= 0) { path.rect(run * CELL, y * CELL, (x - run) * CELL, CELL); run = -1; any = true; }
    }
  }
  if (!any) return;
  const f = clamp(1 - (G.clock - SCENE.claim.at) / 0.3, 0, 1);
  c.save();
  c.globalAlpha = SCENE_GHOST_A; c.fillStyle = sceneGhostSync(); c.fill(path);
  if (f > 0) {
    c.globalAlpha = 1; c.globalCompositeOperation = 'lighter';
    c.fillStyle = `rgba(${SCENE.popRgb},${(0.14 * f * f).toFixed(3)})`; c.fill(path);
  }
  c.restore();
}

// The Warden's kill: the ground steps back into a dark, cool, colourless
// shade under the burst (figure and ground), then the painting returns.
function sceneKillDim(c, k) {
  c.save();
  c.globalCompositeOperation = 'saturation'; c.globalAlpha = Math.min(1, k * 1.05);
  c.fillStyle = '#808080'; c.fillRect(0, 0, FIELD_W, FIELD_H);
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  c.fillStyle = `rgba(5,9,34,${(0.66 * k).toFixed(3)})`; c.fillRect(0, 0, FIELD_W, FIELD_H);
  c.restore();
}

// The Warden's presence on its arena: light, not a disc. A soft pool in its
// phase colour with a bright heart and a long falloff (no edge anywhere),
// under the grid and the captured art, which swells and beats with a
// wind-up's charge; while it charges, motes of light stream in onto it.
const SCENE_LIGHT_S = [0, 0.03, 0.06, 0.1, 0.15, 0.2, 0.27, 0.35, 0.45, 0.56, 0.68, 0.8, 0.9, 1];
const SCENE_LIGHT_F = SCENE_LIGHT_S.map(s => 1 / (1 + (s / 0.15) ** 2) * (1 - s) ** 1.6);
function sceneArenaLight(c, L) {
  const R = L.R, a = L.I, W = R * 1.55, o = (sceneEdgePath(), SCENE.edge.open);
  const x0 = Math.max(o[0], L.x - W), y0 = Math.max(o[1], L.y - W), x1 = Math.min(o[2], L.x + W), y1 = Math.min(o[3], L.y + W);
  if (x1 <= x0 || y1 <= y0) return;   // captured art would cover all of it
  c.save();
  c.globalCompositeOperation = 'lighter';
  // a hotter phase burns redder, not brighter: its ground stays dark so the
  // Warden and its red lanes keep their contrast
  const g = c.createRadialGradient(L.x, L.y, 0, L.x, L.y, W), pk = (L.ph >= 3 ? 0.2 : 0.28) * a;
  for (let i = 0; i < SCENE_LIGHT_S.length; i++) g.addColorStop(SCENE_LIGHT_S[i], `rgba(${L.rgb},${(pk * SCENE_LIGHT_F[i]).toFixed(4)})`);
  c.fillStyle = g; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  if (L.tp > 0) sceneCharge(c, L);
  c.restore();
}
// Charge: tapered streaks of light drawn in from the arena onto the
// Warden, quickening as they near it, more and brighter as the wind-up
// completes. Under every sprite.
function sceneCharge(c, L) {
  const T = G.clock, rIn = 40, rOut = 70 + L.R * 0.42, n = Math.round(8 + 10 * L.tp);
  for (let pass = 0; pass < 2; pass++) {
    c.fillStyle = pass ? 'rgb(255,226,242)' : `rgb(${L.rgb})`;
    for (let j = 0; j < n; j++) {
      const u = (T * (0.9 + 0.8 * L.tp) + j * 0.618) % 1, th = j * 2.39996 + 0.2 * Math.sin(T * 0.6 + j);
      const e = u * u, r = lerp(rOut, rIn, e), len = 10 + 34 * e, w = (pass ? 0.9 : 2.6) * (0.6 + 0.6 * e);
      const al = L.tp * Math.sin(Math.PI * Math.min(1, u * 1.1)) * (pass ? 0.7 : 0.3);
      if (al <= 0.01) continue;
      const ux = Math.cos(th), uy = Math.sin(th), hx = L.x + ux * r, hy = L.y + uy * r;
      c.globalAlpha = al;
      c.beginPath();
      c.moveTo(hx + ux * len, hy + uy * len); c.lineTo(hx - uy * w, hy + ux * w); c.lineTo(hx - ux * w, hy - uy * w); c.lineTo(hx + uy * w, hy - ux * w);
      c.closePath(); c.fill();
    }
  }
  c.globalAlpha = 1;
}
// A subtle vignette that frames the arena and leans toward the Warden.
function sceneVignette(c, L) {
  const cx = lerp(FIELD_W / 2, L.x, 0.35), cy = lerp(FIELD_H / 2, L.y, 0.35);
  const g = c.createRadialGradient(cx, cy, FIELD_H * 0.38, cx, cy, FIELD_W * 0.72);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(2,0,6,${(0.42 + 0.1 * L.tp).toFixed(3)})`);
  c.save(); c.fillStyle = g; c.fillRect(0, 0, FIELD_W, FIELD_H); c.restore();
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

// Sparks: each one drags a short glowing comet tail along its true path
// (never longer than the distance it has flown), so a volley in flight reads
// as projectiles with headings, nothing like the dashed lanes of a wind-up.
// Pink glow, dark rim and a white-hot core on the head.
function sceneSparks(c) {
  const ss = G.sparks;
  if (!ss.length) return;
  const gs = FX.glowSprite('#ff3d9e');
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const s of ss) {
    const v = Math.hypot(s.vx, s.vy) || 1, ux = s.vx / v, uy = s.vy / v;
    const L = Math.min(58, 8 + v * (s.t || 0)), tx = s.x - ux * L, ty = s.y - uy * L;
    const g = c.createLinearGradient(tx, ty, s.x, s.y);
    g.addColorStop(0, 'rgba(255,20,130,0)'); g.addColorStop(0.5, 'rgba(255,50,160,0.3)'); g.addColorStop(1, 'rgba(255,120,200,0.85)');
    c.fillStyle = g;
    // a fresh spark's tail grows in, so a ring just fired doesn't bloom over the rim
    const k = Math.min(1, 0.35 + (s.t || 0) * 5);
    for (const [w, a] of [[s.r * 1.75, 0.4], [s.r * 1.0, 1]]) {
      c.globalAlpha = a * k;
      c.beginPath(); c.moveTo(tx, ty); c.lineTo(s.x - uy * w, s.y + ux * w); c.lineTo(s.x + ux * w * 0.6, s.y + uy * w * 0.6); c.lineTo(s.x + uy * w, s.y - ux * w); c.closePath(); c.fill();
    }
    c.globalAlpha = 0.85;
    c.drawImage(gs, s.x - s.r * 4.5, s.y - s.r * 4.5, s.r * 9, s.r * 9);
    c.globalAlpha = 1;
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
  // merge overlaps, so no stretch is hatched twice
  out.sort((p, q) => p[0] - q[0]);
  const m = [];
  for (const sp of out) { const l = m[m.length - 1]; if (l && sp[0] <= l[1]) l[1] = Math.max(l[1], sp[1]); else m.push(sp); }
  return m;
}

// Danger along a guide: thin slanted hatch ticks that blink, outlined dark,
// a warning that can never be mistaken for a built wall. Amber, so it never
// reads as one of the Warden's red/pink lanes.
const SCENE_HATCH = 7;
function sceneHatch(c, x0, y0, ux, uy, spans, on) {
  const nx = -uy, ny = ux;
  c.beginPath();
  for (const [a, b] of spans) {
    for (let s = Math.ceil(a / SCENE_HATCH) * SCENE_HATCH; s <= b; s += SCENE_HATCH) {
      const px = x0 + ux * s, py = y0 + uy * s;
      c.moveTo(px - ux * 2.5 - nx * 5, py - uy * 2.5 - ny * 5); c.lineTo(px + ux * 2.5 + nx * 5, py + uy * 2.5 + ny * 5);
    }
  }
  c.lineCap = 'butt';
  c.globalAlpha = on ? 0.75 : 0.35; c.strokeStyle = '#000000'; c.lineWidth = 3.6; c.stroke();
  c.globalAlpha = on ? 1 : 0.5; c.strokeStyle = on ? '#ffc21a' : '#fff0b0'; c.lineWidth = 1.8; c.stroke();
  c.globalAlpha = 1;
}
const sceneBlink = t => Math.floor(t * 7) % 2 === 0;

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

// A dashed guide from (x0,y0) to (x1,y1), hatched over its danger stretches.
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
  if (spans.length) sceneHatch(c, x0, y0, ux, uy, spans, sceneBlink(t));
  c.restore();
  return spans.some(([, b]) => b >= L - 1);
}
// End-cap colour: blinking amber when danger reaches the stopping wall.
const sceneCapCol = (hot, col, t) => hot ? (sceneBlink(t) ? '#ffc21a' : '#fff0b0') : col;

function renderArms(c, t) {
  for (const a of G.arms) {
    if (a.dead || a.done) continue;
    // the guide runs from the tip to the wall the arm will stop at
    const n = previewExtent(a.ox, a.oy, a.dx, a.dy), [tx, ty] = a.tip();
    const ex = (a.ox + 0.5 + a.dx * (n + 0.5)) * CELL, ey = (a.oy + 0.5 + a.dy * (n + 0.5)) * CELL;
    const col = a.fast ? '#ffc27a' : '#e4fbff';
    const hot = sceneGuide(c, tx, ty, ex, ey, col, 0.95, 70, t);
    sceneCap(c, ex, ey, a.dx, a.dy, sceneCapCol(hot, col, t));
  }
  for (const a of G.arms) if (!a.dead && !a.done) sceneBeam(c, a, t);
}

// A growing arm as an energy beam: coloured glow, white-hot core, pulses
// running out to the tip and crackle where it is still being built.
function sceneBeam(c, a, t) {
  const [x0, y0, x1, y1] = a.rect();
  const danger = armDanger(a), blink = danger && Math.floor(t * 14) % 2;
  const col = blink ? '255,196,26' : a.fast ? '255,150,50' : '90,215,255';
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
  const [tx, ty] = a.tip(), tc = blink ? '#ffb000' : a.fast ? '#ff9a3c' : '#6fe4ff';
  c.drawImage(FX.glowSprite(tc), tx - 26, ty - 26, 52, 52);
  c.drawImage(FX.glowSprite('#ffffff'), tx - 9, ty - 9, 18, 18);
  c.drawImage(FX.glowSprite(tc), ox - 14, oy - 14, 28, 28);
  if (danger) { c.globalAlpha = 0.5 + 0.4 * blink; c.drawImage(FX.glowSprite('#ffb000'), tx - 36, ty - 36, 72, 72); c.globalAlpha = 1; }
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
  sceneCap(c, ax, ay, -dx, -dy, sceneCapCol(hotA, col, t));
  sceneCap(c, bx, by, dx, dy, sceneCapCol(hotB, col, t));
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
