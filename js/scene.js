'use strict';
// ─────────────────────────────────────────────────────────────
//  Scene: composes each frame. Draws the playfield (backdrop, live
//  grid, captured tiles, walls, cursor, enemies, boss, sparks) and
//  asks UI for the HUD and overlays and FX for particles and flashes.
// ─────────────────────────────────────────────────────────────

const SCENE_HUD_H = 66;
const SCENE = {
  ox: 0, oy: 0, bg: {}, fill: { known: new Uint8Array(COLS * ROWS) }, scratch: null,
  edge: { gen: 0, key: '', path: null, open: [0, 0, 0, 0] },   // the territory border (from the grid's filled state) and the open field's bounds
  claim: { key: '', pat: null, at: -99 },       // the "claimed" texture and the last capture time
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
  SCENE.edge.gen++; SCENE.claim.at = -99;
  if (typeof viewScale === 'undefined' || !G.bgLayer || !G.reveal) return;
  sceneBgSync(); sceneFillSync(); sceneClaimPattern();
  sceneFlush(G.reveal, SCENE.bg.cv, SCENE.fill.cv);
});
Bus.on('capture', () => { SCENE.claim.at = G.clock; });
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

function renderField(c) {
  const t = G.clock, aim = sceneAiming(), L = FX.lightOf();
  sceneBgSync(); sceneBlit(c, SCENE.bg);
  if (L) sceneArenaLight(c, L);         // the Warden lights its arena (captured art covers it)
  FX.drawGrid(c);                       // open space only: claimed cells skip it
  sceneFillSync(); sceneBlit(c, SCENE.fill);
  sceneClaimed(c);                      // taken but not yet revealed: claimed at once
  scenePops(c);
  FX.drawFieldFlash(c);
  if (L) sceneVignette(c, L);
  sceneEdges(c, t);
  if (G.stasis > 0) sceneStasis(c, t);

  // the Warden first: its additive aura and lanes must never tint the swarm
  if (G.boss) drawWarden(c, G.boss, t, G.cursor);
  if (aim) renderCursorPreview(c, t);
  renderArms(c, t);
  for (const p of G.pickups) drawPickup(c, p, t);
  for (const e of G.enemies) drawEnemy(c, e, t, { showBlast: true });
  sceneSparks(c);
  FX.drawWorld(c);
  FX.drawTexts(c);
  if (aim) renderCursor(c, t);
}

