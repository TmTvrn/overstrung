'use strict';
// ─────────────────────────────────────────────────────────────
//  World: the grid, movement, walls, creatures, the Warden, gifts.
//  Nothing here draws. It emits what happened on the Bus.
// ─────────────────────────────────────────────────────────────

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const mid = c => (c + 0.5) * CELL;           // centre of a cell, in field pixels

// Rules emit, presentation listens (fx.js, audio.js). Handlers run in order.
const Bus = {
  on(ev, fn) { (this[`$${ev}`] || (this[`$${ev}`] = [])).push(fn); },
  emit(ev, data = {}) { const hs = this[`$${ev}`]; if (hs) for (const h of hs) h(data); },
};

// ── Grid ────────────────────────────────────────────────────
class Grid {
  constructor() { this.c = new Uint8Array(COLS * ROWS); this.reset(); }
  reset() {
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      this.c[y * COLS + x] = x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1 ? 1 : 0;
    }
    this.filled = 0;
  }
  get(x, y) { return x < 0 || y < 0 || x >= COLS || y >= ROWS ? 1 : this.c[y * COLS + x]; }
  fill(i) { if (this.c[i]) return false; this.c[i] = 1; this.filled++; return true; }
  frac() { return this.filled / INTERIOR; }

  // Label every open region: { label[], cells[[idx…]] }
  regions() {
    const label = new Int32Array(COLS * ROWS).fill(-1), cells = [], stack = [];
    for (let i = 0; i < this.c.length; i++) {
      if (this.c[i] || label[i] >= 0) continue;
      const id = cells.length, list = [];
      label[i] = id; stack.push(i);
      while (stack.length) {
        const j = stack.pop(); list.push(j);
        // the rim is always solid, so neighbours never wrap
        for (const n of [j - 1, j + 1, j - COLS, j + COLS]) if (!this.c[n] && label[n] < 0) { label[n] = id; stack.push(n); }
      }
      cells.push(list);
    }
    return { label, cells };
  }
}

// ── Movement ────────────────────────────────────────────────
function circleRect(x, y, r, x0, y0, x1, y1) {
  const dx = x - clamp(x, x0, x1), dy = y - clamp(y, y0, y1);
  return dx * dx + dy * dy < r * r;
}

function eachSolid(x, y, r, grid, fn) {
  const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), y0 = Math.floor((y - r) / CELL), y1 = Math.floor((y + r) / CELL);
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    if (!grid.get(cx, cy)) continue;
    const dx = x - clamp(x, cx * CELL, cx * CELL + CELL), dy = y - clamp(y, cy * CELL, cy * CELL + CELL);
    if (dx * dx + dy * dy < r * r && fn(dx, dy)) return true;
  }
  return false;
}
const hitsSolid = (x, y, r, grid) => eachSolid(x, y, r, grid, () => true);

// Move a round body, reflecting off solid cells. Returns 1 | 2 for x | y bounces.
function moveBody(e, dt, grid) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(e.vx), Math.abs(e.vy)) * dt / 3)), h = dt / steps;
  let hit = 0;
  for (let i = 0; i < steps; i++) {
    e.x += e.vx * h; if (hitsSolid(e.x, e.y, e.r, grid)) { e.x -= e.vx * h; e.vx = -e.vx; hit |= 1; }
    e.y += e.vy * h; if (hitsSolid(e.x, e.y, e.r, grid)) { e.y -= e.vy * h; e.vy = -e.vy; hit |= 2; }
  }
  return hit;
}

