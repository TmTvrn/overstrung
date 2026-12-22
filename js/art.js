'use strict';
// ─────────────────────────────────────────────────────────────
//  Art: the nine paintings, the dark that covers them, the light
//  that uncovers them, and the creatures. Each land is one image
//  drawn two ways: lit, and dim and out of focus.
// ─────────────────────────────────────────────────────────────

function layer(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

// ── Paintings ───────────────────────────────────────────────
const Paintings = {
  images: LANDS.map(() => new Image()), fit: {},
  url: i => `assets/stage${i + 1}.webp`,
  // The first land loads first, then the rest together.
  load() {
    const get = i => new Promise(done => { const im = this.images[i]; im.onload = im.onerror = done; im.src = this.url(i); });
    return this.ready = get(0).then(() => Promise.all(LANDS.slice(1).map((_, k) => get(k + 1))));
  },
  has(i) { const im = this.images[i]; return im.complete && im.naturalWidth > 0; },
  // Both faces of the current land, resampled once to the size on screen.
  sized(i, W, H) {
    const key = `${i}|${W}`; if (this.fit.key === key) return this.fit;
    if (!this.has(i)) return null;
    const [day, d] = layer(W, H), [night, n] = layer(W, H); d.imageSmoothingQuality = n.imageSmoothingQuality = 'high';
    d.drawImage(this.images[i], 0, 0, W, H); n.drawImage(this.night(i), 0, 0, W, H);
    return this.fit = { key, day, night };
  },
  // The same painting at night: shapes you can almost make out.
  night(i) {
    const [tiny, t] = layer(72, 48); t.imageSmoothingQuality = 'high'; t.drawImage(this.images[i], 0, 0, 72, 48);
    const [c, g] = layer(384, 256); g.imageSmoothingQuality = 'high'; g.drawImage(tiny, 0, 0, 384, 256);
    g.globalAlpha = 0.35; g.drawImage(this.images[i], 0, 0, 384, 256);            // a trace of the real edges
    g.globalAlpha = 0.6; g.globalCompositeOperation = 'saturation'; g.fillStyle = '#777'; g.fillRect(0, 0, 384, 256);
    g.globalAlpha = 1; g.globalCompositeOperation = 'multiply'; g.fillStyle = '#4d5a86'; g.fillRect(0, 0, 384, 256);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(9,12,26,0.3)'; g.fillRect(0, 0, 384, 256);
    const v = g.createRadialGradient(192, 128, 60, 192, 128, 235); v.addColorStop(0, 'rgba(6,8,16,0)'); v.addColorStop(1, 'rgba(6,8,16,0.45)');
    g.fillStyle = v; g.fillRect(0, 0, 384, 256);
    return c;
  },
};
Paintings.load();

// ── Light ───────────────────────────────────────────────────
// One value per grid cell, scaled up smoothly, so light creeps across the
// painting with soft edges instead of flipping tiles. A second small map
// holds the warmth of ground that has only just been lit.
const Light = {
  mask: layer(COLS, ROWS), warm: layer(COLS, ROWS), cv: null, art: null, key: '', hot: null,
  was: new Uint8Array(COLS * ROWS), a: new ImageData(COLS, ROWS), b: new ImageData(COLS, ROWS),
  update() {
    const W = Math.round(FIELD_W * Math.min(2, viewScale)), H = Math.round(FIELD_H * Math.min(2, viewScale)), t = G.clock, art = this.art = Paintings.sized(G.painting, W, H);
    const key = `${G.painting}|${W}|${!!art}`, all = key !== this.key;
    if (all) { this.key = key; this.cv = layer(W, H); }
    if (!all && t > G.litUntil + 2 && G.landT > 1.7 && this.grid === G.grid.filled) { this.hot = null; return; }
    this.grid = G.grid.filled;
    const dirty = [COLS, ROWS, -1, -1], hot = [COLS, ROWS, -1, -1], grow = (r, x, y) => { r[0] = Math.min(r[0], x); r[1] = Math.min(r[1], y); r[2] = Math.max(r[2], x); r[3] = Math.max(r[3], y); };
    for (let i = 0; i < G.lightAt.length; i++) {
      const x = i % COLS, y = (i / COLS) | 0, w = t - G.glowAt[i];
      let k = smooth((t - G.lightAt[i]) / 0.4);
      // a new land is seen whole for a moment, then the dark closes in
      if (G.landT < 1.7) k = Math.max(k, 1 - smooth((G.landT - 0.45 - Math.hypot(x / COLS - 0.5, y / ROWS - 0.5) * 0.7) / 0.55));
      k = Math.round(k * 255); if (k !== this.was[i] || all) { this.was[i] = k; grow(dirty, x, y); }
      const h = w > 0 && w < 2 ? Math.min(1, w / 0.12) * Math.exp(-w * 3.2) * 200 : 0; if (h > 4) grow(hot, x, y);
      this.a.data[i * 4 + 3] = k;
      this.b.data[i * 4] = 255; this.b.data[i * 4 + 1] = 226; this.b.data[i * 4 + 2] = 178; this.b.data[i * 4 + 3] = h;
    }
    this.hot = hot[2] < 0 ? null : hot;
    if (this.hot) this.warm[1].putImageData(this.b, 0, 0);
    if (dirty[2] < 0) return;                   // nothing brightened: last frame still stands
    this.mask[1].putImageData(this.a, 0, 0);
    // only the part that changed is composed again
    const g = this.cv[1], z = W / COLS, r = [(dirty[0] - 1) * z, (dirty[1] - 1) * z, (dirty[2] - dirty[0] + 3) * z, (dirty[3] - dirty[1] + 3) * z].map(Math.round);
    g.save(); g.beginPath(); g.rect(...r); g.clip(); g.clearRect(...r);
    g.drawImage(this.mask[0], 0, 0, W, H); g.drawImage(this.mask[0], 0, 0, W, H);  // twice: firm inside, soft at the lip
    g.globalCompositeOperation = 'source-in';
    if (art) g.drawImage(art.day, 0, 0); else { g.fillStyle = '#4a4458'; g.fillRect(0, 0, W, H); }
    g.restore();
  },
  draw(c) {
    if (this.art) c.drawImage(this.art.night, 0, 0, FIELD_W, FIELD_H); else { c.fillStyle = '#0c0f1c'; c.fillRect(0, 0, FIELD_W, FIELD_H); }
    c.drawImage(this.cv[0], 0, 0, FIELD_W, FIELD_H);
    if (!this.hot) return;
    const [x0, y0, x1, y1] = this.hot;
    c.save(); c.beginPath(); c.rect((x0 - 1) * CELL, (y0 - 1) * CELL, (x1 - x0 + 3) * CELL, (y1 - y0 + 3) * CELL); c.clip();
    c.globalCompositeOperation = 'lighter'; c.drawImage(this.warm[0], 0, 0, FIELD_W, FIELD_H); c.restore();
  },
};

// ── Glow ────────────────────────────────────────────────────
const glows = {};
function glow(c, x, y, r, color, a = 1) {
  let s = glows[color];
  if (!s) {
    const [cv, g] = layer(64, 64), f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    // eased falloff, so no disc edge ever shows
    for (let i = 0; i <= 8; i++) { const [r0, g0, b0] = rgb(color); f.addColorStop(i / 8, `rgba(${r0},${g0},${b0},${(1 - i / 8) ** 2.4})`); }
    g.fillStyle = f; g.fillRect(0, 0, 64, 64); s = glows[color] = cv;
  }
  const was = c.globalAlpha; c.globalAlpha = was * a; c.drawImage(s, x - r, y - r, r * 2, r * 2); c.globalAlpha = was;
}
function rgb(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function mix(a, b, t) { const p = rgb(a), q = rgb(b); return `rgb(${p.map((v, i) => Math.round(lerp(v, q[i], t))).join(',')})`; }

// ── Creatures ───────────────────────────────────────────────
// One family: a soft body of light with dark eyes, told apart by outline as
// much as by colour. Drawn at the origin, `s` is the body radius.
const BODY = {
  drifter(c, s) { c.arc(0, 0, s, 0, TAU); },
  skitter(c, s, e) {                           // two long ears, laid back when it bolts
    const back = Math.atan2(-e.vy, -e.vx), open = e.dash > 0 ? 0.32 : 0.62 + Math.sin(e.t * 9) * 0.1, L = s * (e.dash > 0 ? 2.5 : 2);
    c.arc(0, 0, s * 0.92, 0, TAU);
    for (const k of [-1, 1]) {
      const a = back + k * open, x = Math.cos(a), y = Math.sin(a);
      const w = s * 0.5, m = L * 0.62;
      c.moveTo(y * w, -x * w); c.quadraticCurveTo(x * m + y * w, y * m - x * w, x * L, y * L); c.quadraticCurveTo(x * m - y * w, y * m + x * w, -y * w, x * w); c.closePath();
    }
  },
  splitter(c, s, e) {                          // two lobes that already want to part
    const a = e.t * 0.8, d = s * (0.62 + Math.sin(e.t * 4) * 0.08), x = Math.cos(a) * d, y = Math.sin(a) * d;
    c.arc(x, y, s * 0.78, 0, TAU); c.moveTo(-x + s * 0.78, -y); c.arc(-x, -y, s * 0.78, 0, TAU);
  },
  volatile(c, s, e) {                          // a coal with a restless edge
    const w = e.fuse >= 0 ? 0.3 : 0.2;
    for (let i = 0; i <= 42; i++) { const a = i / 42 * TAU, r = s * (1.06 + w * Math.sin(a * 7 + e.t * 5) + 0.08 * Math.sin(a * 3 - e.t * 7)); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  },
  seeker(c, s, e) {                            // a hood that points where it is going
    const a = Math.atan2(e.vy, e.vx), p = (r, b) => [Math.cos(a + b) * r, Math.sin(a + b) * r];
    c.moveTo(...p(s * 1.75, 0)); c.quadraticCurveTo(...p(s * 1.05, 0.8), ...p(s * 1.45, 2.35)); c.quadraticCurveTo(...p(s * 0.55, Math.PI), ...p(s * 1.45, -2.35)); c.quadraticCurveTo(...p(s * 1.05, -0.8), ...p(s * 1.75, 0));
  },
};

function eye(c, x, y, r, lx, ly, shut, brow) {
  c.fillStyle = '#1a1424'; c.beginPath(); c.ellipse(x + lx, y + ly, r, r * (shut ? 0.15 : 1.25), 0, 0, TAU); c.fill();
  if (!shut) { c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.arc(x + lx - r * 0.25, y + ly - r * 0.45, r * 0.36, 0, TAU); c.fill(); }
  if (brow) { c.strokeStyle = '#1a1424'; c.lineWidth = r * 0.8; c.beginPath(); c.moveTo(x + lx - r * 1.5, y + ly - r * (1.7 - brow * 0.7)); c.lineTo(x + lx + r * 1.5, y + ly - r * (1.7 + brow * 0.7)); c.stroke(); }
}

function drawCreature(c, e, scale = 1) {
  const col = ENEMY[e.type].color, s = 9.4 * scale * smooth(e.born / 0.4), T = e.trail, lit = e.fuse >= 0 && Math.floor(e.fuse * 9) % 2 === 0;
  c.save(); c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < T.length; i += 4) { const k = i / T.length; glow(c, T[i], T[i + 1], s * (0.9 + k), col, 0.1 + k * 0.16); }
  glow(c, e.x, e.y, s * (3.1 + Math.sin(e.t * 2.4) * 0.25) + (e.fuse >= 0 ? 8 : 0), col, 0.5);
  c.globalCompositeOperation = 'source-over';
  c.translate(e.x, e.y);
  if (e.bump > 0) { const q = Math.sin(e.bump * Math.PI) * 0.26, k = e.bumpAxis === 1 ? -1 : 1; c.scale(1 + q * k, 1 - q * k); }
  const f = c.createRadialGradient(-s * 0.25, -s * 0.35, s * 0.1, 0, 0, s * 1.7);
  f.addColorStop(0, lit ? '#ffffff' : mix(col, '#ffffff', 0.85)); f.addColorStop(0.5, lit ? '#fff3dc' : col); f.addColorStop(1, mix(col, '#2a1f4a', 0.45));
  c.fillStyle = f; c.beginPath(); BODY[e.type](c, s, e); c.fill();
  // eyes lead the way it is heading; now and then it blinks
  const v = Math.hypot(e.vx, e.vy) || 1, lx = e.vx / v * s * 0.26, ly = e.vy / v * s * 0.2, r = s * 0.17, shut = (e.t % 4.3) < 0.12;
  if (e.type === 'splitter') { const a = e.t * 0.8, x = Math.cos(a) * s * 0.62, y = Math.sin(a) * s * 0.62; eye(c, x, y, r * 1.1, lx * 0.7, ly, shut); eye(c, -x, -y, r * 1.1, lx * 0.7, ly, shut); }
  else if (e.type === 'seeker') eye(c, 0, 0, r * 1.7, lx * 0.6, ly * 0.6, shut);
  else for (const k of [-1, 1]) eye(c, k * s * 0.34, 0, r * (e.dash > 0 ? 1.35 : 1), lx, ly, shut, e.type === 'volatile' ? k * (e.fuse >= 0 ? -0.9 : 0.8) : 0);   // cross, until it is caught
  c.restore();
}

// What a lit Volatile is about to do: its reach, the time left, who goes with it.
function drawFuse(c, v) {
  const k = 1 - v.fuse / TUNE.fuse, R = TUNE.blast;
  c.save();
  const f = c.createRadialGradient(v.x, v.y, R * 0.2, v.x, v.y, R); f.addColorStop(0, 'rgba(255,90,60,0.04)'); f.addColorStop(1, `rgba(255,90,60,${0.16 + k * 0.2})`);
  c.fillStyle = f; c.beginPath(); c.arc(v.x, v.y, R, 0, TAU); c.fill();
  c.lineWidth = 4; c.strokeStyle = 'rgba(8,10,20,0.45)'; c.stroke(); c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,214,190,0.45)'; c.stroke();
  c.lineWidth = 3; c.strokeStyle = '#ffe6cf'; c.beginPath(); c.arc(v.x, v.y, R, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - k)); c.stroke();
  for (const e of G.enemies) if (e !== v && !e.dead && Math.hypot(e.x - v.x, e.y - v.y) < R + e.r) {
    c.lineWidth = 1.5; c.strokeStyle = DANGER; c.beginPath(); c.arc(e.x, e.y, 17 - k * 3, 0, TAU); c.stroke();
  }
  c.restore();
}

