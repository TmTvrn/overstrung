'use strict';
// ─────────────────────────────────────────────────────────────
//  Game: state machine, rules, input, HUD and main loop.
// ─────────────────────────────────────────────────────────────

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let viewScale = 1;

function resize() {
  const s = Math.min(innerWidth / VIEW_W, innerHeight / VIEW_H);
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = Math.floor(VIEW_W * s) + 'px';
  canvas.style.height = Math.floor(VIEW_H * s) + 'px';
  canvas.width = Math.round(VIEW_W * s * dpr); canvas.height = Math.round(VIEW_H * s * dpr);
  viewScale = s * dpr;
}
addEventListener('resize', resize); resize();

const Save = {
  data: { best: 0, furthest: 0, endless: false, music: true, sfx: true },
  load() { try { Object.assign(this.data, JSON.parse((localStorage.getItem('barrack.save') || localStorage.getItem('bulwark.save')) || '{}')); } catch (e) { } },
  write() { try { localStorage.setItem('barrack.save', JSON.stringify(this.data)); } catch (e) { } },
};
Save.load();
Sound.sfxOn = Save.data.sfx; Sound.musicOn = Save.data.music;

const G = {
  state: 'title', clock: 0, stateT: 0,
  grid: new Grid(),
  enemies: [], boss: null, pickups: [], sparks: [], arms: [],
  cursor: { cx: 24, cy: 16, orient: 'v' },
  mouse: { x: 0, y: 0, seen: false },
  keysHeld: {}, repeatT: 0, repeatDir: null,
  lives: 0, score: 0, levelScore: 0, levelMult: 1, levelIndex: 0, level: null,
  chain: 0, lastCapture: -99, levelTime: 0,
  chainT: 0,               // seconds left to extend the chain (0 = no chain running)
  overdrive: 0, stasis: 0, lightning: 0, shield: false,
  freeze: 0,               // hit-stop: seconds of frozen simulation (FX keeps running)
  giftsLeft: 0, giftT: 0, coinT: 0,
  reveal: null, bgLayer: null, fillLayer: null, fillCtx: null, shown: new Uint8Array(COLS * ROWS),
  pending: [], pops: [], edgePath: null, edgeDirty: true,
  menu: null, tally: null, dyingT: 0, deco: [],

  // ── lifecycle ───────────────────────────────────────────
  newRun(levelIndex, keepScore) {
    this.lives = TUNE.startLives;
    if (!keepScore) this.score = 0;
    this.loadLevel(levelIndex);
  },

  isEndless() { return this.levelIndex >= LEVELS.length; },
  stageLabel() {
    return this.isEndless() ? `ENDLESS ${this.levelIndex - LEVELS.length + 1}` : `STAGE ${this.levelIndex + 1}`;
  },

  loadLevel(i) {
    this.levelIndex = i;
    this.level = i < LEVELS.length ? LEVELS[i] : endlessLevel(i - LEVELS.length + 1);
    const L = this.level;
    const speedMul = L.speedMul || 1;
    this.grid.reset();
    this.enemies = []; this.boss = null; this.pickups = []; this.sparks = []; this.arms = [];
    this.levelScore = 0; this.levelMult = 1; this.chain = 0; this.chainT = 0; this.lastCapture = -99; this.levelTime = 0;
    this.freeze = 0; this.clearAt = 0; this.overdrive = 0; this.stasis = 0; this.lightning = 0; this.shield = false;
    this.giftsLeft = L.gifts; this.giftT = rand(5, 9); this.coinT = rand(10, 15);
    const hue = levelHue(i);
    this.hue = hue;
    this.reveal = revealFor(i, hue, !!L.boss);
    // A backdrop still downloading swaps in as soon as it arrives.
    if (!revealReady(i)) onRevealReady(i, () => { if (this.levelIndex === i && this.state !== 'title') this.refreshReveal(); });
    this.bgLayer = genBackground(hue);
    [this.fillLayer, this.fillCtx] = makeLayer();
    this.shown.fill(0); this.pending = []; this.pops = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (this.grid.get(x, y)) this.showCell(x, y);

    const spots = [];
    const place = (r, minD) => {
      for (let tries = 0; tries < 400; tries++) {
        const x = rand(CELL * 3, FIELD_W - CELL * 3), y = rand(CELL * 3, FIELD_H - CELL * 3);
        if (spots.every(([sx, sy]) => Math.hypot(sx - x, sy - y) > minD)) { spots.push([x, y]); return [x, y]; }
      }
      return [FIELD_W / 2 + rand(-50, 50), FIELD_H / 2 + rand(-50, 50)];
    };
    if (L.boss) {
      this.boss = new Warden(FIELD_W / 2, FIELD_H / 2, speedMul);
      spots.push([FIELD_W / 2, FIELD_H / 2]); spots.push([FIELD_W / 2 + 1, FIELD_H / 2]);
      this.boss.startArea = INTERIOR; this.boss.area = INTERIOR; this.boss.spawnT = 0;
    }
    for (const [type, n] of Object.entries(L.enemies)) {
      for (let k = 0; k < n; k++) {
        const [x, y] = place(8, L.boss ? 110 : 90);
        const e = new Enemy(type, x, y, speedMul); e.spawnT = 0;
        this.enemies.push(e);
      }
    }
    this.cursor.cx = COLS >> 1; this.cursor.cy = ROWS >> 1;
    Music.setMood(L.boss ? 'boss' : 'calm');
    Bus.emit('levelStart', { index: i, level: L });
    this.setState('intro');
  },

  refreshReveal() {
    this.reveal = revealFor(this.levelIndex, this.hue, !!this.level.boss);
    [this.fillLayer, this.fillCtx] = makeLayer();
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (!this.shown[y * COLS + x]) continue;
      drawTile(this.fillCtx, this.reveal, x, y, x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1, this.hue);
    }
  },

  setState(s) {
    const from = this.state;
    this.state = s; this.stateT = 0; this.menu = null;
    Bus.emit('stateChange', { from, to: s });
    if (s === 'title') { Music.setMood('title'); this.buildTitleMenu(); this.makeDeco(); }
    if (s === 'paused') this.menu = makeMenu([
      ['RESUME', () => this.setState('play')],
      ['RESTART STAGE', () => { this.lives = Math.max(this.lives, TUNE.startLives); this.loadLevel(this.levelIndex); }],
      [`MUSIC: ${Sound.musicOn ? 'ON' : 'OFF'}`, () => { toggleMusic(); this.setState('paused'); this.menu.sel = 2; }],
      [`SOUND: ${Sound.sfxOn ? 'ON' : 'OFF'}`, () => { toggleSfx(); this.setState('paused'); this.menu.sel = 3; }],
      ['QUIT TO TITLE', () => this.setState('title')],
    ], 300);
    if (s === 'over') this.menu = makeMenu([
      [`RETRY ${this.stageLabel()}`, () => { this.newRun(this.levelIndex, false); }],
      ['TITLE', () => this.setState('title')],
    ], 380);
    if (s === 'victory') this.menu = makeMenu([
      ['ENDLESS MODE', () => { this.lives = Math.max(this.lives, TUNE.startLives); this.loadLevel(LEVELS.length); }],
      ['TITLE', () => this.setState('title')],
    ], 420);
  },

  buildTitleMenu() {
    const items = [['NEW GAME', () => this.newRun(0)]];
    const f = Math.min(Save.data.furthest, LEVELS.length - 1);
    if (f > 0) items.push([`CONTINUE · STAGE ${f + 1}`, () => this.newRun(f)]);
    if (Save.data.endless) items.push(['ENDLESS MODE', () => this.newRun(LEVELS.length)]);
    items.push([`MUSIC: ${Sound.musicOn ? 'ON' : 'OFF'}`, () => { toggleMusic(); this.buildTitleMenu(); this.menu.sel = items.length - 2; }]);
    items.push([`SOUND: ${Sound.sfxOn ? 'ON' : 'OFF'}`, () => { toggleSfx(); this.buildTitleMenu(); this.menu.sel = items.length - 1; }]);
    this.menu = makeMenu(items, 292);
  },

  makeDeco() {
    this.grid.reset();
    this.deco = [];
    const types = ['drifter', 'skitter', 'splitter', 'volatile', 'seeker', 'drifter', 'skitter', 'seeker'];
    types.forEach(t => this.deco.push(new Enemy(t, rand(60, FIELD_W - 60), rand(60, FIELD_H - 60), 0.7)));
    this.hue = THEME.baseHue;
    this.bgLayer = genBackground(this.hue);
  },

  // ── wall building ──────────────────────────────────────
  launch() {
    const { cx, cy, orient } = this.cursor;
    if (this.arms.length) { Sound.play('deny'); return; }
    if (this.grid.get(cx, cy)) { Sound.play('deny'); this.floatText((cx + 0.5) * CELL, (cy + 0.5) * CELL - 10, 'BLOCKED', '#ff8080', 0.5, 11); return; }
    const fast = this.overdrive > 0;
    if (fast) this.overdrive--;
    const mk = (dx, dy) => { const a = new Arm(cx, cy, dx, dy); a.fast = fast; return a; };
    this.arms = orient === 'h' ? [mk(-1, 0), mk(1, 0)] : [mk(0, -1), mk(0, 1)];
    Sound.play('build');
    Bus.emit('launch', { cx, cy, orient, fast });
    // Skitters near the launch point get spooked
    const ox = (cx + 0.5) * CELL, oy = (cy + 0.5) * CELL;
    for (const e of this.enemies) {
      if (e.type !== 'skitter' || e.dead) continue;
      const perp = orient === 'h' ? Math.abs(e.y - oy) : Math.abs(e.x - ox);
      if (Math.hypot(e.x - ox, e.y - oy) < TUNE.skitterRadius || perp < CELL * 2.5) {
        e.startle(); Sound.play('skitter');
        Bus.emit('startle', { enemy: e });
      }
    }
  },

  rotate() {
    this.cursor.orient = this.cursor.orient === 'h' ? 'v' : 'h';
    Sound.play('rotate');
  },

  hostiles() {
    const out = this.enemies.filter(e => !e.dead);
    if (this.boss && !this.boss.dead && this.boss.dying < 0) out.push(this.boss);
    return out;
  },

  nearestTip(x, y) {
    let best = null, bd = Infinity;
    for (const a of this.arms) {
      if (a.dead || a.complete) continue;
      const t = a.tip(), d = Math.hypot(t[0] - x, t[1] - y);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  },

  updateArms(dt) {
    const base = TUNE.wallSpeed * (1 + this.lightning);
    for (const a of this.arms) {
      if (this.state !== 'play') break;
      if (a.dead || a.done) continue;
      a.grow(dt, base * (a.fast ? TUNE.overdriveMul : 1), this.grid);
      const [x0, y0, x1, y1] = a.rect();
      // pickups touched by a growing wall are collected
      for (const p of this.pickups) if (!p.dead && circleRect(p.x, p.y, p.r, x0, y0, x1, y1)) this.collect(p);
      // hostile contact breaks the arm
      let hitBy = null;
      for (const h of this.hostiles()) if (h.spawnT <= 0.3 && circleRect(h.x, h.y, h.r, x0, y0, x1, y1)) { hitBy = h; break; }
      if (!hitBy) for (const s of this.sparks) if (!s.dead && circleRect(s.x, s.y, s.r, x0, y0, x1, y1)) { hitBy = s; s.dead = true; break; }
      if (hitBy) { this.breakArm(a, hitBy); continue; }
      if (a.complete) this.completeArm(a);
    }
    if (this.arms.length && this.arms.every(a => a.dead || a.done)) this.arms = [];
  },

  breakArm(a, by) {
    a.dead = true;
    const rect = a.rect(), [x0, y0, x1, y1] = rect;
    if (by && by.type === 'splitter') this.split(by);
    if (this.shield) {
      this.shield = false; Sound.play('shield');
      Bus.emit('armBreak', { rect, by, shielded: true, lives: this.lives });
      this.floatText((x0 + x1) / 2, (y0 + y1) / 2, 'SHIELD ABSORBED', '#8dffb4', 1.2);
      return;
    }
    this.lives--; Sound.play('break');
    this.hitStop(0.12);
    this.chain = 0;
    Bus.emit('armBreak', { rect, by, shielded: false, lives: this.lives });
    this.floatText((x0 + x1) / 2, (y0 + y1) / 2, this.lives > 0 ? '-1 LIFE' : 'BREACHED', '#ff6a7a', 1.2);
    if (this.lives <= 0) { this.arms.forEach(x => x.dead = true); this.setState('dying'); Sound.play('gameover'); Bus.emit('gameOver'); }
  },

  completeArm(a) {
    a.done = true;
    const cells = a.cells();
    for (const [x, y] of cells) if (this.grid.fill(x, y)) this.queueShow(x, y, 0);
    Sound.play('complete');
    const rect = a.rect(), [x0, y0, x1, y1] = rect;
    Bus.emit('armComplete', { rect });
    // Splitters rattled by a wall sealing right beside them burst
    for (const e of this.enemies) {
      if (e.dead || e.type !== 'splitter') continue;
      if (circleRect(e.x, e.y, e.r + TUNE.splitterRattle, x0, y0, x1, y1)) this.split(e);
    }
    for (const h of this.hostiles()) unstick(h, this.grid);
    this.resolveCapture((x0 + x1) / 2, (y0 + y1) / 2, false, [a.ox, a.oy]);
  },

  split(e) {
    if (e.dead) return;
    e.dead = true;
    Sound.play('split');
    Bus.emit('split', { x: e.x, y: e.y });
    this.floatText(e.x, e.y - 12, 'SPLIT!', '#8dff7a', 0.9);
    const a = Math.atan2(e.vy, e.vx);
    for (const s of [-1, 1]) {
      const n = new Enemy('drifter', e.x, e.y, this.level.speedMul || 1);
      const aa = a + s * 0.9;
      n.vx = Math.cos(aa) * n.baseSpeed; n.vy = Math.sin(aa) * n.baseSpeed; n.spawnT = 0.35;
      n.pocket = e.pocket; unstick(n, this.grid);
      this.enemies.push(n);
    }
  },

  spawnEnemy(type, x, y, fromBoss) {
    const e = new Enemy(type, x, y, this.level.speedMul || 1);
    if (fromBoss) e.spawnT = 0.6;
    if (this.boss) e.pocket = this.boss.area;
    unstick(e, this.grid);
    this.enemies.push(e);
    Bus.emit('spawn', { x, y, type, fromBoss: !!fromBoss });
    return e;
  },

  // Flood-fill the field; every region with no hostile inside is captured.
  // origin: the [cx, cy] cell the sealing wall was fired from, when there is one.
  resolveCapture(wx, wy, silent, origin) {
    const R = this.grid.regions();
    const hs = this.hostiles();
    const occ = new Map();
    for (const h of hs) {
      const l = this.grid.regionOf(h, R.label);
      h._region = l;
      if (l >= 0) occ.set(l, (occ.get(l) || 0) + 1);
    }
    let captured = 0, sx = 0, sy = 0;
    const region = [];
    for (let id = 0; id < R.sizes.length; id++) {
      if (occ.has(id)) continue;
      for (const idx of R.cells[id]) {
        const x = idx % COLS, y = (idx / COLS) | 0;
        if (this.grid.fill(x, y)) {
          captured++; region.push(idx); sx += x; sy += y;
          const d = Math.hypot((x + 0.5) * CELL - wx, (y + 0.5) * CELL - wy);
          this.queueShow(x, y, Math.min(0.6, d / 900));
        }
      }
    }
    // pickups sealed inside captured space
    for (const p of this.pickups) {
      if (!p.dead && this.grid.get(Math.floor(p.x / CELL), Math.floor(p.y / CELL))) this.collect(p);
    }
    if (captured > 0 && !silent) {
      const chainOn = this.clock - this.lastCapture < TUNE.chainWindow;
      this.chain = chainOn ? Math.min(TUNE.chainMax, this.chain + 1) : 1;
      this.lastCapture = this.clock;
      this.chainT = TUNE.chainWindow;
      const pts = captured * 10 * this.chain;
      this.addScore(pts);
      Sound.play('capture', { cells: captured, chain: this.chain });
      // center: centroid of the captured cells, in field pixels
      const center = [(sx / captured + 0.5) * CELL, (sy / captured + 0.5) * CELL];
      Bus.emit('capture', { x: wx, y: wy, cells: captured, chain: this.chain, pts, region, origin: origin || null, center });
      this.floatText(wx, wy - 8, `+${pts}`, '#ffffff', 1.0, 15 + Math.min(10, captured / 40));
      if (this.chain > 1) this.floatText(wx, wy + 12, `CHAIN ×${this.chain}`, '#ffd84a', 1.0, 12);
      if (captured >= 220) {
        this.addScore(1000); this.hitStop(0.05); Sound.play('massive', captured);
        this.floatText(wx, wy - 30, 'MASSIVE! +1000', '#7fffd4', 1.4, 16);
        Bus.emit('massive', { x: wx, y: wy, cells: captured, center });
      }
    }
    // post-capture reactions
    const count = occ;
    for (const e of this.enemies) {
      if (e.dead || e._region < 0) continue;
      const size = R.sizes[e._region];
      e.pocket = size;            // cells in its region: drives the Volatile's trap meter
      if (e.type === 'volatile' && e.fuse < 0 && size <= TUNE.volatileTrapCells) {
        e.fuse = TUNE.volatileFuse;
        Sound.play('trapped');
        Bus.emit('trapped', { enemy: e });
        this.floatText(e.x, e.y - 14, 'TRAPPED!', '#ff9a6a', 1.0);
      }
      if (!e.isolated && count.get(e._region) === 1 && size <= TUNE.isolateMaxCells && !(this.boss && this.boss._region === e._region)) {
        e.isolated = true;
        this.addScore(TUNE.isolateBonus);
        Sound.play('lockdown');
        Bus.emit('lockdown', { enemy: e });
        this.floatText(e.x, e.y - 16, `LOCKDOWN +${TUNE.isolateBonus}`, '#9fe6ff', 1.3, 12);
      }
    }
    // a dying boss is no longer a hostile, so its _region is stale: leave it be
    const b = this.boss;
    if (b && !b.dead && b.dying < 0 && b._region >= 0) b.setArea(R.sizes[b._region], this);
    this.checkClear();
  },

  checkClear() {
    if (this.state !== 'play') return;
    if (!this.level.boss && this.grid.frac() >= TARGET) this.levelClear();
  },

  detonate(v) {
    v.dead = true;
    Sound.play('detonate');
    this.hitStop(0.08);
    let kills = 0;
    for (const e of this.enemies) {
      if (e.dead || e === v) continue;
      if (Math.hypot(e.x - v.x, e.y - v.y) < TUNE.volatileBlast) {
        e.dead = true; kills++;
        Bus.emit('kill', { x: e.x, y: e.y, type: e.type });
      }
    }
    Bus.emit('detonate', { x: v.x, y: v.y, kills, radius: TUNE.volatileBlast });
    for (const s of this.sparks) if (Math.hypot(s.x - v.x, s.y - v.y) < TUNE.volatileBlast) s.dead = true;
    const pts = 250 + kills * 400;
    this.addScore(pts);
    this.floatText(v.x, v.y - 10, kills ? `DETONATION ×${kills}  +${pts}` : `DETONATED +${pts}`, '#ffb347', 1.5, 14);
    this.resolveCapture(v.x, v.y, false);
  },

  bossDefeated(b) {
    const bonus = 10000;
    b.dead = true;
    this.hitStop(0.25);
    Sound.play('bossDown'); Sound.play('fanfare');
    Bus.emit('bossDefeated', { x: b.x, y: b.y, bonus });   // UI shows the kill banner
    for (const e of this.enemies) if (!e.dead) { e.dead = true; Bus.emit('kill', { x: e.x, y: e.y, type: e.type }); }
    this.sparks = [];
    this.addScore(bonus);
    // reveal everything that's left
    for (let y = 1; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) {
      if (this.grid.fill(x, y)) this.queueShow(x, y, Math.min(0.55, Math.hypot((x + .5) * CELL - b.x, (y + .5) * CELL - b.y) / 1100));   // rides the kill shockwave (1100 px/s)
    }
    this.boss = null;
    this.clearAt = this.clock + 1.4;
  },

  levelClear() {
    const frac = this.grid.frac();
    const pctBonus = Math.max(0, Math.round((frac - TARGET) * 100)) * 200;
    const timeBonus = Math.max(0, Math.round(TUNE.timeBonusPar - this.levelTime)) * 25;
    const lifeBonus = this.lives * 150;
    const sub = this.levelScore + pctBonus + timeBonus + lifeBonus;
    const total = Math.round(sub * this.levelMult);
    this.tally = { capture: this.levelScore, pctBonus, timeBonus, lifeBonus, mult: this.levelMult, total, frac,
      final: this.levelIndex === LEVELS.length - 1 };
    this.score += total; this.levelScore = 0;
    this.lives = Math.min(TUNE.maxLives, this.lives + 1);
    Save.data.best = Math.max(Save.data.best, this.score);
    if (this.levelIndex + 1 < LEVELS.length) Save.data.furthest = Math.max(Save.data.furthest, this.levelIndex + 1);
    if (this.tally.final) Save.data.endless = true;
    Save.write();
    this.arms = []; this.sparks = [];
    for (const e of this.enemies) if (!e.dead) { e.dead = true; Bus.emit('kill', { x: e.x, y: e.y, type: e.type }); }
    for (const p of this.pickups) if (!p.dead) Bus.emit('pickupExpire', { x: p.x, y: p.y, color: p.color() });
    this.enemies = []; this.pickups = [];
    if (!this.tally.final) Sound.play('clear');
    Bus.emit('levelClear', { tally: this.tally });
    this.setState('clear');
  },

  nextLevel() {
    if (this.tally && this.tally.final) { this.setState('victory'); return; }
    this.loadLevel(this.levelIndex + 1);
  },

  addScore(n) { this.levelScore += n; },
  // Hit-stop: freeze the simulation briefly so a big moment lands. Never stacks up.
  hitStop(s) { this.freeze = Math.max(this.freeze, s); },

  collect(p) {
    if (p.dead) return;
    p.dead = true;
    Bus.emit('pickup', { x: p.x, y: p.y, kind: p.kind, value: p.value, color: p.color() });
    if (p.kind === 'coin') {
      this.levelMult = clamp(this.levelMult * p.value, 0.25, 8);
      if (p.value < 1) { Sound.play('badcoin'); this.floatText(p.x, p.y - 12, 'SCORE HALVED ½', '#ff6070', 1.4); }
      else { Sound.play('coin'); this.floatText(p.x, p.y - 12, `STAGE SCORE ×${p.value}`, '#ffd84a', 1.4); }
      return;
    }
    Sound.play('pickup');
    const k = p.value;
    this.floatText(p.x, p.y - 12, GIFTS[k].name, GIFTS[k].color, 1.4, 13);
    if (k === 'overdrive') this.overdrive += 3;
    if (k === 'stasis') this.stasis = TUNE.stasisTime;
    if (k === 'lightning') this.lightning = Math.min(TUNE.lightningMax, this.lightning + TUNE.lightningStep);
    if (k === 'life') this.lives = Math.min(TUNE.maxLives, this.lives + 1);
    if (k === 'shield') this.shield = true;
  },

  spawnPickup(kind, value) {
    for (let tries = 0; tries < 200; tries++) {
      const cx = 2 + Math.floor(Math.random() * (COLS - 4)), cy = 2 + Math.floor(Math.random() * (ROWS - 4));
      if (this.grid.get(cx, cy)) continue;
      const x = (cx + 0.5) * CELL, y = (cy + 0.5) * CELL;
      if (circleHitsSolid(x, y, 7, this.grid)) continue;
      if (Math.hypot(cx - this.cursor.cx, cy - this.cursor.cy) < 4) continue;
      const p = new Pickup(kind, value, x, y);
      this.pickups.push(p);
      Sound.play('pickupSpawn', kind);
      Bus.emit('pickupSpawn', { x, y, color: p.color() });
      return;
    }
  },

  // ── feedback text (drawn by FX) ─────────────────────────
  floatText(x, y, s, color, life = 1, size = 13) { FX.floatText(x, y, s, color, life, size); },

  queueShow(x, y, delay) { this.pending.push({ x, y, at: this.clock + delay }); },
  showCell(x, y) {
    const i = y * COLS + x;
    if (this.shown[i]) return;
    this.shown[i] = 1;
    const border = x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1;
    drawTile(this.fillCtx, this.reveal, x, y, border, this.hue);
    if (!border) this.pops.push({ x, y, t: 0 });
    this.edgeDirty = true;
  },
  processPending() {
    if (!this.pending.length) return;
    const keep = [];
    for (const p of this.pending) { if (p.at <= this.clock) this.showCell(p.x, p.y); else keep.push(p); }
    this.pending = keep;
  },
  buildEdges() {
    const p = new Path2D(), s = this.shown;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (!s[y * COLS + x]) continue;
      const px = x * CELL, py = y * CELL;
      if (x > 0 && !s[y * COLS + x - 1]) { p.moveTo(px, py); p.lineTo(px, py + CELL); }
      if (x < COLS - 1 && !s[y * COLS + x + 1]) { p.moveTo(px + CELL, py); p.lineTo(px + CELL, py + CELL); }
      if (y > 0 && !s[(y - 1) * COLS + x]) { p.moveTo(px, py); p.lineTo(px + CELL, py); }
      if (y < ROWS - 1 && !s[(y + 1) * COLS + x]) { p.moveTo(px, py + CELL); p.lineTo(px + CELL, py + CELL); }
    }
    this.edgePath = p; this.edgeDirty = false;
  },

  // ── update ──────────────────────────────────────────────
  update(dt) {
    this.clock += dt; this.stateT += dt;
    FX.update(dt);
    this.updatePops(dt);
    this.processPending();

    switch (this.state) {
      case 'title':
        for (const e of this.deco) e.update(dt, this);
        break;
      case 'intro':
        if (this.stateT > 4.5) this.setState('play');
        break;
      case 'play':
        this.updatePlay(dt);
        break;
      case 'dying':
        if (this.stateT > 1.4) {
          this.score += Math.round(this.levelScore * this.levelMult); this.levelScore = 0;
          Save.data.best = Math.max(Save.data.best, this.score); Save.write();
          this.setState('over');
        }
        break;
    }
  },

  updatePlay(dt) {
    this.handleKeyRepeat(dt);
    if (this.clearAt && this.clock >= this.clearAt) { this.clearAt = 0; this.levelClear(); return; }
    if (this.freeze > 0) { this.freeze -= dt; return; }
    this.levelTime += dt;
    if (this.stasis > 0) this.stasis -= dt;
    if (this.clock - this.lastCapture > TUNE.chainWindow) this.chain = 0;
    this.chainT = this.chain ? Math.max(0, TUNE.chainWindow - (this.clock - this.lastCapture)) : 0;

    // pickups spawning
    this.giftT -= dt;
    if (this.giftT <= 0 && this.giftsLeft > 0) { this.giftsLeft--; this.giftT = rand(9, 15); this.spawnPickup('gift', pickWeighted(GIFT_WEIGHTS)); }
    if (this.level.coins) {
      this.coinT -= dt;
      if (this.coinT <= 0) { this.coinT = rand(14, 22); this.spawnPickup('coin', pickWeighted(COIN_VALUES).v); }
    }

    for (const e of this.enemies) if (!e.dead) e.update(dt, this);
    if (this.boss && !this.boss.dead) this.boss.update(dt, this);
    for (const p of this.pickups) if (!p.dead) p.update(dt, this);
    const slow = this.stasis > 0 ? TUNE.stasisSlow : 1;
    for (const s of this.sparks) {
      if (s.dead) continue;
      s.x += s.vx * dt * slow; s.y += s.vy * dt * slow; s.life -= dt; s.t += dt;
      if (s.life <= 0 || this.grid.get(Math.floor(s.x / CELL), Math.floor(s.y / CELL))) { s.dead = true; Bus.emit('sparkDie', { x: s.x, y: s.y }); }
    }
    this.updateArms(dt);
    this.enemies = this.enemies.filter(e => !e.dead);
    this.pickups = this.pickups.filter(p => !p.dead);
    this.sparks = this.sparks.filter(s => !s.dead);
  },

  updatePops(dt) {
    for (const p of this.pops) p.t += dt;
    this.pops = this.pops.filter(p => p.t < 0.35);
  },

  // ── input ───────────────────────────────────────────────
  moveCursor(dx, dy) {
    this.cursor.cx = clamp(this.cursor.cx + dx, 1, COLS - 2);
    this.cursor.cy = clamp(this.cursor.cy + dy, 1, ROWS - 2);
  },
  handleKeyRepeat(dt) {
    const k = this.keysHeld;
    const dir = (k.left ? 'l' : '') + (k.right ? 'r' : '') + (k.up ? 'u' : '') + (k.down ? 'd' : '');
    if (!dir) { this.repeatDir = null; return; }
    if (dir !== this.repeatDir) { this.repeatDir = dir; this.repeatT = 0.2; return; }
    this.repeatT -= dt;
    while (this.repeatT <= 0) {
      this.repeatT += k.fast ? 0.025 : 0.05;
      this.moveCursor((k.right ? 1 : 0) - (k.left ? 1 : 0), (k.down ? 1 : 0) - (k.up ? 1 : 0));
    }
  },
};