// A wall just closed against this body: nudge it clear along the contact
// normal, never through to the other side. False if there is no room for it.
function pushOut(e, grid) {
  for (let k = 0; k < 24; k++) {
    let best = 0, nx = 0, ny = 0;
    eachSolid(e.x, e.y, e.r, grid, (dx, dy) => {
      const d = Math.hypot(dx, dy), pen = e.r - d;
      if (d > 0 && pen > best) { best = pen; nx = dx / d; ny = dy / d; }
    });
    if (!best) break;
    e.x += nx * (best + 0.01); e.y += ny * (best + 0.01);
  }
  if (!hitsSolid(e.x, e.y, e.r, grid)) return true;
  if (e.r * 2 < CELL) {                       // small bodies always fit their own cell
    const cx = Math.floor(e.x / CELL), cy = Math.floor(e.y / CELL);
    if (!grid.get(cx, cy)) { e.x = mid(cx); e.y = mid(cy); return true; }
  }
  return false;
}

// A heading that never runs along an axis: those read as stuck.
function diagonal(speed, a = rand(0.35, 1.22) + Math.floor(Math.random() * 4) * Math.PI / 2) {
  let x = Math.cos(a), y = Math.sin(a);
  if (Math.abs(x) < 0.3) x = 0.3 * (Math.sign(x) || 1);
  if (Math.abs(y) < 0.3) y = 0.3 * (Math.sign(y) || 1);
  const k = speed / Math.hypot(x, y);
  return [x * k, y * k];
}

// ── Walls ───────────────────────────────────────────────────
// One launch grows two arms from the origin cell. Each turns solid when it
// reaches something, and each can be broken on its own.
class Arm {
  constructor(ox, oy, dx, dy, swift) {
    this.ox = ox; this.oy = oy; this.dx = dx; this.dy = dy; this.swift = swift;
    this.len = 0.5; this.done = false; this.dead = false;
    let n = 1; while (!G.grid.get(ox + dx * n, oy + dy * n)) n++;
    this.reach = n;                            // cells until it meets something
  }
  get full() { return this.len >= this.reach - 0.5; }
  grow(d, grid) {
    // the way ahead can close while it grows (its twin just sealed something)
    let n = 1; while (n < this.reach && !grid.get(this.ox + this.dx * n, this.oy + this.dy * n)) n++;
    this.reach = n;
    this.len = Math.min(this.len + d / CELL, this.reach - 0.5);
  }
  tip() { return [mid(this.ox) + this.dx * this.len * CELL, mid(this.oy) + this.dy * this.len * CELL]; }
  rect() {
    const x = mid(this.ox), y = mid(this.oy), [tx, ty] = this.tip(), h = CELL / 2;
    return this.dx ? [Math.min(x, tx), y - h, Math.max(x, tx), y + h] : [x - h, Math.min(y, ty), x + h, Math.max(y, ty)];
  }
  cells() { return Array.from({ length: this.reach }, (_, i) => (this.oy + this.dy * i) * COLS + this.ox + this.dx * i); }
}

// ── Creatures ───────────────────────────────────────────────
class Creature {
  constructor(type, x, y, tempo = 1) {
    const d = ENEMY[type];
    this.type = type; this.x = x; this.y = y; this.r = d.r; this.hit = d.hit;
    this.cruise = d.speed * tempo;
    [this.vx, this.vy] = diagonal(this.cruise);
    this.t = Math.random() * 10; this.born = 0; this.dead = false;
    this.dash = 0;                             // Skitter: seconds of flight left
    this.fuse = -1;                            // Volatile: seconds left once lit
    this.wander = rand(0.3, 0.9);
    this.cornered = false; this.room = INTERIOR;
    this.bump = 0; this.bumpAxis = 0;          // squash after a bounce
    this.trail = [];
  }
  get solid() { return this.born > 0.35; }     // newborns can't break a wall yet
  get speed() { return Math.hypot(this.vx, this.vy); }
  setSpeed(s) { const k = s / (this.speed || 1); this.vx *= k; this.vy *= k; }