// ── The Warden: an eclipse that looks back ──────────────────
function drawWarden(c, b) {
  const col = b.P.color, wind = b.tele > 0 ? 1 - b.tele / b.volley.tele : 0, die = b.dying >= 0 ? b.dying / 1.9 : 0, r = b.r * (1 + b.recoil * 0.06 - die * 0.25), rough = b.phase * 0.5 + wind + die * 3;
  // where the next ring will go
  const ring = b.tele > 0 ? 0 : b.ringsLeft > 0 ? b.volley.rings - b.ringsLeft : -1;
  c.save();
  if (ring >= 0) {
    const near = b.tele > 0 ? wind : 1 - b.ringT / ENEMY.warden.ringGap;
    for (let i = 0; i < b.volley.n; i++) {
      const a = b.lane(ring, i), ca = Math.cos(a), sa = Math.sin(a);
      let d = b.r; while (d < 900 && !G.grid.get(Math.floor((b.x + ca * d) / CELL), Math.floor((b.y + sa * d) / CELL))) d += 6;
      const L = c.createLinearGradient(b.x, b.y, b.x + ca * d, b.y + sa * d), [R, Q, B] = rgb(col), al = 0.12 + near * 0.6;
      L.addColorStop(0, `rgba(${R},${Q},${B},${al})`); L.addColorStop(1, `rgba(${R},${Q},${B},${al * 0.35})`);
      c.strokeStyle = L; c.lineWidth = 1 + near * 1.6; c.beginPath(); c.moveTo(b.x + ca * (b.r + 5), b.y + sa * (b.r + 5)); c.lineTo(b.x + ca * d, b.y + sa * d); c.stroke();
    }
  }
  c.translate(b.x + (die ? rand(-3, 3) * die : 0), b.y + (die ? rand(-3, 3) * die : 0));
  c.globalCompositeOperation = 'lighter';
  glow(c, 0, 0, r * (3.6 + wind * 0.8 + die), col, 0.55 + wind * 0.25);
  // corona: long tongues of light, wilder with every phase, drawn in as it charges
  const [R, Q, B] = rgb(col), far = r * (1.75 + rough * 0.42);
  for (let l = 0; l < 3; l++) {                 // three sheets of flame sliding over each other
    const F = c.createRadialGradient(0, 0, r * 0.9, 0, 0, far); F.addColorStop(0, `rgba(${R},${Q},${B},0.6)`); F.addColorStop(0.3, `rgba(${R},${Q},${B},0.26)`); F.addColorStop(1, `rgba(${R},${Q},${B},0)`);
    c.fillStyle = F; c.beginPath();
    for (let i = 0; i <= 240; i++) {
      const a = i / 240 * TAU, w = b.t * (0.5 + rough * 0.7), n = 0.5 + 0.5 * Math.sin(a * (3 + l) + w * (l % 2 ? -0.6 : 0.5) + l * 2) * Math.sin(a * (7 + l * 4) - w * 0.9), m = Math.abs(Math.sin(a * (13 + l * 6) + w * (l % 2 ? 1.3 : -1.1)));
      const q = r + (far - r) * Math.max(0.1, n ** 1.4 * (0.45 + 0.75 * (1 - m) ** 2)) * (1 - wind * 0.4); c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    }
    c.fill();
  }
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#07060d'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
  c.lineWidth = 1.6 + b.hurt * 5; c.strokeStyle = b.hurt > 0 ? '#ffffff' : mix(col, '#ffffff', 0.45); c.stroke();
  // the wind-up fills like a held breath
  if (wind) { c.lineWidth = 3.5; c.strokeStyle = '#fff6ea'; c.beginPath(); c.arc(0, 0, r + 6, -Math.PI / 2, -Math.PI / 2 + TAU * wind); c.stroke(); }
  const look = Math.atan2(mid(G.cursor.cy) - b.y, mid(G.cursor.cx) - b.x), ex = Math.cos(look) * r * 0.16, ey = Math.sin(look) * r * 0.12;
  const open = (b.t % 5.1) < 0.14 && !die ? 0.08 : 0.5 + wind * 0.14 + (b.phase - 1) * 0.05 - die * 0.3, w = r * 0.72, h = r * Math.max(0.05, open);
  c.beginPath(); c.moveTo(-w, 0); c.quadraticCurveTo(0, -h * 1.7, w, 0); c.quadraticCurveTo(0, h * 1.7, -w, 0); c.save(); c.clip();
  const g = c.createRadialGradient(ex, ey, 1, ex, ey, r * 0.62); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, mix(col, '#ffffff', 0.3)); g.addColorStop(1, mix(col, '#07060d', 0.75));
  c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2);
  c.fillStyle = '#07060d'; c.beginPath(); c.ellipse(ex, ey, r * (0.09 + (1 - wind) * 0.05), r * 0.4, 0, 0, TAU); c.fill();
  c.restore(); c.restore();
}