// ── Menus ───────────────────────────────────────────────────
function makeMenu(items, y) {
  return { items: items.map(([label, fn]) => ({ label, fn })), sel: 0, y, rects: [] };
}
function menuActivate(m) { const it = m.items[m.sel]; if (it) { Sound.play('select'); it.fn(); } }
function toggleMusic() { Sound.setMusic(!Sound.musicOn); Save.data.music = Sound.musicOn; Save.write(); }
function toggleSfx() { Sound.setSfx(!Sound.sfxOn); Save.data.sfx = Sound.sfxOn; Save.write(); }

// ── Input wiring ───────────────────────────────────────────
function toView(ev) {
  const r = canvas.getBoundingClientRect();
  return [(ev.clientX - r.left) / r.width * VIEW_W, (ev.clientY - r.top) / r.height * VIEW_H];
}

canvas.addEventListener('pointermove', ev => {
  const [x, y] = toView(ev);
  G.mouse.x = x; G.mouse.y = y; G.mouse.seen = true;
  const fx = x - FIELD_X, fy = y - FIELD_Y;
  if (fx >= 0 && fy >= 0 && fx < FIELD_W && fy < FIELD_H) {
    G.cursor.cx = clamp(Math.floor(fx / CELL), 1, COLS - 2);
    G.cursor.cy = clamp(Math.floor(fy / CELL), 1, ROWS - 2);
  }
  if (G.menu) G.menu.rects.forEach((rc, i) => { if (x > rc[0] && x < rc[0] + rc[2] && y > rc[1] && y < rc[1] + rc[3] && G.menu.sel !== i) { G.menu.sel = i; Sound.play('menu'); } });
});

