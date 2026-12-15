'use strict';
// ─────────────────────────────────────────────────────────────
//  FX: particles, shockwaves, region sweeps, the reactive background
//  grid, floating text, screen shake and flash. The rules emit events
//  on the Bus; this module turns them into juice. Nothing here changes
//  the outcome of the game.
// ─────────────────────────────────────────────────────────────

// FX has its own random stream. Effects must never consume Math.random:
// the rules use it and QA seeds it, so an extra spark would change the game.
let fxSeed = 0x51f15e;
function fxRand(a = 0, b = 1) {
  fxSeed = fxSeed + 0x6D2B79F5 | 0;
  let t = Math.imul(fxSeed ^ fxSeed >>> 15, 1 | fxSeed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return a + ((t ^ t >>> 14) >>> 0) / 4294967296 * (b - a);
}

const FX = {
  particles: [], rings: [], texts: [], outlines: [], blooms: [], beams: [],
  fires: [], zones: [], walls: [], fieldFlash: null,
  shake: 0, flash: 0, flash0: 1, flashDecay: 1, flashColor: '#ff2040', flashTo: '#ff2040', flashPow: 1, flashCap: 0.3,
  MAX_PARTICLES: 1100, HARD_CAP: 1500, MAX_TEXTS: 24,
  FLASH_MAX: 0.3,     // a full-screen flash never covers more than this: the art must survive the peak
  BLOOM_BUDGET: 1.1,  // summed bloom strength per frame; more than this is scaled down
  throeT: 0, gridDimV: 1,
  kill: null,         // the Warden's defeat: { x, y, r, t } while its climax plays

  // Reactive grid: a spring lattice with one node per cell corner. Nodes
  // hold a displacement from rest; neighbours pull on each other (so kicks
  // travel as ripples) and a weak anchor pulls each node home.
  GX: COLS + 1, GY: ROWS + 1,
  gdx: new Float32Array((COLS + 1) * (ROWS + 1)), gdy: new Float32Array((COLS + 1) * (ROWS + 1)),
  gvx: new Float32Array((COLS + 1) * (ROWS + 1)), gvy: new Float32Array((COLS + 1) * (ROWS + 1)),
  gen: new Float32Array((COLS + 1) * (ROWS + 1)), gacc: 0,
  gex: new Float32Array((COLS + 1) * (ROWS + 1)), gey: new Float32Array((COLS + 1) * (ROWS + 1)),
  known: new Uint8Array(COLS * ROWS), mask: new Uint8Array(COLS * ROWS),

  reset() {
    this.particles = []; this.rings = []; this.texts = []; this.outlines = []; this.blooms = []; this.beams = [];
    this.fires = []; this.zones = []; this.walls = []; this.fieldFlash = null; this.kill = null;
    this.gdx.fill(0); this.gdy.fill(0); this.gvx.fill(0); this.gvy.fill(0);
    this.syncKnown();
  },

  // ── colour helpers ──────────────────────────────────────
  _rgb: new Map(), _glow: new Map(),
  mctx() { return this._m || (this._m = document.createElement('canvas').getContext('2d')); },
  // Any CSS colour -> 'r,g,b', via the canvas colour parser (cached).
  rgb(col) {
    let v = this._rgb.get(col);
    if (v === undefined) {
      const m = this.mctx(); m.fillStyle = '#fff'; m.fillStyle = col;
      const s = m.fillStyle;
      if (s[0] === '#') { const n = parseInt(s.slice(1), 16); v = `${n >> 16},${(n >> 8) & 255},${n & 255}`; }
      else { const p = s.match(/[\d.]+/g) || [255, 255, 255]; v = `${p[0]},${p[1]},${p[2]}`; }
      if (this._rgb.size > 256) this._rgb.clear();
      this._rgb.set(col, v);
    }
    return v;
  },
  // Cached soft radial glow, drawn additively with drawImage (no per-frame gradients).
  glowSprite(col) {
    let s = this._glow.get(col);
    if (!s) {
      s = document.createElement('canvas'); s.width = s.height = 64;
      const g = s.getContext('2d'), c = this.rgb(col), grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, `rgba(${c},1)`); grd.addColorStop(0.18, `rgba(${c},0.8)`);
      grd.addColorStop(0.45, `rgba(${c},0.25)`); grd.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
      if (this._glow.size > 128) this._glow.clear();
      this._glow.set(col, s);
    }
    return s;
  },

  // ── emitters ────────────────────────────────────────────
  // kind: 0 dot, 1 streak (velocity-aligned line), 2 shard, 3 ember, 4 sparkle.
  emit(x, y, vx, vy, life, color, size, kind = 0, drag = 2.5, delay = 0) {
    if (this.particles.length >= this.HARD_CAP) return;
    this.particles.push({ x, y, vx, vy, life, max: life, color, size, kind, drag, delay, rot: fxRand(0, 6.28), vr: fxRand(-14, 14) });
  },
  burst(x, y, color, n, spd) {
    for (let i = 0; i < n; i++) {
      const a = fxRand(0, 6.28), s = fxRand(0.25, 1) * spd;
      this.emit(x, y, Math.cos(a) * s, Math.sin(a) * s, fxRand(0.3, 0.8), color, fxRand(1.2, 2.6), i % 3 ? 1 : 0);
    }
  },
  // Particles scattered over a rectangle (a wall arm).
  spray(rect, n, colors, spd, life, size) {
    const [x0, y0, x1, y1] = rect;
    for (let i = 0; i < n; i++) {
      const l = Array.isArray(life) ? fxRand(life[0], life[1]) : life;
      this.emit(fxRand(x0, x1), fxRand(y0, y1), fxRand(-spd, spd), fxRand(-spd, spd), l, colors[i % colors.length],
        Array.isArray(size) ? fxRand(size[0], size[1]) : size, i % 2);
    }
  },
  // Debris flung from a point: shards, streaks and lingering embers.
  debris(x, y, n, colors, smin, smax, embers = 0, ecol = colors[0]) {
    for (let i = 0; i < n; i++) {
      const a = fxRand(0, 6.28), s = fxRand(smin, smax), k = i % 5;
      this.emit(x, y, Math.cos(a) * s, Math.sin(a) * s, fxRand(0.45, 1.1), colors[i % colors.length],
        k === 0 ? fxRand(2.5, 5) : fxRand(1.4, 2.8), k === 0 ? 2 : 1, k === 0 ? 2.2 : 3);
    }
    for (let i = 0; i < embers; i++) {
      const a = fxRand(0, 6.28), s = fxRand(20, smax * 0.35);
      this.emit(x, y, Math.cos(a) * s, Math.sin(a) * s, fxRand(0.9, 2.2), ecol, fxRand(1.5, 3), 3, 2.6);
    }
  },
  // The Warden's shell breaking up: n curved plates from its rim, each
  // flung outward from where it sat, spinning, plus dark rock-like chips.
  shell(x, y, r, n) {
    const a0 = fxRand(0, 6.28);
    for (let i = 0; i < n; i++) {
      const a = a0 + i / n * 6.283 + fxRand(-0.12, 0.12), sp = fxRand(260, 640), ro = r * fxRand(0.62, 0.9);
      if (this.particles.length >= this.HARD_CAP) return;
      const life = fxRand(1.3, 2);
      this.particles.push({ x: x + Math.cos(a) * r * 0.8, y: y + Math.sin(a) * r * 0.8, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, max: life,
        color: '#ff4fa8', size: ro, kind: 6, drag: 1.5, delay: 0, rot: a + fxRand(-0.4, 0.4), vr: fxRand(5, 11) * (i % 2 ? 1 : -1), span: fxRand(0.7, 1.1) });
    }
    for (let i = 0; i < n; i++) {
      const a = fxRand(0, 6.28), sp = fxRand(160, 520);
      this.emit(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, Math.cos(a) * sp, Math.sin(a) * sp, fxRand(0.8, 1.4), i % 3 ? '#ff4fa8' : '#ffd0e8', fxRand(2.4, 4.4), 5, 2);
    }
  },
  sparkle(x, y, color, delay = 0, life = fxRand(0.5, 1), size = fxRand(1.4, 2.4)) {
    this.emit(x, y, fxRand(-12, 12), fxRand(-30, -6), life, color, size, 4, 1.5, delay);
  },
  // A small starburst explosion (enemy kill, death-throe blast).
  pop(x, y, color, s = 1) {
    this.wave({ x, y, r0: 3, r1: 34 * s, life: 0.38, w: 2.5 * s, color: this.rgb(color), core: this.rgb(color) });
    this.bloom(x, y, 34 * s, color, 0.8, 0.3);
    this.debris(x, y, Math.round(16 * s), ['#ffffff', color, color], 90, 340 * s, Math.round(4 * s), color);
    this.gridPush(x, y, 320 * s, 70 * s);
  },
  // Shockwave ring. Keeps the old signature; wave() takes the full set:
  //   r0 → r1 over `grow` s (ease-out, or constant speed with lin), alive `life` s;
  //   fill: a hot blast disc; fade 'late': holds bright, then drops;
  //   shadow: a dark ring just outside the bright one, dark: a dark disc
  //   inside it, so the ring reads as a crisp edge over a bright painting.
  ring(x, y, r, max, life, color = '255,190,120') { this.wave({ x, y, r0: r, r1: max, life, color }); },
  wave(o) {
    const r = Object.assign({ t: 0, w: 3, delay: 0, fill: false, a: 1, color: '255,255,255', core: '255,255,255' }, o);
    if (!r.grow) r.grow = r.life;
    this.rings.push(r);
    if (this.rings.length > 60) this.rings.shift();
  },
  bloom(x, y, r, color, a, life) {
    this.blooms.push({ x, y, r, color, a, life, t: 0 });
    if (this.blooms.length > 40) this.blooms.shift();
  },
  // Starburst: tapered light rays shooting out of a blast.
  rays(x, y, n, len, w, color, life, core = '#ffffff') {
    const list = [];
    for (let i = 0; i < n; i++) list.push(i / n * 6.283 + fxRand(-0.25, 0.25), fxRand(0.45, 1));
    this.beams.push({ x, y, list, len, w, color: this.rgb(color), core: this.rgb(core), life, t: 0, spin: fxRand(-0.4, 0.4) });
    if (this.beams.length > 12) this.beams.shift();
  },
  addShake(n) { this.shake = Math.max(this.shake, n); },
  // Full-screen flash; with `to` it fades through a second colour. A weaker
  // flash never cuts a stronger one short. `pow` steepens the drawn curve
  // (a white-hot peak that is gone in a few frames while its energy, the
  // `flash` value, runs down), `cap` bounds its strongest frame.
  setFlash(a, color, to = color, decay = 1, pow = 1, cap = this.FLASH_MAX) {
    if (a < this.flash) return;
    this.flash = a; this.flash0 = a || 1; this.flashColor = color; this.flashTo = to; this.flashDecay = decay; this.flashPow = pow; this.flashCap = cap;
  },
  // How far the backdrop and captured art step back for the Warden's kill
  // (0..1): building through its death throes, deepest from the defeat
  // until the burst has bloomed, then lifting so the painting comes back.
  killDim() {
    const b = G.boss, k = this.kill;
    if (b && b.dying >= 0) return Math.min(1, b.dying / 0.35) * (0.32 + 0.3 * clamp(b.dying / 2.2, 0, 1));
    if (!k || G.state === 'title') return 0;
    const t = k.t;
    return t < 0.8 ? 0.9 : t < 1.35 ? 0.9 * (1 - fxSmooth((t - 0.8) / 0.55)) : 0;
  },
  // A tinted wash over the playfield only (under the sprites, never the HUD).
  flashField(color, a, life) {
    const f = this.fieldFlash;
    if (f && f.a * (1 - f.t / f.life) > a) return;
    this.fieldFlash = { rgb: this.rgb(color), a, life, t: 0 };
  },
  // A keep-out disc for floating text: labels spawned while it lives are
  // placed beside or above it, never on a blast core.
  zone(x, y, r, life) {
    this.zones.push({ x, y, r, life });
    if (this.zones.length > 8) this.zones.shift();
  },
  // A billowing fireball: a fire-gradient core inside a dark smoke rim, so it
  // reads on black ground and on bright lava alike.
  fireball(x, y, R, life) {
    const puffs = [];
    for (let i = 0, n = 9; i < n; i++) {
      const a = i / n * 6.283 + fxRand(-0.3, 0.3);
      puffs.push(Math.cos(a), Math.sin(a), fxRand(0.42, 0.72), fxRand(0.36, 0.56));
    }
    this.fires.push({ x, y, R, life, t: 0, puffs, spin: fxRand(-0.6, 0.6) });
    if (this.fires.length > 6) this.fires.shift();
  },

  // ── capture outline sweep ───────────────────────────────
  syncKnown() { this.known.set(G.grid.c); },
  // The captured cells: the event's region (C6), or the cells filled since
  // the last wall/capture when the rules don't send one.
  regionOf(ev) {
    if (Array.isArray(ev.region) && ev.region.length) return ev.region;
    const out = [], c = G.grid.c, kn = this.known;
    for (let i = 0; i < c.length; i++) if (c[i] && !kn[i]) out.push(i);
    return out;
  },
  outline(region, ox, oy, k, color) {
    const m = this.mask; m.fill(0);
    for (const i of region) m[i] = 1;
    const path = new Path2D(), segs = [];
    let maxD = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const seg = (ax, ay, bx, by) => {
      path.moveTo(ax, ay); path.lineTo(bx, by);
      const mx = (ax + bx) / 2, my = (ay + by) / 2, d = Math.hypot(mx - ox, my - oy);
      segs.push(mx, my, d); if (d > maxD) maxD = d;
    };
    for (const i of region) {
      const cx = i % COLS, cy = (i / COLS) | 0, px = cx * CELL, py = cy * CELL;
      if (px < x0) x0 = px; if (py < y0) y0 = py; if (px > x1) x1 = px; if (py > y1) y1 = py;
      if (cx === 0 || !m[i - 1]) seg(px, py, px, py + CELL);
      if (cx === COLS - 1 || !m[i + 1]) seg(px + CELL, py, px + CELL, py + CELL);
      if (cy === 0 || !m[i - COLS]) seg(px, py, px + CELL, py);
      if (cy === ROWS - 1 || !m[i + COLS]) seg(px, py + CELL, px + CELL, py + CELL);
    }
    // The sweep rides the tile reveal (cells show at d / 900 s) but never
    // takes more than 0.42 s; the frame is gone ~0.26 s later, so captured
    // art settles within ~0.7 s and nothing lingers over it.
    const n = segs.length / 3, sweep = clamp((maxD + 20) / 900, 0.12, 0.42);
    this.outlines.push({ path, segs, x: ox, y: oy, t: 0, speed: (maxD + 20) / sweep, maxD: maxD + 20, hold: sweep + 0.04, life: sweep + 0.26, glow: color, spark: Math.min(0.6, 36 / Math.max(1, n)) });
    if (this.outlines.length > 6) this.outlines.shift();
    return { cx: (x0 + x1) / 2 + CELL / 2, cy: (y0 + y1) / 2 + CELL / 2, w: x1 - x0 + CELL, h: y1 - y0 + CELL };
  },

  // ── reactive grid ───────────────────────────────────────
  // Radial velocity kick (negative s pulls inward).
  gridPush(x, y, s, rad) {
    const GX = this.GX, vx = this.gvx, vy = this.gvy;
    const i0 = Math.max(1, Math.ceil((x - rad) / CELL)), i1 = Math.min(GX - 2, Math.floor((x + rad) / CELL));
    const j0 = Math.max(1, Math.ceil((y - rad) / CELL)), j1 = Math.min(this.GY - 2, Math.floor((y + rad) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const ox = i * CELL - x, oy = j * CELL - y, d = Math.sqrt(ox * ox + oy * oy);
      if (d >= rad || d < 0.5) continue;
      const f = 1 - d / rad, m = s * f * f / d, k = j * GX + i;
      vx[k] += ox * m; vy[k] += oy * m;
    }
  },
  gridStep(h) {
    const GX = this.GX, GY = this.GY, dx = this.gdx, dy = this.gdy, vx = this.gvx, vy = this.gvy;
    const KN = 320, KA = 11, D = 3.4;
    for (let j = 1; j < GY - 1; j++) {
      for (let i = 1, k = j * GX + 1; i < GX - 1; i++, k++) {
        const x = dx[k], y = dy[k];
        vx[k] += (KN * (dx[k - 1] + dx[k + 1] + dx[k - GX] + dx[k + GX] - 4 * x) - KA * x - D * vx[k]) * h;
        vy[k] += (KN * (dy[k - 1] + dy[k + 1] + dy[k - GX] + dy[k + GX] - 4 * y) - KA * y - D * vy[k]) * h;
      }
    }
    for (let k = 0; k < dx.length; k++) {
      let x = dx[k] + vx[k] * h, y = dy[k] + vy[k] * h;
      const m = x * x + y * y;
      if (m > 1600) { const s = 40 / Math.sqrt(m); x *= s; y *= s; vx[k] *= 0.5; vy[k] *= 0.5; }
      dx[k] = x; dy[k] = y;
    }
  },
  // Things that live on the field keep denting it.
  gridForces(dt) {
    for (const e of G.enemies) if (!e.dead) this.gridPush(e.x, e.y, 1500 * dt, 40);
    for (const s of G.sparks) this.gridPush(s.x, s.y, 900 * dt, 30);
    for (const a of G.arms) if (!a.dead && !a.done) { const [tx, ty] = a.tip(); this.gridPush(tx, ty, 1800 * dt, 44); }
    const b = G.boss;
    if (b && !b.dead) {
      const ph = b.phase || 1, R = b.r * (4.2 + ph * 0.9);
      if (b.dying >= 0) this.gridPush(b.x, b.y, fxRand(-1, 1) * 9000 * dt, R * 1.3);
      else {
        // a gravity well that deepens with each phase and sucks in hard during a wind-up
        const tele = b.tele > 0 ? clamp(1 - b.tele / (b.teleMax || 0.9), 0, 1) : 0;
        this.gridPush(b.x, b.y, -(600 + 420 * (ph - 1)) * (1 + 0.35 * Math.sin(G.clock * (3 + ph)) + 2 * tele) * dt, R);
      }
    }
  },

  // ── update ──────────────────────────────────────────────
  update(dt) {
    this.shake = Math.max(0, this.shake - dt * 40);
    this.flash = Math.max(0, this.flash - dt * this.flashDecay);
    // the grid steps back during the boss fight, and further while it winds up
    const gd = this.gridDim();
    this.gridDimV += (gd - this.gridDimV) * Math.min(1, dt * (gd < this.gridDimV ? 9 : 3));

    const ps = this.particles; let n = 0, trail = null;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (p.delay > 0) { p.delay -= dt; ps[n++] = p; continue; }
      const f = Math.max(0, 1 - dt * p.drag);
      p.vx *= f; p.vy *= f; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt;
      if (p.life > 0) ps[n++] = p;
      // armour plates smoke as they fly: a trail of hot embers behind each
      if (p.kind === 6 && p.life > 0.3 && fxRand() < dt * 40 && p.vx * p.vx + p.vy * p.vy > 3600) (trail || (trail = [])).push(p);
    }
    ps.length = n;
    if (trail) for (const p of trail) this.emit(p.x, p.y, p.vx * 0.15, p.vy * 0.15, fxRand(0.25, 0.5), fxRand() < 0.3 ? '#ffd0e8' : '#ff4fa8', fxRand(1.2, 2.2), 3, 3);
    if (n > this.MAX_PARTICLES) ps.splice(0, n - this.MAX_PARTICLES);
    if (this.kill) this.kill.t += dt;

    for (const t of this.texts) { t.age += dt; t.life -= dt; }
    if (this.texts.some(t => t.life <= 0)) this.texts = this.texts.filter(t => t.life > 0);
    for (const r of this.rings) { if (r.delay > 0) r.delay -= dt; else r.t += dt; }
    if (this.rings.some(r => r.t >= r.life)) this.rings = this.rings.filter(r => r.t < r.life);
    for (const b of this.blooms) b.t += dt;
    for (const b of this.beams) b.t += dt;
    if (this.beams.some(b => b.t >= b.life)) this.beams = this.beams.filter(b => b.t < b.life);
    if (this.blooms.some(b => b.t >= b.life)) this.blooms = this.blooms.filter(b => b.t < b.life);
    for (const f of this.fires) f.t += dt;
    if (this.fires.some(f => f.t >= f.life)) this.fires = this.fires.filter(f => f.t < f.life);
    for (const z of this.zones) z.life -= dt;
    if (this.zones.some(z => z.life <= 0)) this.zones = this.zones.filter(z => z.life > 0);
    const ff = this.fieldFlash;
    if (ff && (ff.t += dt) >= ff.life) this.fieldFlash = null;
    for (const o of this.outlines) {
      // sparkles ride the sweep front around the newly captured border
      const r0 = o.t * o.speed; o.t += dt; const r1 = o.t * o.speed, s = o.segs;
      if (r0 < o.maxD) for (let i = 0; i < s.length; i += 3) {
        if (s[i + 2] >= r0 && s[i + 2] < r1 && fxRand() < o.spark) this.sparkle(s[i], s[i + 1], fxRand() < 0.15 ? '#ffffff' : o.glow, 0, fxRand(0.16, 0.28), fxRand(1, 1.6));
      }
    }
    if (this.outlines.some(o => o.t >= o.life)) this.outlines = this.outlines.filter(o => o.t < o.life);

    if (G.state !== 'title') {
      sceneTick();
      this.gridForces(dt);
      this.gacc = Math.min(this.gacc + dt, 0.1);
      while (this.gacc >= 1 / 60) { this.gacc -= 1 / 60; this.gridStep(1 / 60); }
    }

    // growing arms shed sparks from their tips
    if (G.state === 'play') for (const a of G.arms) {
      if (a.dead || a.done) continue;
      const [tx, ty] = a.tip(), col = a.fast ? '#ffb15c' : '#bff4ff';
      for (let i = (dt * 70 + fxRand()) | 0; i > 0; i--) {
        const sp = fxRand(60, 220), lat = fxRand(-1, 1) * sp * 0.8;
        this.emit(tx, ty, -a.dx * sp * 0.5 + (a.dx ? 0 : lat), -a.dy * sp * 0.5 + (a.dy ? 0 : lat), fxRand(0.12, 0.3), i % 2 ? '#ffffff' : col, fxRand(1, 1.8), 1, 5);
      }
    }

    // the Warden smoulders hotter with each phase
    const w = G.boss;
    if (w && !w.dead && w.dying < 0 && G.state === 'play' && (w.phase || 1) > 1 && fxRand() < dt * 14 * (w.phase - 1)) {
      const a = fxRand(0, 6.28), r = w.r * fxRand(0.9, 1.3);
      this.emit(w.x + Math.cos(a) * r, w.y + Math.sin(a) * r, Math.cos(a) * fxRand(20, 70), Math.sin(a) * fxRand(20, 70), fxRand(0.5, 1.1), w.phase >= 3 ? '#ff3a2a' : '#ff8a3a', fxRand(1.4, 2.4), 3, 1.5);
    }
    // the Warden's death throes: blasts that come faster and bigger for 2.2 s
    const b = G.boss;
    if (b && b.dying >= 0 && G.state === 'play') {
      const d = clamp(b.dying / 2.2, 0, 1);
      this.throeT -= dt;
      if (this.throeT <= 0) {
        this.throeT = lerp(0.2, 0.05, d);
        const a = fxRand(0, 6.28), rr = fxRand(0.2, 1.2) * b.r * (1 + d * 0.8);
        this.pop(b.x + Math.cos(a) * rr, b.y + Math.sin(a) * rr, fxRand() < 0.6 ? ENEMY.warden.color : '#ffd27a', 0.8 + d * 1.2);
        if (fxRand() < 0.35 + d * 0.4) this.wave({ x: b.x, y: b.y, r0: b.r, r1: b.r * (3 + 4 * d), life: 0.5, w: 3 + 4 * d, color: '255,79,168', core: '255,200,230', shadow: 0.4 });
      }
      if (d > 0.6 && fxRand() < dt * 5) this.setFlash(0.1 + 0.12 * d, '#ffd0e8', '#ff4fa8', 3.5);
      this.addShake(4 + 12 * d);
    }
    // stage clear: the won field shimmers with rising sparkles in the strips
    // either side of the tally panel, never under or across its edge
    if (G.state === 'clear' && fxRand() < dt * 30) {
      const col = ['#8dffb4', '#ffd84a', '#ffffff', fxTint()][(fxRand() * 4) | 0];
      const x = fxRand() < 0.5 ? fxRand(CELL + 6, FIELD_W / 2 - FX_PANEL_HW) : fxRand(FIELD_W / 2 + FX_PANEL_HW, FIELD_W - CELL - 6);
      this.emit(x, fxRand(FIELD_H * 0.3, FIELD_H - CELL), fxRand(-4, 4), fxRand(-60, -25), fxRand(1, 2), col, fxRand(1.2, 2), fxRand() < 0.5 ? 4 : 3, 0.4);
    }
    // victory fireworks
    if (G.state === 'victory' && fxRand() < dt * 9) {
      const col = ['#ff5fb4', '#7fe8ff', '#ffd84a', '#8dffb4', '#c99bff', '#ff9a3c'][(fxRand() * 6) | 0];
      const x = fxRand(60, FIELD_W - 60), y = fxRand(40, FIELD_H * 0.6);
      this.wave({ x, y, r0: 2, r1: 70, life: 0.7, w: 2, color: this.rgb(col) });
      this.debris(x, y, 26, ['#ffffff', col, col], 60, 260, 6, col);
    }
  },

  // ── floating text ───────────────────────────────────────
  // Each text is pre-rendered once (glow, dark outline, gradient fill) and
  // placed so it never overlaps another live text or leaves the field.
  // A repeat of a text that is still on screen replaces it with one merged
  // popup ("MASSIVE ×2  +2000") at the newest spot instead of stacking.
  floatText(x, y, s, color, life = 1, size = 13) {
    s = String(s);
    const key = s + '|' + color;
    let n = 1, label = s;
    if (!/^[+\-\d,.\s]*$/.test(s)) {   // bare score numbers stay where their wall was
      const i = this.texts.findIndex(o => o.key === key && o.life > 0.15);
      if (i >= 0) { n = this.texts[i].n + 1; this.texts.splice(i, 1); label = fxMergeLabel(s, n); }
    }
    const big = /MASSIVE|DETONAT|LOCKDOWN|DESTROYED|CRUSHED|STIRS|RAGES|BREACHED|TRAPPED|LIFE|SHIELD ABSORBED/.test(s);
    if (big) { size = Math.round(size * 1.3); life = Math.max(life * 1.5, 1.9); }
    s = label;
    const sp = this.textSprite(s, color, size, big), w = sp.bw, h = sp.bh, rise = 12, gap = 5;
    const minX = w / 2 + 6, maxX = FIELD_W - w / 2 - 6;
    x = minX > maxX ? FIELD_W / 2 : clamp(x, minX, maxX);
    const fit = v => clamp(v, h / 2 + 6, FIELD_H - 6 - h / 2 - rise);
    // live texts, blast cores and the cursor reticle (while playing) are
    // obstacles, as [centre x, top, bottom, width]
    const boxes = this.texts.map(o => [o.x, o.y - o.bh / 2, o.y + o.rise + o.bh / 2, o.bw]);
    for (const z of this.zones) boxes.push([z.x, z.y - z.r, z.y + z.r, z.r * 2]);
    if (sceneAiming()) { const cx = (G.cursor.cx + 0.5) * CELL, cy = (G.cursor.cy + 0.5) * CELL; boxes.push([cx, cy - 22, cy + 22, 44]); }
    const near = (b, px) => Math.abs(b[0] - px) < (b[3] + w) / 2 + gap;
    const hits = (px, v) => boxes.some(b => near(b, px) && v - h / 2 < b[2] + gap && v + rise + h / 2 > b[1] - gap);
    const fitX = v => minX > maxX ? FIELD_W / 2 : clamp(v, minX, maxX);
    const want = fit(y), x0 = x;
    let best = want;
    if (hits(x, want)) {
      // the nearest free spot above or below an obstacle; beside a blast
      // core too, staggered off to its left or right
      let bd = Infinity, bx = x; best = null;
      const tryAt = (px, v, pen) => {
        px = fitX(px); const f = fit(v), d = Math.abs(f - want) + Math.abs(px - x0) * 0.8 + pen;
        if (d < bd && !hits(px, f)) { bd = d; best = f; bx = px; }
      };
      for (const b of boxes) {
        if (!near(b, x0)) continue;
        tryAt(x0, b[1] - gap - rise - h / 2 - 1, 0); tryAt(x0, b[2] + gap + h / 2 + 1, 0);
      }
      for (const z of this.zones) for (const s of [-1, 1]) {
        const px = z.x + s * (z.r + w / 2 + gap);
        tryAt(px, want, 12);
        for (const b of boxes) if (near(b, px)) { tryAt(px, b[1] - gap - rise - h / 2 - 1, 12); tryAt(px, b[2] + gap + h / 2 + 1, 12); }
      }
      if (best === null) best = want; else x = bx;   // nowhere free: overlap rather than leave the field
    }
    this.texts.push({ s, key, n, color, life, max: life, size, x, y: best, rise, bw: w, bh: h, sp, age: 0, big });
    if (this.texts.length > this.MAX_TEXTS) this.texts.shift();
  },
  textSprite(s, color, size, big) {
    const S = 2, font = `900 ${size}px ${FONT}`, m = this.mctx();
    m.font = font;
    const tw = Math.ceil(m.measureText(s).width), pad = Math.ceil(size * 0.55) + 3;
    const W = tw + pad * 2, H = Math.ceil(size * 1.25) + pad * 2;
    const cv = document.createElement('canvas'); cv.width = W * S; cv.height = H * S;
    const g = cv.getContext('2d'); g.scale(S, S);
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const cx = W / 2, cy = H / 2 + size * 0.04;
    { // every text sits on a dark plate, so it reads over any painting, blast or hatch
      const ex = big ? 8 : 6, px = cx - tw / 2 - ex, py = cy - size * (big ? 0.68 : 0.64), pw = tw + ex * 2, ph = size * (big ? 1.36 : 1.28), r = big ? 6 : 5;
      g.beginPath(); g.moveTo(px + r, py); g.arcTo(px + pw, py, px + pw, py + ph, r); g.arcTo(px + pw, py + ph, px, py + ph, r);
      g.arcTo(px, py + ph, px, py, r); g.arcTo(px, py, px + pw, py, r); g.closePath();
      g.fillStyle = big ? 'rgba(4,5,16,0.66)' : 'rgba(4,5,16,0.58)'; g.fill();
      g.strokeStyle = color; g.globalAlpha = big ? 0.55 : 0.3; g.lineWidth = big ? 1.2 : 1; g.stroke(); g.globalAlpha = 1;
    }
    g.shadowColor = color; g.shadowBlur = size * 0.8; g.fillStyle = color; g.fillText(s, cx, cy);
    g.shadowBlur = 0; g.shadowColor = 'transparent';
    g.strokeStyle = 'rgba(2,3,10,0.95)'; g.lineWidth = Math.max(3.2, size * 0.26); g.strokeText(s, cx, cy);
    const grd = g.createLinearGradient(0, cy - size * 0.5, 0, cy + size * 0.5);
    grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.42, color); grd.addColorStop(1, color);
    g.fillStyle = grd; g.fillText(s, cx, cy);
    return { cv, w: W, h: H, bw: tw + 8, bh: Math.ceil(size * 1.1) + 4 };
  },

  // ── draw ────────────────────────────────────────────────
  // The live grid, in field coordinates. It only shows in unclaimed space:
  // lines over claimed cells (revealed or not yet) are skipped, so the new
  // territory stops reading as open field on the frame it is taken.
  // One walk sorts every segment into a brightness bucket by how hard it is
  // bent, so each segment is stroked once whatever the warp.
  drawGrid(c) {
    const GX = this.GX, GY = this.GY, en = this.gen, sh = G.grid.c, R = this.GRID_RAMP;
    let dx = this.gdx, dy = this.gdy;
    // brightness follows the springs (what hit the field), not the lens
    for (let k = 0; k < en.length; k++) en[k] = Math.sqrt(dx[k] * dx[k] + dy[k] * dy[k]);
    const L = this.lightOf();
    if (L && L.bend > 0) {
      // the Warden's gravity lens: the lattice sags toward it, and sags
      // harder as a wind-up charges (drawn only: the springs are untouched)
      const ex = this.gex, ey = this.gey, A = L.bend * 1.6487, inv = 1 / L.sigma;
      for (let j = 0, k = 0; j < GY; j++) for (let i = 0; i < GX; i++, k++) {
        const ox = i * CELL - L.x, oy = j * CELL - L.y, d = Math.sqrt(ox * ox + oy * oy) + 0.01, q = d * inv;
        const m = q < 3.6 ? A * inv * Math.exp(-0.5 * q * q) : 0;   // pull peaks at `bend` px where d = sigma
        ex[k] = dx[k] - ox * m; ey[k] = dy[k] - oy * m;
      }
      dx = ex; dy = ey;
    }
    // Segments sort into a brightness bucket by bend and, in the boss fight,
    // into one of four distance bands around the Warden (solid strokes, no
    // per-pixel gradients: the light falls off in steps too fine to see).
    const LB = this.LIGHT_BANDS, NB = 2 + R.length, NL = L ? LB.length + 1 : 1, paths = [];
    const path = k => paths[k] || (paths[k] = new Path2D());
    const bucket = (major, e) => { let b = major ? 1 : 0; for (let i = 0; i < R.length && e > R[i][0]; i++) b = i + 2; return b; };
    const bd = L ? LB.map(k => (L.R * k) ** 2) : null;
    const band = (x, y) => {
      if (!L) return 0;
      const ox = x - L.x, oy = y - L.y, d = ox * ox + oy * oy;
      let n = 0; while (n < bd.length && d >= bd[n]) n++;
      return n;
    };
    const S = 2;   // a line every other cell; the lattice under it is per cell
    for (let j = S; j < GY - 1; j += S) {
      let prev = -1;
      for (let i = 0, k = j * GX; i < GX - 1; i++, k++) {
        if (sh[(j - 1) * COLS + i] && sh[j * COLS + i]) { prev = -1; continue; }
        const b = band((i + 0.5) * CELL, j * CELL) * NB + bucket(j % 8 === 0, en[k] + en[k + 1]), p = path(b);
        if (b !== prev) p.moveTo(i * CELL + dx[k], j * CELL + dy[k]);
        p.lineTo((i + 1) * CELL + dx[k + 1], j * CELL + dy[k + 1]); prev = b;
      }
    }
    for (let i = S; i < GX - 1; i += S) {
      let prev = -1;
      for (let j = 0, k = i; j < GY - 1; j++, k += GX) {
        if (sh[j * COLS + i - 1] && sh[j * COLS + i]) { prev = -1; continue; }
        const b = band(i * CELL, (j + 0.5) * CELL) * NB + bucket(i % 8 === 0, en[k] + en[k + GX]), p = path(b);
        if (b !== prev) p.moveTo(i * CELL + dx[k], j * CELL + dy[k]);
        p.lineTo(i * CELL + dx[k + GX], (j + 1) * CELL + dy[k + GX]); prev = b;
      }
    }
    // A calm, cool slate (stage hue only as a hint) so every sprite pops off
    // it; stasis frosts it icy blue. `d` dims it for the boss fight, where
    // the Warden lights the lattice around it in a soft tone of its phase
    // colour (softer than its lanes).
    const ice = G.stasis > 0, h = ice ? 195 : fxMixHue(G.hue | 0, 218, 0.72), sat = ice ? 70 : 24, d = this.gridDimV;
    const dw = d * (0.5 + 0.5 * d);   // a dimmed grid keeps its motion but not its bright warp highlights
    // the light falls off smoothly over the distance bands, so no band edge
    // shows as a ring on the lattice
    const col = (sx, l, a, n) => {
      const w = L && !ice ? this.LIGHT_W[n] : 0, s0 = sat + sx;
      if (!w) return `hsla(${h},${s0}%,${l}%,${a.toFixed(3)})`;
      const al = Math.min(0.2 + 0.12 * w, a * (1 + 1.4 * L.I * w));
      return `hsla(${fxMixHue(h, L.hue, Math.min(1, w * 1.3))},${Math.round(s0 + (60 - s0) * w)}%,${Math.round(Math.min(l, 66 + 30 * (1 - w)))}%,${al.toFixed(3)})`;
    };
    c.save();
    c.lineJoin = 'round';
    for (let n = 0; n < NL; n++) {
      const o = n * NB;
      if (paths[o]) { c.strokeStyle = col(0, 62, 0.12 * d, n); c.lineWidth = 1; c.stroke(paths[o]); }
      if (paths[o + 1]) { c.strokeStyle = col(6, 70, 0.22 * d, n); c.lineWidth = 1.2; c.stroke(paths[o + 1]); }
    }
    c.globalCompositeOperation = 'lighter';
    for (let n = 0; n < NL; n++) for (let i = 0; i < R.length; i++) {
      const p = paths[n * NB + i + 2];
      if (p) { c.strokeStyle = col(14, R[i][2], R[i][1] * dw, n); c.lineWidth = R[i][3]; c.stroke(p); }
    }
    c.restore();
  },
  // The Warden's light on the lattice: band edges (as fractions of its reach)
  // and the light weight of each band, nearest first.
  LIGHT_BANDS: [0.13, 0.24, 0.36, 0.5, 0.66, 0.85],
  LIGHT_W: [1, 0.84, 0.66, 0.48, 0.31, 0.15, 0],
  // [bend threshold (sum of two nodes, px), alpha, lightness, width]
  GRID_RAMP: [[3, 0.15, 64, 1.1], [6, 0.21, 70, 1.25], [10, 0.28, 76, 1.4], [16, 0.36, 82, 1.6], [26, 0.45, 88, 1.8]],
  // Grid strength: full in a normal stage, a little lower in the boss fight
  // (where the Warden's light takes over near it).
  gridDim() {
    const b = G.boss;
    if (!b || b.dead) return 1;
    return 0.66;
  },
  // The Warden's light on its arena, shared by the grid and the scene's light
  // pool: phase hue, strength, reach and gravity-lens depth. During a
  // wind-up it builds with the charge (1 - tele/teleMax) and beats faster.
  lightOf() {
    const b = G.boss;
    if (!b || b.dead || G.state === 'title') return null;
    const ph = clamp(b.phase | 0 || 1, 1, 3), dk = b.dying >= 0 ? clamp(b.dying / 2.2, 0, 1) : -1;
    const tp = b.tele > 0 && dk < 0 ? clamp(1 - b.tele / (b.teleMax || 0.9), 0, 1) : 0;
    const appear = b.spawnT > 0 ? clamp(1 - b.spawnT, 0, 1) : 1;
    const beat = tp > 0 ? 0.5 + 0.5 * Math.cos(6.283 * tp * tp * 4) : 0.5 + 0.5 * Math.sin(G.clock * (1.4 + 0.5 * ph));
    const I = appear * (dk >= 0 ? 1.2 - 0.6 * dk : (0.5 + 0.1 * ph + 0.6 * tp) * (0.82 + 0.18 * beat) + 0.45 * clamp(b.recoil || 0, 0, 1));
    return { x: b.x, y: b.y, ph, tp, dk, beat, I, hue: [0, 326, 22, 4][ph], rgb: ['', '255,20,130', '255,90,10', '255,34,16'][ph],
      R: 240 + 30 * ph + 120 * tp, bend: dk >= 0 ? 0 : (4 + 2 * ph + 17 * tp) * appear, sigma: 105 + 15 * ph + 25 * tp };
  },

  // Particles, shockwaves, sweeps and blooms, in field coordinates.
  // Rings, sweeps, fire and light stay inside the arena's frame (a ring
  // meets the wall like light would); only flung debris and sparks may
  // cross it. The sweep of a new border sits under any fire.
  drawWorld(c) {
    c.save();
    c.save();
    c.beginPath(); c.rect(CELL, CELL, FIELD_W - CELL * 2, FIELD_H - CELL * 2); c.clip();
    c.globalCompositeOperation = 'lighter';
    this.drawOutlines(c);
    c.globalCompositeOperation = 'source-over';
    this.drawShadows(c);
    this.drawFires(c);
    c.globalCompositeOperation = 'lighter';
    // blooms share one brightness budget, so stacked glows never wash out the art
    let sum = 0;
    for (const b of this.blooms) { const k = b.t / b.life; b.av = b.a * (1 - k) * (1 - k); sum += b.av * Math.min(1, b.r / 120); }
    const cap = sum > this.BLOOM_BUDGET ? this.BLOOM_BUDGET / sum : 1;
    for (const b of this.blooms) {
      const k = b.t / b.life, r = Math.min(300, b.r) * (0.8 + 0.4 * k);
      c.globalAlpha = b.av * cap;
      c.drawImage(this.glowSprite(b.color), b.x - r, b.y - r, r * 2, r * 2);
    }
    for (const b of this.beams) {
      const k = b.t / b.life, grow = 1 - (1 - Math.min(1, b.t / 0.12)) ** 2, a = (1 - k) ** 1.6, rot = b.spin * b.t;
      for (let i = 0; i < b.list.length; i += 2) {
        const ang = b.list[i] + rot, L = b.len * b.list[i + 1] * grow * (0.85 + 0.3 * k), w = b.w * b.list[i + 1] * (1 - 0.5 * k);
        const ux = Math.cos(ang), uy = Math.sin(ang), ex = b.x + ux * L, ey = b.y + uy * L;
        const g = c.createLinearGradient(b.x, b.y, ex, ey);
        g.addColorStop(0, `rgba(${b.core},${a})`); g.addColorStop(0.25, `rgba(${b.color},${a * 0.7})`); g.addColorStop(1, `rgba(${b.color},0)`);
        c.globalAlpha = 1; c.fillStyle = g;
        c.beginPath(); c.moveTo(b.x - uy * w, b.y + ux * w); c.lineTo(ex, ey); c.lineTo(b.x + uy * w, b.y - ux * w); c.fill();
      }
    }
    c.globalAlpha = 1;
    this.drawRings(c);
    c.restore();
    this.drawChunks(c);
    c.globalCompositeOperation = 'lighter';
    this.drawParticles(c);
    c.restore();
  },

  // Fireballs: a dark smoke rim (the outline that holds them on lava), a
  // fire body whose gradient cools from yellow-orange to ember red and then
  // to smoke, and an additive heat glow while it is hot.
  drawFires(c) {
    for (const f of this.fires) {
      const k = f.t / f.life, g = 1 - (1 - Math.min(1, f.t / 0.1)) ** 3;
      const rc = f.R * (0.16 + 0.34 * g + 0.14 * k), heat = clamp(1 - k * 1.7, 0, 1);
      const fade = k < 0.4 ? 1 : 1 - ((k - 0.4) / 0.6) ** 1.4, P = f.puffs;
      const cr = Math.cos(f.spin * f.t), sr = Math.sin(f.spin * f.t);
      const blob = pad => {
        c.beginPath();
        const r0 = rc * 0.6 + pad; c.moveTo(f.x + r0, f.y); c.arc(f.x, f.y, r0, 0, 7);
        for (let i = 0; i < P.length; i += 4) {
          const d = rc * P[i + 2] * (1 + 0.3 * k), r = rc * P[i + 3] * (1 + 0.15 * k) + pad;
          const px = f.x + (P[i] * cr - P[i + 1] * sr) * d, py = f.y + (P[i + 1] * cr + P[i] * sr) * d;
          c.moveTo(px + r, py); c.arc(px, py, r, 0, 7);
        }
      };
      const mix = (a, b) => `rgb(${lerp(b[0], a[0], heat) | 0},${lerp(b[1], a[1], heat) | 0},${lerp(b[2], a[2], heat) | 0})`;
      c.globalAlpha = 0.9 * fade; c.fillStyle = '#140604'; blob(3.5); c.fill();
      const grd = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, rc * 1.2);
      grd.addColorStop(0, mix([255, 214, 96], [176, 52, 18]));
      grd.addColorStop(0.28, mix([255, 166, 40], [140, 34, 12]));
      grd.addColorStop(0.55, mix([255, 104, 22], [92, 22, 10]));
      grd.addColorStop(0.8, mix([206, 40, 10], [54, 16, 10]));
      grd.addColorStop(1, mix([88, 16, 6], [34, 12, 9]));
      c.globalAlpha = fade; c.fillStyle = grd; blob(0); c.fill();
      if (heat > 0) {
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = 0.55 * heat * fade; const gr = rc * 2.3;
        c.drawImage(this.glowSprite('#ff6a14'), f.x - gr, f.y - gr, gr * 2, gr * 2);
        c.globalCompositeOperation = 'source-over';
      }
    }
    c.globalAlpha = 1;
  },
  // Debris chunks: dark rock with a hot rim, drawn normally (not additive)
  // so they stay solid over bright paintings.
  drawChunks(c) {
    c.lineJoin = 'round';
    let plates = false;
    for (const p of this.particles) {
      if (p.kind === 6) plates = true;
      if (p.kind !== 5 || p.delay > 0) continue;
      const a = p.life / p.max, s = p.size, cs = Math.cos(p.rot) * s, sn = Math.sin(p.rot) * s;
      c.globalAlpha = Math.min(1, a * 2.5);
      c.beginPath();
      c.moveTo(p.x + cs * 1.3, p.y + sn * 1.3); c.lineTo(p.x - sn * 0.9, p.y + cs * 0.9);
      c.lineTo(p.x - cs, p.y - sn); c.lineTo(p.x + sn * 0.7, p.y - cs * 0.7); c.closePath();
      c.fillStyle = '#1c0703'; c.fill();
      c.strokeStyle = p.color; c.lineWidth = 1.3; c.stroke();
    }
    c.globalAlpha = 1;
    if (plates) this.drawPlates(c);
  },
  // The Warden's armour, thrown off as it dies: curved plates (a slice of
  // its ring), charred dark with a hot pink rim that cools as they fly,
  // spinning outward. Solid bodies first, then their glowing edges.
  drawPlates(c) {
    const ps = this.particles;
    for (let pass = 0; pass < 2; pass++) {
      if (pass) c.globalCompositeOperation = 'lighter';
      for (const p of ps) {
        if (p.kind !== 6 || p.delay > 0) continue;
        const a = p.life / p.max, ro = p.size, ri = ro * 0.58, w = p.span, m = (ro + ri) / 2;
        c.save();
        c.translate(p.x, p.y); c.rotate(p.rot);
        c.beginPath(); c.arc(-m, 0, ro, -w / 2, w / 2); c.arc(-m, 0, ri, w / 2, -w / 2, true); c.closePath();
        if (!pass) {
          c.globalAlpha = Math.min(1, a * 3);
          c.fillStyle = '#1a0512'; c.fill();
          c.strokeStyle = 'rgba(2,0,6,0.9)'; c.lineWidth = 3; c.stroke();
          c.strokeStyle = p.color; c.lineWidth = 1.4; c.stroke();
        } else {
          // the outer edge glows hot: white-pink fresh off the shell, pink as it cools
          const hot = Math.min(1, a * 1.6);
          c.globalAlpha = Math.min(1, a * 3) * (0.45 + 0.55 * hot);
          c.beginPath(); c.arc(-m, 0, ro, -w / 2, w / 2);
          c.strokeStyle = hot > 0.6 ? '#ffd6ec' : '#ff5fb4'; c.lineWidth = 1.6; c.stroke();
          c.globalAlpha *= 0.5; c.strokeStyle = '#ff2a8c'; c.lineWidth = 5; c.stroke();
        }
        c.restore();
      }
    }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  },
  // A brief tinted wash over the playfield (scene draws it under the sprites).
  drawFieldFlash(c) {
    const f = this.fieldFlash;
    if (!f) return;
    const a = f.a * (1 - f.t / f.life) ** 1.5;
    c.save(); c.globalCompositeOperation = 'lighter';
    c.fillStyle = `rgba(${f.rgb},${a.toFixed(3)})`; c.fillRect(CELL, CELL, FIELD_W - CELL * 2, FIELD_H - CELL * 2);
    c.restore();
  },

  // The new border lights up as the sweep passes, then cools off fast.
  drawOutlines(c) {
    for (const o of this.outlines) {
      const R = o.t * o.speed, fade = o.t < o.hold ? 1 : Math.max(0, 1 - (o.t - o.hold) / (o.life - o.hold));
      const sweeping = R < o.maxD;
      c.save();
      if (sweeping) { c.beginPath(); c.arc(o.x, o.y, R, 0, 7); c.clip(); }
      c.lineJoin = 'round'; c.lineCap = 'round';
      c.globalAlpha = fade * 0.35; c.strokeStyle = o.glow; c.lineWidth = 5; c.stroke(o.path);
      c.globalAlpha = fade * 0.9; c.strokeStyle = o.glow; c.lineWidth = 1.6; c.stroke(o.path);
      c.restore();
      if (sweeping) { // the hot leading edge of the sweep
        c.save();
        c.beginPath(); c.arc(o.x, o.y, R, 0, 7); c.arc(o.x, o.y, Math.max(0, R - 40), 0, 7, true); c.clip();
        c.strokeStyle = o.glow; c.lineWidth = 3.5; c.stroke(o.path);
        c.restore();
      }
    }
  },

  // Radius and strength of a ring right now.
  ringAt(r) {
    const k = Math.min(1, r.t / r.life), g = Math.min(1, r.t / r.grow), e = r.lin ? g : 1 - (1 - g) ** 3;
    r.R = Math.max(0.5, r.r0 + (r.r1 - r.r0) * e);
    r.av = (r.fade === 'late' ? 1 - k * k * k : (1 - k) ** 1.5) * r.a;
    // within reach of the arena frame: strokes fade out along it (ringArc)
    r.near = r.R + 22 > Math.min(r.x, FIELD_W - r.x, r.y, FIELD_H - r.y) - CELL - this.RING_EDGE;
    return k;
  },
  RING_EDGE: 56,   // px over which a ring fades out before the arena frame
  // How much of a ring shows at angle `am`: nothing at the arena frame,
  // full strength RING_EDGE px inside it.
  ringFade(r, R, am) {
    const px = r.x + Math.cos(am) * R, py = r.y + Math.sin(am) * R;
    const f = clamp((Math.min(px, FIELD_W - px, py, FIELD_H - py) - CELL) / this.RING_EDGE, 0, 1);
    return f * f;
  },
  // Stroke a ring in one colour. Near the frame its alpha follows the frame
  // around the ring (a conic gradient: one seamless stroke), so the ring
  // dissolves into the wall rather than being cut flat by it.
  ringArc(c, r, R, rgb, al) {
    if (r.near && c.createConicGradient) {
      const n = clamp(Math.ceil(R * 6.2832 / 14), 24, 160), g = c.createConicGradient(0, r.x, r.y);
      let any = false;
      for (let i = 0; i <= n; i++) {
        const f = this.ringFade(r, R, i / n * 6.2832);
        if (f > 0) any = true;
        g.addColorStop(i / n, `rgba(${rgb},${(al * f).toFixed(3)})`);
      }
      if (!any) return;
      c.strokeStyle = g;
    } else c.strokeStyle = `rgba(${rgb},${al})`;
    c.beginPath(); c.arc(r.x, r.y, R, 0, 7); c.stroke();
  },
  // A band (its own radial-gradient style) near the frame: short arcs, each
  // as strong as the frame allows; clear stretches merge into one arc.
  ringBand(c, r, R) {
    if (!r.near) { c.beginPath(); c.arc(r.x, r.y, R, 0, 7); c.stroke(); return; }
    const n = clamp(Math.ceil(R * 6.2832 / 10), 24, 240), st = 6.2832 / n, ga = c.globalAlpha;
    let run = -1;
    const flush = i => { if (run >= 0) { c.globalAlpha = ga; c.beginPath(); c.arc(r.x, r.y, R, run * st, i * st); c.stroke(); run = -1; } };
    for (let i = 0; i < n; i++) {
      const f = this.ringFade(r, R, (i + 0.5) * st);
      if (f >= 1) { if (run < 0) run = i; continue; }
      flush(i);
      if (f <= 0) continue;
      c.globalAlpha = ga * f;
      c.beginPath(); c.arc(r.x, r.y, R, i * st, (i + 1) * st); c.stroke();
    }
    flush(n);
    c.globalAlpha = ga;
  },
  // Dark backing under bright rings (drawn normally, before the additive
  // pass): a shadow band just outside the ring and an optional dark disc.
  drawShadows(c) {
    for (const r of this.rings) {
      if (r.delay > 0 || !(r.shadow || r.dark)) continue;
      this.ringAt(r);
      const R = r.R, a = r.av;
      if (r.dark) { c.fillStyle = `rgba(6,7,20,${(r.dark * a).toFixed(3)})`; c.beginPath(); c.arc(r.x, r.y, R, 0, 7); c.fill(); }
      if (r.shadow) {
        c.lineWidth = r.w * 1.6 + 3;
        this.ringArc(c, r, R + r.w * 0.9 + 1, '4,3,12', +(r.shadow * a).toFixed(3));
      }
    }
  },

  drawRings(c) {
    for (const r of this.rings) {
      if (r.delay > 0) continue;
      const k = this.ringAt(r), R = r.R, a = r.av;
      if (r.fill) { // a blast disc with a white-hot core that cools to the rim
        const hot = Math.max(0, 1 - k * 2.2), grd = c.createRadialGradient(r.x, r.y, 0, r.x, r.y, R);
        grd.addColorStop(0, `rgba(${r.core},${a * (0.3 + 0.7 * hot)})`);
        grd.addColorStop(0.3, `rgba(${r.color},${a * (0.3 + 0.45 * hot)})`);
        grd.addColorStop(0.78, `rgba(${r.color},${a * 0.32})`);
        grd.addColorStop(0.95, `rgba(${r.color},${a * 0.75})`);
        grd.addColorStop(1, `rgba(${r.color},0)`);
        c.fillStyle = grd; c.beginPath(); c.arc(r.x, r.y, R, 0, 7); c.fill();
      }
      if (r.band) { // a thick shockwave front: light builds up behind a crisp leading edge
        const bw = Math.min(R, r.band * (1 - 0.45 * k)), grd = c.createRadialGradient(r.x, r.y, R - bw, r.x, r.y, R);
        grd.addColorStop(0, `rgba(${r.color},0)`); grd.addColorStop(0.55, `rgba(${r.color},${a * 0.22})`);
        grd.addColorStop(0.88, `rgba(${r.color},${a * 0.62})`); grd.addColorStop(1, `rgba(${r.color},${a * 0.9})`);
        c.strokeStyle = grd; c.lineWidth = bw; this.ringBand(c, r, R - bw / 2);
      }
      c.lineWidth = Math.min(20, r.w * 3); this.ringArc(c, r, R, r.color, a * 0.28);
      c.lineWidth = Math.max(1, r.w * (1 - 0.6 * k)); this.ringArc(c, r, R, r.core, a);
    }
  },

  drawParticles(c) {
    c.lineCap = 'round';
    for (const p of this.particles) {
      if (p.delay > 0 || p.kind >= 5) continue;
      const a = p.life / p.max;
      switch (p.kind) {
        case 1: { // streak: a line along the velocity, longer when faster
          c.globalAlpha = Math.min(1, a * 1.5); c.strokeStyle = p.color; c.lineWidth = p.size * (0.45 + 0.55 * a);
          c.beginPath(); c.moveTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05); c.lineTo(p.x, p.y); c.stroke();
          break;
        }
        case 2: { // shard: a spinning sliver
          const s = p.size, cs = Math.cos(p.rot) * s, sn = Math.sin(p.rot) * s;
          c.globalAlpha = Math.min(1, a * 1.6); c.fillStyle = p.color;
          c.beginPath(); c.moveTo(p.x + cs * 1.7, p.y + sn * 1.7); c.lineTo(p.x - sn * 0.45, p.y + cs * 0.45); c.lineTo(p.x - cs, p.y - sn); c.fill();
          break;
        }
        case 3: { // ember: a soft flickering glow
          const r = p.size * (2.4 + 0.9 * Math.sin(p.rot * 2.7));
          c.globalAlpha = Math.min(1, a * 1.3) * 0.85; c.drawImage(this.glowSprite(p.color), p.x - r, p.y - r, r * 2, r * 2);
          break;
        }
        case 4: { // sparkle: a twinkling four-point star
          const tw = Math.abs(Math.sin(p.rot * 0.7)), r = p.size * (1.6 + 2.6 * tw) * Math.min(1, a * 3);
          c.globalAlpha = Math.min(1, a * 2); c.fillStyle = p.color;
          c.fillRect(p.x - r, p.y - 0.65, r * 2, 1.3); c.fillRect(p.x - 0.65, p.y - r, 1.3, r * 2);
          c.globalAlpha *= 0.55; c.drawImage(this.glowSprite(p.color), p.x - r, p.y - r, r * 2, r * 2);
          break;
        }
        default:
          c.globalAlpha = a; c.fillStyle = p.color; c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    c.globalAlpha = 1;
  },

  // Floating score / status text, in field coordinates: the top layer of the
  // field, over sprites, telegraphs and FX. A text holds full strength and
  // leaves in a quick shrink-and-fade, never lingering as a see-through ghost.
  drawTexts(c) {
    c.save();
    for (const tx of this.texts) {
      const a = tx.age, sp = tx.sp, out = clamp(tx.life / Math.min(0.1, tx.max * 0.2), 0, 1);
      // punchy scale-in that settles fast; the overshoot stays inside the field
      const pop = (a < 0.07 ? 0.45 + 0.65 * (a / 0.07) : a < 0.18 ? 1.1 - 0.1 * ((a - 0.07) / 0.11) : 1) * (0.75 + 0.25 * out);
      const lift = tx.rise * (1 - Math.min(1, a / 0.6)) ** 2;
      const w = sp.w * pop, h = sp.h * pop, m = (sp.w - sp.bw) / 2 * pop - 4;
      const x = clamp(tx.x - w / 2, -m, FIELD_W + m - w), y = tx.y + lift - h / 2;
      c.globalAlpha = Math.min(1, out * 2);
      c.drawImage(sp.cv, x, y, w, h);
      if (a < 0.16) { // a white-hot flare on arrival
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - a / 0.16;
        c.drawImage(sp.cv, x, y, w, h);
        c.globalCompositeOperation = 'source-over';
      }
    }
    c.restore();
  },

  // Full-screen flash, in view coordinates, capped so the art always survives.
  drawFlash(c) {
    if (this.flash <= 0) return;
    const left = clamp(this.flash / this.flash0, 0, 1), k = 1 - left;
    const a = this.rgb(this.flashColor).split(','), b = this.rgb(this.flashTo).split(',');
    const al = Math.min(this.flashCap, this.flash0 * 0.6 * left ** this.flashPow);
    if (al < 0.004) return;
    c.save(); c.globalAlpha = al;
    c.fillStyle = `rgb(${lerp(+a[0], +b[0], k) | 0},${lerp(+a[1], +b[1], k) | 0},${lerp(+a[2], +b[2], k) | 0})`;
    c.fillRect(0, 0, VIEW_W, VIEW_H); c.restore();
  },
};