  update(dt, g) {
    this.t += dt; this.born += dt; this.dash = Math.max(0, this.dash - dt); this.bump = Math.max(0, this.bump - dt * 6);
    const slow = g.hush > 0 ? TUNE.hushSlow : 1;

    if (this.type === 'volatile') {
      if ((this.wander -= dt * slow) <= 0) {
        this.wander = rand(0.3, 0.8);
        [this.vx, this.vy] = diagonal(this.cruise * rand(0.8, 1.2), Math.atan2(this.vy, this.vx) + rand(-0.7, 0.7));
      }
      if (this.fuse >= 0) {
        const was = this.fuse; this.fuse -= dt;
        if (Math.floor(was * 7) !== Math.floor(this.fuse * 7)) g.sound('fuse', 1 - this.fuse / TUNE.fuse);
        if (this.fuse <= 0) { g.detonate(this); return; }
      }
    } else if (this.type === 'seeker') {
      const [tx, ty] = g.nearestTip(this.x, this.y) || [mid(g.cursor.cx), mid(g.cursor.cy)];
      const now = Math.atan2(this.vy, this.vx), want = Math.atan2(ty - this.y, tx - this.x);
      const turn = ((want - now + Math.PI * 3) % TAU) - Math.PI, max = TUNE.seekerTurn * dt * slow;
      const a = now + clamp(turn, -max, max);
      this.vx = Math.cos(a) * this.cruise; this.vy = Math.sin(a) * this.cruise;
    } else {
      this.setSpeed(lerp(this.speed, this.cruise * (this.dash > 0 ? 1.9 : 1), Math.min(1, dt * 4)));
    }

    const hit = moveBody(this, dt * slow, g.grid);
    if (hit) { this.bump = 1; this.bumpAxis = hit; g.sound('bounce', this.type); }
    this.trail.push(this.x, this.y); if (this.trail.length > 28) this.trail.splice(0, 2);
  }

  // Skitters flee square away from a new wall, keeping their drift along it.
  // Predictable on purpose: it makes them something you can herd.
  flee(orient, ox, oy) {
    const s = this.cruise, out = orient === 'h' ? Math.sign(this.y - oy) || 1 : Math.sign(this.x - ox) || 1;
    if (orient === 'h') { this.vy = out * s; this.vx = Math.sign(this.vx || 1) * s * 0.45; }
    else { this.vx = out * s; this.vy = Math.sign(this.vy || 1) * s * 0.45; }
    this.dash = 0.7;
  }
}

// ── The Warden ──────────────────────────────────────────────
class Warden {
  constructor(x, y, tempo = 1) {
    this.type = 'warden'; this.x = x; this.y = y; this.r = ENEMY.warden.r; this.hit = ENEMY.warden.hit;
    this.cruise = ENEMY.warden.speed * tempo;
    [this.vx, this.vy] = diagonal(this.cruise);
    this.t = 0; this.phase = 1; this.phaseT = 99; this.hurt = 0; this.dead = false; this.solid = true;
    this.volleyT = 4; this.hatchT = 7; this.rageT = 1.5; this.brace = 1;
    this.tele = 0; this.volley = null;         // wind-up seconds left, and exactly what it will fire
    this.ringsLeft = 0; this.ringT = 0; this.recoil = 0;
    this.area = INTERIOR; this.dying = -1;
  }
  get P() { return ENEMY.warden.phases[this.phase]; }
  get hp() { const k = ENEMY.warden.crushArea; return clamp((this.area - k) / (INTERIOR - k), 0, 1); }