// Freshly captured cells: a thin bright tile frame on the reveal's leading
// edge (cells shown in the last ~30 ms, about two cells deep) that cools to
// nothing by 0.07 s over the lightest of washes, so the painting shows
// straight through right behind the front (whose border line leads it).
const POP_STYLE = { hue: -1, fill: [], line: [] };
const POP_BANDS = [[0.03, 0.1, 0.6], [0.07, 0.035, 0.18]];   // [age limit, wash, frame]
function scenePops(c) {
  const ps = G.pops;
  if (!ps.length) return;
  const h = ((G.hue | 0) + 160) % 360;   // the captured-border tint
  if (POP_STYLE.hue !== h) {
    POP_STYLE.hue = h;
    POP_STYLE.fill = POP_BANDS.map(b => `hsla(${h},100%,86%,${b[1]})`);
    POP_STYLE.line = POP_BANDS.map(b => `hsla(${h},100%,90%,${b[2]})`);
  }
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.lineWidth = 1.1;
  for (let b = 0, lo = 0; b < POP_BANDS.length; lo = POP_BANDS[b++][0]) {
    const hi = POP_BANDS[b][0];
    c.beginPath();
    let any = false;
    for (const p of ps) if (p.t >= lo && p.t < hi) { c.rect(p.x * CELL + 1, p.y * CELL + 1, CELL - 2, CELL - 2); any = true; }
    if (!any) continue;
    if (POP_BANDS[b][1]) { c.fillStyle = POP_STYLE.fill[b]; c.fill(); }
    c.strokeStyle = POP_STYLE.line[b]; c.stroke();
  }
  c.restore();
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

// Claimed but not yet revealed: on the capture frame every newly taken cell
// gets the claim treatment (a wash in the capture tint under a fine diagonal
// hatch and a faint cell lattice), unlike both the open field and the art.
// It flares as the capture lands, then holds until the reveal wave paints
// the art over it, cell by cell.
function sceneClaimPattern() {
  const h = ((G.hue | 0) + 160) % 360, vs = viewScale, key = h + ':' + vs, C = SCENE.claim;
  if (C.key === key && C.pat) return C.pat;
  const N = Math.max(8, Math.round(CELL * vs)), cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d');
  g.strokeStyle = `hsla(${h},100%,70%,0.7)`; g.lineWidth = Math.max(1, vs * 0.9); g.lineCap = 'square';
  g.beginPath();
  for (let k = -N; k <= N; k += N / 3) { g.moveTo(k, N); g.lineTo(k + N, 0); }
  g.stroke();
  g.strokeStyle = `hsla(${h},100%,82%,0.3)`; g.lineWidth = 1; g.strokeRect(0.5, 0.5, N - 1, N - 1);
  C.pat = ctx.createPattern(cv, 'repeat');
  C.pat.setTransform(new DOMMatrix([CELL / N, 0, 0, CELL / N, 0, 0]));
  C.key = key;
  return C.pat;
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
  const h = ((G.hue | 0) + 160) % 360, f = clamp(1 - (G.clock - SCENE.claim.at) / 0.32, 0, 1);
  c.save();
  c.fillStyle = 'rgba(3,4,12,0.62)'; c.fill(path);                    // the open-field grid goes quiet
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = `hsla(${h},100%,50%,${(0.05 + 0.2 * f * f).toFixed(3)})`; c.fill(path);
  c.globalAlpha = 0.6 + 0.4 * f; c.fillStyle = sceneClaimPattern(); c.fill(path);
  c.restore();
}

// The Warden's presence on its arena: a soft pool of light in its phase
// colour around it (under the grid and the captured art), which swells and
// beats with a wind-up's charge, plus rings of light that gather in onto
// it as the charge completes.
function sceneArenaLight(c, L) {
  const R = L.R, a = L.I, W = R * 1.55, o = (sceneEdgePath(), SCENE.edge.open);
  const x0 = Math.max(o[0], L.x - W), y0 = Math.max(o[1], L.y - W), x1 = Math.min(o[2], L.x + W), y1 = Math.min(o[3], L.y + W);
  if (x1 <= x0 || y1 <= y0) return;   // captured art would cover all of it
  c.save();
  c.globalCompositeOperation = 'lighter';
  // a bright pool around it with a long faint tail that tints the arena,
  // filled only where the field is still open
  const g = c.createRadialGradient(L.x, L.y, 0, L.x, L.y, W);
  g.addColorStop(0, `rgba(${L.rgb},${(0.3 * a).toFixed(3)})`);
  g.addColorStop(0.2, `rgba(${L.rgb},${(0.15 * a).toFixed(3)})`);
  g.addColorStop(0.43, `rgba(${L.rgb},${(0.06 * a).toFixed(3)})`);
  g.addColorStop(0.72, `rgba(${L.rgb},${(0.026 * a).toFixed(3)})`);
  g.addColorStop(1, `rgba(${L.rgb},0)`);
  c.fillStyle = g; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  if (L.tp > 0) {
    // rings of light drawn in from the arena onto the Warden, quicker and
    // brighter as the charge completes
    for (let j = 0; j < 3; j++) {
      const u = (L.tp * 2.2 + j / 3) % 1, rr = lerp(R * 0.9, 34, u ** 0.9), bw = 6 + 12 * (1 - u);
      const ra = (0.16 + 0.34 * L.tp) * Math.sin(Math.PI * u);
      const rg = c.createRadialGradient(L.x, L.y, Math.max(0, rr - bw), L.x, L.y, rr + 1.5);
      rg.addColorStop(0, `rgba(${L.rgb},0)`); rg.addColorStop(0.65, `rgba(${L.rgb},${(ra * 0.3).toFixed(3)})`);
      rg.addColorStop(0.92, `rgba(${L.rgb},${ra.toFixed(3)})`); rg.addColorStop(1, `rgba(${L.rgb},0)`);
      c.strokeStyle = rg; c.lineWidth = bw + 1.5;
      c.beginPath(); c.arc(L.x, L.y, rr - bw / 2 + 0.75, 0, 7); c.stroke();
    }
  }
  c.restore();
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