// ── helpers ───────────────────────────────────────────────────
const fxTint = () => `hsl(${((G.hue | 0) + 160) % 360},100%,72%)`;   // matches the captured-border hue
const fxEnemy = type => (ENEMY[type] || ENEMY.drifter).color;
const fxSmooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
// Hue a moved k of the way toward hue b, the short way round.
function fxMixHue(a, b, k) { const d = ((b - a) % 360 + 540) % 360 - 180; return Math.round((a + d * k + 360) % 360); }
// "MASSIVE! +1000" seen n times -> "MASSIVE ×n  +n000"; "SPLIT!" -> "SPLIT ×n".
function fxMergeLabel(s, n) {
  const m = s.match(/^(.*?)\s*\+(\d[\d,]*)$/);
  if (m && m[1]) return `${m[1].replace(/!+$/, '')} ×${n}  +${+m[2].replace(/,/g, '') * n}`;
  return `${s.replace(/!+$/, '')} ×${n}`;
}
// Half-width of the field strip the tally panel covers (plus a margin):
// stage-clear shimmer stays outside it, so nothing crosses the panel edge.
const FX_PANEL_HW = 282;

// Glow sprites for every colour the game uses are built at load, not on
// the first frame that needs them.
for (const col of ['#ffffff', '#ff3d9e', '#ff4fa8', '#ff5fb4', '#ff2a40', '#ff3a50', '#ff4a5e', '#ff7ac0', '#ff9ad0', '#6fe4ff',
  '#3fe0ff', '#bff4ff', '#ff9a3c', '#ffb15c', '#ffc27a', '#e4fbff', '#d8f7ff', '#ffd2a0', '#7fffd4', '#8dffb4', '#ffd84a',
  '#58e6ff', '#8ff4ff', '#ff8a3a', '#ffd27a', '#9fe6ff', '#ff6ab8', '#ffd0a0', '#7a86b0',
  '#ff6a14', '#ff5a14', '#ffb347', '#ff4a14', '#ffc04a', '#ffc21a', '#ffb000', '#ffe27a', '#fff0b0',
  '#ff1f8f', '#ffd0e8', '#ffd6ec', '#ff2a8c',
  ...Object.values(ENEMY).map(e => e.color)]) FX.glowSprite(col);