  update(dt, g) {
    this.t += dt; this.phaseT += dt; this.hurt = Math.max(0, this.hurt - dt); this.recoil = Math.max(0, this.recoil - dt * 4);
    if (this.dying >= 0) { this.dying += dt; if (this.dying > 1.9) g.wardenFalls(this); return; }
    const P = this.P, sdt = dt * (g.hush > 0 ? 0.25 : 1), busy = this.tele > 0 || this.ringsLeft > 0;

    this.brace = lerp(this.brace, busy ? ENEMY.warden.brace : 1, Math.min(1, dt * 10));
    if (P.rage && !busy && (this.rageT -= sdt) <= 0) {
      this.rageT = rand(1.1, 1.9);
      [this.vx, this.vy] = diagonal(1, Math.atan2(this.vy, this.vx) + rand(0.3, 0.7) * (Math.random() < 0.5 ? -1 : 1));
    }
    const k = this.cruise * P.speed * this.brace / (Math.hypot(this.vx, this.vy) || 1);
    this.vx *= k; this.vy *= k;
    moveBody(this, dt * (g.hush > 0 ? TUNE.hushSlow : 1), g.grid);

    if ((this.volleyT -= sdt) <= 0 && !busy) this.windUp(g);
    if (this.tele > 0 && (this.tele -= sdt) <= 0) { this.tele = 0; this.ringsLeft = this.volley.rings; this.ringT = 0; this.volleyT = P.cooldown; }
    if (this.ringsLeft > 0) for (this.ringT -= sdt; this.ringsLeft > 0 && this.ringT <= 0; this.ringT += ENEMY.warden.ringGap) this.fire(g, this.volley.rings - this.ringsLeft--);

    if ((this.hatchT -= sdt) <= 0) {
      this.hatchT = P.hatch;
      if (g.enemies.length < P.crowd) g.hatch(this.phase >= 3 && Math.random() < 0.5 ? 'skitter' : this.phase >= 2 && Math.random() < 0.3 ? 'seeker' : 'drifter', this);
    }
  }
  windUp(g) {
    const P = this.P, lane = TAU / P.n, step = P.step * lane;
    let off = Math.random() * lane;
    if (P.aim) off = Math.atan2(mid(g.cursor.cy) - this.y, mid(g.cursor.cx) - this.x);
    this.volley = { n: P.n, rings: P.rings, off, step, speed: P.spark, tele: P.tele };
    this.tele = P.tele;
    g.sound('charge', P.tele);
  }
  // lane i of ring k points this way
  lane(k, i) { const v = this.volley; return v.off + k * v.step + i / v.n * TAU; }
  fire(g, k) {
    for (let i = 0; i < this.volley.n; i++) {
      const a = this.lane(k, i), ca = Math.cos(a), sa = Math.sin(a), s = this.volley.speed;
      g.sparks.push({ x: this.x + ca * this.r, y: this.y + sa * this.r, vx: ca * s, vy: sa * s, r: 4, t: 0, color: this.P.color, dead: false });
    }
    this.recoil = 1;
    g.sound('volley', k);
    Bus.emit('volley', { boss: this });
  }
  // Its room shrank to `cells` (0: it no longer fits at all).
  confine(cells, g) {
    if (this.dying >= 0 || cells >= this.area) return;
    this.area = cells; this.hurt = 0.4;
    if (cells <= ENEMY.warden.crushArea) {
      this.dying = 0; this.tele = 0; this.ringsLeft = 0;
      for (const s of g.sparks) s.dead = true;
      g.hitStop(0.2); g.sound('crush');
      Bus.emit('crushed', { boss: this });
      return;
    }
    const phase = this.hp <= 0.3 ? 3 : this.hp <= 0.62 ? 2 : 1;
    if (phase > this.phase) {
      this.phase = phase; this.phaseT = 0; this.volleyT = Math.min(this.volleyT, 1);
      g.hitStop(0.12); g.sound('phase', phase);
      g.hatch('drifter', this);
      Bus.emit('phase', { boss: this, phase });
    }
  }
}

// ── Gifts ───────────────────────────────────────────────────
// Drifting lights. Touch one with a growing wall, or close one in, to take it.
class Gift {
  constructor(kind, x, y) {
    this.kind = kind; this.x = x; this.y = y; this.r = 7.9; this.dead = false; this.t = 0;
    this.life = TUNE.giftLife; [this.vx, this.vy] = diagonal(42);
  }
  update(dt, g) { this.t += dt; if ((this.life -= dt) <= 0) this.dead = true; else moveBody(this, dt, g.grid); }
}