canvas.addEventListener('pointerdown', ev => {
  Sound.init();
  const [x, y] = toView(ev);
  G.mouse.x = x; G.mouse.y = y;
  if (ev.button === 2) { if (G.state === 'play') G.rotate(); return; }
  if (ev.button !== 0) return;
  if (G.menu) {
    const i = G.menu.rects.findIndex(rc => x > rc[0] && x < rc[0] + rc[2] && y > rc[1] && y < rc[1] + rc[3]);
    if (i >= 0) { G.menu.sel = i; menuActivate(G.menu); }
    return;
  }
  if (G.state === 'intro' && G.stateT > 0.35) { G.setState('play'); return; }
  if (G.state === 'clear' && G.stateT > 1.2) { G.nextLevel(); return; }
  if (G.state === 'play') {
    if (Math.hypot(x - ROT_BTN.x, y - ROT_BTN.y) < ROT_BTN.r) { G.rotate(); return; }
    const fx = x - FIELD_X, fy = y - FIELD_Y;
    if (fx >= 0 && fy >= 0 && fx < FIELD_W && fy < FIELD_H) {
      G.cursor.cx = clamp(Math.floor(fx / CELL), 1, COLS - 2);
      G.cursor.cy = clamp(Math.floor(fy / CELL), 1, ROWS - 2);
      G.launch();
    }
  }
});
canvas.addEventListener('contextmenu', ev => ev.preventDefault());
let wheelLock = 0;
canvas.addEventListener('wheel', ev => {
  ev.preventDefault();
  if (G.state === 'play' && performance.now() - wheelLock > 140) { wheelLock = performance.now(); G.rotate(); }
}, { passive: false });

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
};
addEventListener('keydown', ev => {
  Sound.init();
  const dirKey = KEYMAP[ev.code];
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(ev.code)) ev.preventDefault();
  if (ev.code === 'KeyM') { toggleMusic(); if (G.state === 'title') G.buildTitleMenu(); return; }
  if (ev.code === 'KeyN') { toggleSfx(); if (G.state === 'title') G.buildTitleMenu(); return; }
  const confirm = ['Space', 'Enter', 'NumpadEnter', 'KeyJ', 'KeyZ'].includes(ev.code);
  if (G.menu) {
    if (dirKey === 'up') { G.menu.sel = (G.menu.sel + G.menu.items.length - 1) % G.menu.items.length; Sound.play('menu'); }
    if (dirKey === 'down') { G.menu.sel = (G.menu.sel + 1) % G.menu.items.length; Sound.play('menu'); }
    if (confirm && !ev.repeat) menuActivate(G.menu);
    if ((ev.code === 'Escape' || ev.code === 'KeyP') && G.state === 'paused') G.setState('play');
    return;
  }
  if (G.state === 'intro' && confirm && G.stateT > 0.35) { G.setState('play'); return; }
  if (G.state === 'clear' && confirm && G.stateT > 1.2) { G.nextLevel(); return; }
  if (G.state !== 'play') return;
  if (ev.code === 'Escape' || ev.code === 'KeyP') { G.setState('paused'); return; }
  if (dirKey) {
    G.keysHeld[dirKey] = true;
    if (G.keysHeld.fast) G.shiftMoved = true;
    if (!ev.repeat) G.moveCursor(dirKey === 'right' ? 1 : dirKey === 'left' ? -1 : 0, dirKey === 'down' ? 1 : dirKey === 'up' ? -1 : 0);
  }
  if (ev.key === 'Shift') G.keysHeld.fast = true;
  if (confirm && !ev.repeat) G.launch();
  if (['KeyQ', 'KeyE', 'KeyR', 'KeyX', 'Tab', 'KeyK'].includes(ev.code) && !ev.repeat) G.rotate();
  if ((ev.code === 'ShiftLeft' || ev.code === 'ShiftRight') && !ev.repeat) G.shiftDown = G.clock;
});
addEventListener('keyup', ev => {
  const dirKey = KEYMAP[ev.code];
  if (dirKey) G.keysHeld[dirKey] = false;
  if (ev.key === 'Shift') {
    G.keysHeld.fast = false;
    // A quick tap of Shift rotates; holding Shift while moving = fast cursor.
    if (G.state === 'play' && G.clock - (G.shiftDown || 0) < 0.25 && !G.shiftMoved) G.rotate();
    G.shiftMoved = false;
  }
});
addEventListener('blur', () => { if (QA_ON) return; G.keysHeld = {}; if (G.state === 'play') G.setState('paused'); });
document.addEventListener('visibilitychange', () => { if (!QA_ON && document.hidden && G.state === 'play') G.setState('paused'); });

// ── Main loop ───────────────────────────────────────────────
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);   // queue first: one bad frame must never stop the loop
  const dt = Math.min(1 / 30, (now - last) / 1000); last = now;
  if (!(QA_ON && QA.hold)) { G.update(dt); render(); }
}
G.setState('title');
requestAnimationFrame(frame);
window.G = G; // handy for debugging in the console