// ── event reactions ───────────────────────────────────────────

// A stage's capture colours are known at its start: build their glows now.
const fxCaptureCols = () => { const h = ((G.hue | 0) + 160) % 360; return [fxTint(), `hsl(${h},100%,78%)`, `hsl(${(h + 40) % 360},100%,66%)`, `hsl(${h},100%,58%)`]; };
Bus.on('levelStart', () => {
  FX.reset();
  for (const col of fxCaptureCols()) FX.glowSprite(col);
});

Bus.on('launch', ({ cx, cy, orient, fast }) => {
  const x = (cx + 0.5) * CELL, y = (cy + 0.5) * CELL, col = fast ? '#ffb15c' : '#bff4ff';
  FX.wave({ x, y, r0: 4, r1: 34, life: 0.32, w: 2.5, color: FX.rgb(col) });
  FX.bloom(x, y, 30, col, 0.8, 0.25);
  for (let i = 0; i < 14; i++) {
    const s = i % 2 ? 1 : -1, sp = fxRand(140, 340), lat = fxRand(-50, 50);
    FX.emit(x, y, orient === 'h' ? s * sp : lat, orient === 'h' ? lat : s * sp, fxRand(0.15, 0.35), i % 3 ? col : '#ffffff', fxRand(1, 2), 1, 5);
  }
  FX.gridPush(x, y, 380, 70);
});