// ── Gifts ───────────────────────────────────────────────────
const ICON = {
  swift(c) { for (const x of [-4, 1]) { c.moveTo(x, -4.5); c.lineTo(x + 4, 0); c.lineTo(x, 4.5); } c.stroke(); },
  hush(c) { c.arc(0, 0, 5, 0.6, TAU - 0.9); c.quadraticCurveTo(-1.6, 0.6, 5 * Math.cos(0.6), 5 * Math.sin(0.6)); c.fill(); },
  ward(c) { c.moveTo(-4.5, 5); c.lineTo(-4.5, -0.5); c.arc(0, -0.5, 4.5, Math.PI, 0); c.lineTo(4.5, 5); c.stroke(); },
  flame(c) { c.moveTo(0, -6.5); c.bezierCurveTo(2, -3, 4.6, -1.2, 4.6, 2); c.bezierCurveTo(4.6, 5, 2.4, 6.5, 0, 6.5); c.bezierCurveTo(-2.4, 6.5, -4.6, 5, -4.6, 2); c.bezierCurveTo(-4.6, 0, -2.6, -1, -2.2, -3); c.bezierCurveTo(-1.2, -2.4, -0.2, -3.6, 0, -6.5); c.fill(); },
};
function icon(c, kind, x, y, s, color) {
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = c.strokeStyle = color; c.lineWidth = 2; c.lineCap = c.lineJoin = 'round';
  c.beginPath(); ICON[kind](c); c.restore();
}
function drawGift(c, p) {
  const a = Math.min(1, p.t * 3) * (p.life < 3 ? 0.45 + 0.55 * Math.abs(Math.sin(p.life * 5)) : 1), y = p.y + Math.sin(p.t * 2.2) * 1.5;
  c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'lighter'; glow(c, p.x, y, 30, GOLD, 0.55); c.globalCompositeOperation = 'source-over';
  c.fillStyle = 'rgba(20,16,26,0.75)'; c.strokeStyle = GOLD; c.lineWidth = 1.5; c.beginPath(); c.arc(p.x, y, 11, 0, TAU); c.fill(); c.stroke();
  icon(c, p.kind, p.x, y, 1, IVORY); c.restore();
}