Bus.on('armBreak', ({ rect, by, shielded }) => {
  const [x0, y0, x1, y1] = rect, horiz = x1 - x0 >= y1 - y0, len = horiz ? x1 - x0 : y1 - y0;
  const cols = shielded ? ['#ffffff', '#8dffb4', '#8dffb4'] : ['#ffffff', '#bff4ff', '#ff5a6a', '#ff5a6a'];
  // the arm shatters: shards fly off both sides along its whole length
  for (let i = 0, n = clamp(Math.round(len / 4), 12, 70); i < n; i++) {
    const t = fxRand(), side = fxRand() < 0.5 ? -1 : 1, sp = fxRand(60, 280), along = fxRand(-70, 70);
    const px = horiz ? lerp(x0, x1, t) : (x0 + x1) / 2 + fxRand(-4, 4), py = horiz ? (y0 + y1) / 2 + fxRand(-4, 4) : lerp(y0, y1, t);
    FX.emit(px, py, horiz ? along : side * sp, horiz ? side * sp : along, fxRand(0.4, 1), cols[i % cols.length], fxRand(2, 4.5), i % 3 ? 2 : 1, 3);
  }
  const hx = by && Number.isFinite(by.x) ? clamp(by.x, x0, x1) : (x0 + x1) / 2;
  const hy = by && Number.isFinite(by.y) ? clamp(by.y, y0, y1) : (y0 + y1) / 2;
  FX.gridPush(hx, hy, 700, 100);
  if (shielded) {
    FX.wave({ x: hx, y: hy, r0: 6, r1: 70, life: 0.5, w: 3.5, color: '141,255,180' });
    FX.bloom(hx, hy, 60, '#8dffb4', 0.9, 0.4); FX.addShake(6);
    return;
  }
  // red impact flash at the contact point
  FX.bloom(hx, hy, 90, '#ff2a40', 1, 0.45);
  FX.bloom(hx, hy, 30, '#ffffff', 1, 0.2);
  FX.wave({ x: hx, y: hy, r0: 4, r1: 80, life: 0.45, grow: 0.25, w: 5, color: '255,50,70', core: '255,225,225' });
  FX.debris(hx, hy, 24, ['#ffffff', '#ff5a6a', '#ff2a40'], 120, 420, 5, '#ff3a50');
  FX.shake = Math.max(FX.shake, 13); FX.setFlash(0.42, '#ff2040', '#ff2040', 1.4);
});

Bus.on('armComplete', ({ rect }) => {
  FX.addShake(2.5);
  FX.spray(rect, 16, ['#bff4ff', '#ffffff'], 70, [0.25, 0.55], [1, 2.2]);
  const [x0, y0, x1, y1] = rect, horiz = x1 - x0 >= y1 - y0, len = horiz ? x1 - x0 : y1 - y0;
  for (let s = 0; s <= len; s += CELL * 2) FX.gridPush(horiz ? x0 + s : (x0 + x1) / 2, horiz ? (y0 + y1) / 2 : y0 + s, 160, 44);
  FX.walls.push(rect);   // the wall a capture right after this was sealed by
  if (FX.walls.length > 4) FX.walls.shift();
  FX.syncKnown();
});
Bus.on('launch', () => { FX.walls.length = 0; });

// A capture is a coloured event scaled by the land taken: a thick additive
// shockwave in the capture tint with a second ring behind it, a brief tinted
// field flash, and a spray of tinted sparks thrown off both faces of the
// wall that sealed it. Saturated colour and dark shadow edges, never white.
Bus.on('capture', ev => {
  const { x, y, cells } = ev, k = clamp(cells / 300, 0.15, 1.6), kk = Math.min(1, k);
  const cols = fxCaptureCols(), [tint, liteC, alt, deepC] = cols, deep = FX.rgb(deepC), lite = FX.rgb(liteC);
  const region = FX.regionOf(ev);
  FX.syncKnown();
  // a capture the blast itself sealed leaves the moment to the fire
  const blast = !ev.origin && FX.fires.some(f => f.t < 0.05 && Math.hypot(f.x - x, f.y - y) < 4);
  if (blast) return;   // (its reveal front still sweeps the pocket, under the fire)
  FX.zone(x, y, 18 + 10 * kk, 0.5);
  // compact rings that are spent well before the arena's frame; the reveal
  // front (scene) carries the sweep across the land itself
  FX.wave({ x, y, r0: 8, r1: 60 + 90 * kk, life: 0.34 + 0.1 * kk, w: 2.5 + 1.5 * kk, band: 10 + 12 * kk, color: deep, core: lite, a: 0.9, shadow: 0.5 });
  if (k > 0.5) FX.wave({ x, y, r0: 4, r1: 40 + 60 * kk, life: 0.3, grow: 0.12, w: 4, color: deep, core: lite, a: 0.8 });
  FX.bloom(x, y, 40 + 50 * kk, tint, 0.6, 0.3);
  FX.flashField(tint, 0.05 + 0.09 * kk, 0.32 + 0.12 * kk);
  // sparks off both faces of the sealing wall
  const walls = ev.origin ? FX.walls.splice(0) : [];
  let len = 0;
  for (const r of walls) len += Math.max(r[2] - r[0], r[3] - r[1]);
  for (const [x0, y0, x1, y1] of walls) {
    const horiz = x1 - x0 >= y1 - y0, L = horiz ? x1 - x0 : y1 - y0;
    for (let i = 0, n = Math.round((20 + 90 * kk) * L / Math.max(len, 1)); i < n; i++) {
      const t = fxRand(), side = i % 2 ? 1 : -1, sp = fxRand(140, 480) * (0.6 + 0.4 * kk), along = fxRand(-60, 60);
      const px = horiz ? lerp(x0, x1, t) : (x0 + x1) / 2 + side * 5, py = horiz ? (y0 + y1) / 2 + side * 5 : lerp(y0, y1, t);
      FX.emit(px, py, horiz ? along : side * sp, horiz ? side * sp : along, fxRand(0.35, 0.8), cols[i % 4], fxRand(1.6, 3), i % 5 ? 1 : 4, 3.2);
    }
  }
  if (region.length) {
    const box = FX.outline(region, x, y, k, tint);
    // twinkles ride the reveal front; all gone within ~0.75 s
    for (let i = 0, n = Math.min(40, 8 + (region.length / 10) | 0); i < n; i++) {
      const idx = region[(fxRand() * region.length) | 0], px = (idx % COLS + fxRand(0.1, 0.9)) * CELL, py = (((idx / COLS) | 0) + fxRand(0.1, 0.9)) * CELL;
      FX.sparkle(px, py, cols[i % 3], Math.min(0.4, Math.hypot(px - x, py - y) / 900) + fxRand(0, 0.05), fxRand(0.22, 0.36), fxRand(1.2, 1.8));
    }
    if (cells >= 120) FX.bloom(box.cx, box.cy, Math.min(220, Math.max(box.w, box.h) * 0.5), tint, 0.14 + 0.14 * kk, 0.5);
  }
  FX.addShake(3 + 7 * kk);
  FX.gridPush(x, y, 600 + 900 * kk, 150 + 170 * kk);
});

Bus.on('massive', ({ x, y }) => {
  FX.addShake(9);
  FX.bloom(x, y, 120, '#7fffd4', 0.45, 0.45);
});

// The blast reads on any backdrop, bright lava included, through saturated
// colour, thickness and dark outlines rather than white: a billowing
// fireball inside a dark smoke rim, a thick fiery shockwave that snaps out
// to the true blast radius over a dark shadow edge and holds there, a ring
// flash and a heat ring beyond it, dark rock chunks with glowing rims,
// flame streaks and lingering embers in the Volatile's own colours.
Bus.on('detonate', ({ x, y, radius }) => {
  const R = radius || TUNE.volatileBlast;
  FX.addShake(20); FX.setFlash(0.36, '#ffb060', '#ff2a10', 2.2, 2);
  FX.zone(x, y, R + 4, 0.8);
  // the trap is sprung: its TRAPPED! tag gives way to the blast's own labels
  for (const t of FX.texts) if (/^TRAPPED/.test(t.s) && Math.hypot(t.x - x, t.y - y) < R * 1.6) t.life = Math.min(t.life, 0.08);
  FX.fireball(x, y, R, 0.95);
  FX.wave({ x, y, r0: R * 0.25, r1: R, life: 0.8, grow: 0.1, w: 5, band: 26, color: '255,84,16', core: '255,200,90', shadow: 0.9, fade: 'late' });
  FX.wave({ x, y, r0: R * 0.96, r1: R * 1.08, life: 0.3, grow: 0.3, delay: 0.08, w: 8, color: '255,140,30', core: '255,214,120', a: 0.85 });
  FX.wave({ x, y, r0: R, r1: R * 1.9, life: 0.55, lin: true, delay: 0.06, w: 2, band: 10, color: '255,96,40', core: '255,170,100', a: 0.55, shadow: 0.5 });
  FX.bloom(x, y, R * 0.9, '#ff5a14', 0.5, 0.35);
  FX.rays(x, y, 9, R * 1.15, 6, '#ff4a10', 0.3, '#ff9a3c');
  FX.debris(x, y, 40, ['#ffd27a', '#ff9a3c', '#ff5a1a', '#ff7a52'], 260, 900, 0);
  for (let i = 0; i < 16; i++) { // rock chunks: dark bodies with hot rims
    const a = fxRand(0, 6.28), sp = fxRand(170, 540);
    FX.emit(x + Math.cos(a) * 6, y + Math.sin(a) * 6, Math.cos(a) * sp, Math.sin(a) * sp, fxRand(0.6, 1.1), i % 3 ? '#ff8a2a' : '#ffc04a', fxRand(2.6, 5.2), 5, 2.6);
  }
  for (let i = 0; i < 30; i++) { // embers drifting out of the fire
    const a = fxRand(0, 6.28), sp = fxRand(30, 280);
    FX.emit(x + Math.cos(a) * fxRand(0, 20), y + Math.sin(a) * fxRand(0, 20), Math.cos(a) * sp, Math.sin(a) * sp, fxRand(0.8, 1.8), ['#ff8a2a', '#ffb347', '#ff4a14'][i % 3], fxRand(1.4, 2.8), 3, 2);
  }
  FX.gridPush(x, y, 2400, R * 2.6);
});

Bus.on('kill', ({ x, y, type }) => FX.pop(x, y, fxEnemy(type), 1.1));
Bus.on('startle', ({ enemy }) => FX.burst(enemy.x, enemy.y, ENEMY.skitter.color, 8, 140));
Bus.on('split', ({ x, y }) => {
  FX.wave({ x, y, r0: 4, r1: 40, life: 0.4, w: 3, color: '141,255,122' });
  FX.burst(x, y, ENEMY.splitter.color, 18, 180);
  FX.gridPush(x, y, 300, 60);
});
Bus.on('spawn', ({ x, y, type }) => {
  FX.wave({ x, y, r0: 30, r1: 4, life: 0.35, w: 2, color: FX.rgb(fxEnemy(type)) });
  FX.burst(x, y, fxEnemy(type), 8, 90);
});
Bus.on('trapped', ({ enemy }) => {
  // flag the blast reach the moment the fuse lights
  FX.wave({ x: enemy.x, y: enemy.y, r0: TUNE.volatileBlast * 1.35, r1: TUNE.volatileBlast, life: 0.5, grow: 0.3, w: 2.5, color: '255,110,60' });
});
Bus.on('lockdown', ({ enemy }) => {
  FX.wave({ x: enemy.x, y: enemy.y, r0: 46, r1: 10, life: 0.5, w: 3, color: '159,230,255' });
  for (let i = 0; i < 10; i++) FX.sparkle(enemy.x + fxRand(-20, 20), enemy.y + fxRand(-20, 20), '#9fe6ff', fxRand(0, 0.2));
});
Bus.on('pickup', ({ x, y, color }) => {
  const c = color || '#ffffff', rgb = FX.rgb(c);
  FX.wave({ x, y, r0: 4, r1: 54, life: 0.45, w: 3.5, color: rgb });
  FX.wave({ x, y, r0: 2, r1: 28, life: 0.35, delay: 0.06, w: 2, color: rgb });
  FX.bloom(x, y, 46, c, 1, 0.35);
  FX.debris(x, y, 22, ['#ffffff', c, c], 80, 300);
  for (let i = 0; i < 8; i++) FX.sparkle(x + fxRand(-18, 18), y + fxRand(-18, 18), c, fxRand(0, 0.15));
  FX.gridPush(x, y, 300, 60);
});
Bus.on('pickupSpawn', ({ x, y, color }) => {
  FX.wave({ x, y, r0: 28, r1: 6, life: 0.4, w: 2, color: FX.rgb(color || '#ffffff') });
  FX.burst(x, y, color || '#ffffff', 10, 80);
});
Bus.on('pickupExpire', ({ x, y, color }) => FX.burst(x, y, color || '#7a86b0', 8, 60));
Bus.on('sparkDie', ({ x, y }) => { FX.burst(x, y, '#ff7ac0', 6, 90); FX.bloom(x, y, 14, '#ff4fa8', 0.7, 0.2); });

Bus.on('bossTele', ({ boss }) => FX.wave({ x: boss.x, y: boss.y, r0: boss.r * 4, r1: boss.r * 1.6, life: 0.4, w: 2, color: '255,79,168', core: '255,170,215', a: 0.8 }));
// muzzle flash at the rim for every spark in the volley just fired
Bus.on('bossSparks', ({ boss, n }) => {
  if (!boss) return;
  const list = G.sparks.slice(-(n || 0)).filter(s => Math.hypot(s.x - boss.x, s.y - boss.y) < boss.r + 24);
  for (const s of list) {
    // Small, short muzzle pops: a full ring of big blooms stacks into a
    // white disc that washes out the boss and any minion beside it.
    FX.bloom(s.x, s.y, 12, '#ff5fb4', 0.5, 0.12);
    const sp = Math.hypot(s.vx, s.vy) || 1;
    for (let i = 0; i < 3; i++) FX.emit(s.x, s.y, s.vx / sp * fxRand(160, 320) + fxRand(-40, 40), s.vy / sp * fxRand(160, 320) + fxRand(-40, 40), fxRand(0.12, 0.25), i ? '#ff9ad0' : '#ffffff', 1.6, 1, 4);
  }
  // a thin, quick recoil ring that is gone before the next ring's ghosts
  // and lanes (just outside the shell) need to be read
  FX.wave({ x: boss.x, y: boss.y, r0: boss.r * 0.9, r1: boss.r * 1.7, life: 0.14, w: 1.2, color: '255,79,168', core: '255,140,200', a: 0.7 });
  FX.bloom(boss.x, boss.y, boss.r * 1.3, '#ff4fa8', 0.25, 0.14);
  FX.gridPush(boss.x, boss.y, 1400, boss.r * 7);
  FX.addShake(3);
});
Bus.on('bossHatch', ({ boss, type }) => FX.burst(boss.x, boss.y, fxEnemy(type), 14, 160));
Bus.on('bossHurt', ({ boss }) => {
  FX.wave({ x: boss.x, y: boss.y, r0: boss.r, r1: boss.r * 2.2, life: 0.35, w: 3, color: '255,255,255' });
  FX.gridPush(boss.x, boss.y, 900, boss.r * 5); FX.addShake(4);
});
Bus.on('bossPhase', ({ boss, phase }) => {
  FX.shake = Math.max(FX.shake, 16);
  const col = phase >= 3 ? '255,40,40' : '255,122,0';
  FX.setFlash(0.35, phase >= 3 ? '#ff2a2a' : '#ff7a00', '#ff0077', 1.5);
  if (boss) {
    FX.wave({ x: boss.x, y: boss.y, r0: boss.r, r1: 520, life: 0.9, w: 7, color: col });
    FX.wave({ x: boss.x, y: boss.y, r0: boss.r, r1: 320, life: 0.7, delay: 0.12, w: 4, color: '255,79,168' });
    FX.rays(boss.x, boss.y, 9, 360, 12, `rgb(${col})`, 0.7);
    FX.debris(boss.x, boss.y, 40, ['#ffffff', '#ff4fa8', `rgb(${col})`], 150, 520, 10, '#ff4fa8');
    FX.gridPush(boss.x, boss.y, 2600, 300);
  }
});
Bus.on('bossCrushed', ({ boss }) => {
  FX.shake = Math.max(FX.shake, 14); FX.setFlash(0.3, '#ffd0e8', '#ff4fa8', 2);
  if (!boss) return;
  FX.wave({ x: boss.x, y: boss.y, r0: boss.r * 3, r1: boss.r, life: 0.4, w: 4, color: '255,79,168', shadow: 0.5 });
  FX.throeT = 0.05;
});
// The climax. The lead shockwave travels at exactly the reveal speed (cells
// uncover at d / 1100 s), so the ring visibly peels the painting open as it
// goes; echo rings follow over revealed art. A brief, capped flash, a
// starburst, a debris field, lingering embers and a grid slam. Every bright
// ring has a dark shadow edge, so the art keeps its detail and contrast.
Bus.on('bossDefeated', ({ x, y }) => {
  const tint = `hsl(${G.hue | 0},100%,64%)`, r = (G.boss && G.boss.r) || 28;
  FX.kill = { x, y, r, t: 0 };   // the field steps back into the dark while the burst blooms (scene)
  // white-hot for two or three frames (capped), then a pink afterglow
  FX.shake = Math.max(FX.shake, 28); FX.setFlash(1, '#ffffff', '#ffd6ec', 3, 6, 0.5);
  for (const t of FX.texts) t.life = Math.min(t.life, 0.1);   // the banner and the burst own the moment
  FX.wave({ x, y, r0: 0, r1: 1100 * 1.05, life: 1.05, lin: true, w: 5, color: '255,79,168', core: '255,255,255', shadow: 0.7, fade: 'late' });
  FX.wave({ x, y, r0: 0, r1: 1100 * 0.9, life: 0.9, lin: true, delay: 0.12, w: 2.4, color: '255,216,74', core: '255,244,210', shadow: 0.4, fade: 'late' });
  FX.wave({ x, y, r0: 0, r1: 1100 * 0.75, life: 0.75, lin: true, delay: 0.24, w: 1.4, color: FX.rgb(tint), core: '255,210,235', a: 0.7 });
  FX.wave({ x, y, r0: 10, r1: 150, life: 0.34, grow: 0.1, fill: true, w: 4, color: '255,79,168', core: '255,235,245' });
  // a magenta bloom with a white-hot heart that outlasts the flash (soft
  // light, no disc edge), so the still frames after the kill glow
  FX.bloom(x, y, 290, '#ff1f8f', 0.8, 1.15);
  FX.bloom(x, y, 80, '#ffffff', 1, 0.65);
  FX.rays(x, y, 12, 480, 8, '#ff7ac0', 0.7);
  FX.shell(x, y, r, 12);   // its armour flies apart
  FX.debris(x, y, 150, ['#ffffff', '#ff4fa8', '#ff9ad0', tint, '#ffd84a'], 260, 1150, 0);
  for (let i = 0; i < 70; i++) { // embers that drift and linger after the blast
    const a = fxRand(0, 6.28), s = fxRand(30, 260);
    FX.emit(x + Math.cos(a) * fxRand(0, 40), y + Math.sin(a) * fxRand(0, 40), Math.cos(a) * s, Math.sin(a) * s, fxRand(1.4, 3.2), i % 3 ? '#ff6ab8' : '#ffd0a0', fxRand(1.6, 3.4), 3, 1.2);
  }
  FX.gridPush(x, y, 5200, 700);
});
Bus.on('levelClear', () => {
  for (const t of FX.texts) t.life = Math.min(t.life, 0.3);   // clear the stage for the tally
  FX.wave({ x: FIELD_W / 2, y: FIELD_H / 2, r0: 20, r1: 700, life: 1, w: 6, color: '141,255,180' });
  for (let i = 0; i < 40; i++) { // in the strips either side of the tally panel
    const x = i % 2 ? fxRand(30, FIELD_W / 2 - FX_PANEL_HW) : fxRand(FIELD_W / 2 + FX_PANEL_HW, FIELD_W - 30);
    FX.sparkle(x, fxRand(30, FIELD_H - 30), i % 3 ? '#ffffff' : '#8dffb4', fxRand(0, 0.6), fxRand(0.8, 1.6), fxRand(1.2, 2));
  }
  FX.gridPush(FIELD_W / 2, FIELD_H / 2, 1800, 600);
});
Bus.on('gameOver', () => {
  FX.setFlash(0.6, '#ff2040', '#300010', 0.8); FX.addShake(18);
  FX.gridPush(FIELD_W / 2, FIELD_H / 2, -2600, 600);
});
