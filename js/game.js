'use strict';
// ─────────────────────────────────────────────────────────────
//  Game: rules, flow, input and the main loop.
//  States: title (a demo plays itself) · play · paused · clear ·
//  dying → over · victory
// ─────────────────────────────────────────────────────────────

const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
let viewScale = 1;
function resize() {
  const s = Math.min(innerWidth / VIEW_W, innerHeight / VIEW_H), dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.style.width = Math.floor(VIEW_W * s) + 'px'; canvas.style.height = Math.floor(VIEW_H * s) + 'px';
  canvas.width = Math.round(VIEW_W * s * dpr); canvas.height = Math.round(VIEW_H * s * dpr);
  viewScale = canvas.width / VIEW_W;
}
addEventListener('resize', resize); resize();

const Save = {
  data: { best: 0, furthest: 0, endless: false, learned: false, music: true, sfx: true },
  load() { try { Object.assign(this.data, JSON.parse(localStorage.getItem('barrack.save') || localStorage.getItem('bulwark.save') || '{}')); } catch (e) { } },
  write() { try { localStorage.setItem('barrack.save', JSON.stringify(this.data)); } catch (e) { } },
};
Save.load();

const G = {
  state: 'title', clock: 0, stateT: 0,
  demo: false,                          // the title screen's self-playing game
  cam: 1,                               // 0: field framed under the HUD · 1: painting fills the view
  curtain: 1, next: null,               // fade to dark, run `next.fn`, fade back
  grid: new Grid(), litUntil: 0,
  lightAt: new Float64Array(COLS * ROWS), glowAt: new Float64Array(COLS * ROWS),   // when each cell lights up, and when it last flared
  land: LANDS[0], index: 0, painting: 0, landT: 0,
  enemies: [], boss: null, gifts: [], sparks: [], arms: [],
  cursor: { cx: COLS >> 1, cy: ROWS >> 1, orient: 'v' },
  pointer: 'mouse', held: {}, repeat: 0, swipe: null, queued: null,
  lives: 0, score: 0, chain: 0, chainT: 0, time: 0, begun: false,
  swift: 0, hush: 0, ward: false, giftsLeft: 0, giftT: 0, known: {},
  freeze: 0, wallPaid: false, endAt: 0, tally: null, newBest: false,
  lesson: 0,                            // first-land prompts: 1 raise · 2 turn · 3 enclose · 0 done
  menu: null,

  // ── flow ────────────────────────────────────────────────
  go(fn, sceneOnly) { if (!this.next || (this.next.sceneOnly && !sceneOnly)) this.next = { fn, sceneOnly }; },

  setState(s) {
    this.state = s; this.stateT = 0; this.menu = null; this.held = {}; this.queued = null; this.swipe = null;
    const D = Save.data, sound = [
      { label: () => `Music ${D.music ? 'on' : 'off'}`, fn: toggleMusic, small: true },
      { label: () => `Sound ${D.sfx ? 'on' : 'off'}`, fn: toggleSfx, small: true },
    ];
    const title = { label: 'Title', fn: () => this.go(() => this.toTitle()) };
    const m = {
      title: [
        { label: 'Play', fn: () => this.go(() => this.newRun(0)) },
        D.furthest > 0 && { label: `Continue to ${LANDS[D.furthest].name}`, fn: () => this.go(() => this.newRun(D.furthest)) },
        D.endless && { label: 'Endless', fn: () => this.go(() => this.newRun(LANDS.length)) }, ...sound],
      paused: [
        { label: 'Resume', fn: () => this.setState('play') },
        { label: 'Restart this land', fn: () => this.go(() => this.enter(this.index)) },
        title, ...sound],
      over: [{ label: 'Try again', fn: () => this.go(() => this.newRun(this.index)) }, title],
      victory: [{ label: 'Endless', fn: () => this.go(() => { this.lives = Math.max(this.lives, TUNE.startLives); this.enter(LANDS.length); }) }, title],
    }[s];
    if (m) this.menu = { items: m.filter(Boolean), sel: 0 };
    canvas.style.cursor = s === 'play' ? 'none' : 'default';
  },

  toTitle() { this.startDemo(Math.min(Save.data.furthest, LANDS.length - 2)); this.setState('title'); Music.set('title'); },
  newRun(i) { this.lives = TUNE.startLives; this.score = 0; this.newBest = false; this.enter(i); },

  // Lay out a land. The painting is glimpsed whole, then the dark closes over it.
  lay(land, painting) {
    this.land = land; this.painting = painting; this.landT = 0;
    this.grid.reset(); this.litUntil = 0;
    for (let i = 0; i < this.lightAt.length; i++) { this.lightAt[i] = this.grid.c[i] ? -9 : Infinity; this.glowAt[i] = Infinity; }
    this.enemies = []; this.boss = null; this.gifts = []; this.sparks = []; this.arms = [];
    this.chain = 0; this.chainT = 0; this.time = 0; this.begun = false; this.freeze = 0; this.endAt = 0;
    this.swift = 0; this.hush = 0; this.ward = false;
    this.giftsLeft = land.gifts || 0; this.giftT = rand(5, 8);
    this.cursor.cx = COLS >> 1; this.cursor.cy = ROWS >> 1;
    const taken = land.boss ? [[FIELD_W / 2, FIELD_H / 2]] : [];
    if (land.boss) this.boss = new Warden(FIELD_W / 2, FIELD_H / 2, land.tempo);
    for (const type in land.enemies) for (let k = 0; k < land.enemies[type]; k++) {
      let x, y, tries = 0;
      do { x = rand(60, FIELD_W - 60); y = rand(60, FIELD_H - 60); } while (++tries < 200 && taken.some(p => Math.hypot(p[0] - x, p[1] - y) < 110));
      taken.push([x, y]); this.enemies.push(new Creature(type, x, y, land.tempo));
    }
    Bus.emit('land');
  },
  enter(i) {
    this.demo = false; this.index = i; this.cam = 0;
    this.lay(i < LANDS.length ? LANDS[i] : endlessLand(i - LANDS.length + 1), i % LANDS.length);
    this.lesson = i === 0 && !Save.data.learned ? 1 : 0;
    this.setState('play');
    Music.set(this.land.key);
  },
  onward() {
    if (this.index === LANDS.length - 1) this.go(() => { this.setState('victory'); Music.set('home'); });
    else this.go(() => this.enter(this.index + 1));
  },

  // ── the title's demo ────────────────────────────────────
  startDemo(i) {
    this.demo = true; this.cam = 1; this.demoT = 2.2;
    this.lay({ enemies: { drifter: 2, skitter: 2, splitter: 1, seeker: 1 }, tempo: 0.8 }, i);
  },
  demoTick(dt) {
    this.simulate(dt);
    if (this.endAt) { if (this.clock > this.endAt) { this.endAt = 0; this.go(() => this.startDemo((this.painting + 1) % (LANDS.length - 1)), true); } return; }
    if ((this.demoT -= dt) > 0 || this.arms.length) return;
    this.demoT = 0.7;
    for (let k = 0; k < 40; k++) {              // a patient player: only builds where nothing is near
      const cx = 1 + Math.floor(Math.random() * (COLS - 2)), cy = 1 + Math.floor(Math.random() * (ROWS - 2)), h = Math.random() < 0.5;
      if (this.grid.get(cx, cy) || this.enemies.some(e => Math.abs(h ? e.y - mid(cy) : e.x - mid(cx)) < 90)) continue;
      Object.assign(this.cursor, { cx, cy, orient: h ? 'h' : 'v' }); this.launch(); return;
    }
  },

  // ── building ────────────────────────────────────────────
  launch() {
    const { cx, cy, orient } = this.cursor;
    if (this.arms.length) { this.queued = { cx, cy, orient, at: this.clock }; return; }
    const x = mid(cx), y = mid(cy);
    // never spend a life on a wall that could not have started
    if (this.grid.get(cx, cy) || this.hostiles().some(h => Math.hypot(h.x - x, h.y - y) < h.hit + CELL * 0.6)) { this.sound('deny'); return; }
    const swift = this.swift > 0; if (swift) this.swift--;
    this.arms = (orient === 'h' ? [[-1, 0], [1, 0]] : [[0, -1], [0, 1]]).map(([dx, dy]) => new Arm(cx, cy, dx, dy, swift));
    this.begun = true; this.wallPaid = false;
    if (this.lesson === 1) this.lesson = 2;
    this.sound('launch', swift);
    Bus.emit('launch', { x, y, orient });
    for (const e of this.enemies) {
      if (e.type !== 'skitter') continue;
      if (Math.hypot(e.x - x, e.y - y) < TUNE.scareRadius || Math.abs(orient === 'h' ? e.y - y : e.x - x) < CELL * 2.5) { e.flee(orient, x, y); this.sound('skitter'); }
    }
  },
  rotate() {
    this.cursor.orient = this.cursor.orient === 'h' ? 'v' : 'h'; this.sound('rotate');
    if (this.lesson === 2) this.lesson = 3;
  },

  hostiles() { const out = this.enemies.filter(e => !e.dead); if (this.boss && this.boss.dying < 0) out.push(this.boss); return out; },
  nearestTip(x, y) {
    let best = null, bd = Infinity;
    for (const a of this.arms) if (!a.dead && !a.done) { const t = a.tip(), d = Math.hypot(t[0] - x, t[1] - y); if (d < bd) { bd = d; best = t; } }
    return best;
  },

  growArms(dt) {
    for (const a of this.arms) {
      if (a.dead || a.done) continue;
      a.grow(dt * TUNE.wallSpeed * (a.swift ? TUNE.swiftMul : 1), this.grid);
      const R = a.rect();
      for (const p of this.gifts) if (!p.dead && circleRect(p.x, p.y, p.r + 3, ...R)) this.take(p);
      const by = this.hostiles().find(h => h.solid && circleRect(h.x, h.y, h.hit, ...R)) || this.sparks.find(s => !s.dead && circleRect(s.x, s.y, s.r, ...R));
      if (by) this.breakArm(a, by); else if (a.full) this.seal(a);
      if (this.state !== 'play' && !this.demo) return;
    }
    if (this.arms.length && this.arms.every(a => a.dead || a.done)) {
      this.arms = [];
      const q = this.queued; this.queued = null;
      if (q && this.clock - q.at < TUNE.buffer) { Object.assign(this.cursor, { cx: q.cx, cy: q.cy, orient: q.orient }); this.launch(); }
    }
  },

  breakArm(a, by) {
    a.dead = true;
    if (by.type === undefined) by.dead = true; else if (by.type === 'splitter') this.split(by);
    // one wall costs one life, however many of its arms break
    const warded = this.ward && !this.wallPaid && !this.demo, free = warded || this.wallPaid || this.demo;
    Bus.emit('break', { rect: a.rect(), x: by.x, y: by.y, free });
    this.sound(warded ? 'ward' : 'break');
    if (warded) { this.ward = false; this.wallPaid = true; this.say(by.x, by.y, 'Warded'); }
    this.chain = this.chainT = 0;
    if (free) return;
    this.wallPaid = true; this.lives--; this.hitStop(0.1);
    if (this.lives <= 0) { this.arms = []; this.setState('dying'); this.sound('over'); Music.dim(true); }
  },

  seal(a) {
    a.done = true;
    const R = a.rect();
    for (const i of a.cells()) this.light(i, 0);
    this.sound('seal');
    Bus.emit('seal', { rect: R });
    for (const e of this.enemies) if (!e.dead && e.type === 'splitter' && circleRect(e.x, e.y, e.r + TUNE.splitReach, ...R)) this.split(e);
    this.resolve((R[0] + R[2]) / 2, (R[1] + R[3]) / 2);
  },

  light(i, delay) {
    if (!this.grid.fill(i)) return;
    this.lightAt[i] = this.glowAt[i] = this.clock + delay; this.litUntil = Math.max(this.litUntil, this.clock + delay);
  },
  // Light everything that is left, and let the wave pass over what already was.
  flood(x, y, speed) {
    for (let i = 0; i < this.lightAt.length; i++) {
      const d = Math.hypot(mid(i % COLS) - x, mid((i / COLS) | 0) - y) / speed;
      this.light(i, d); this.glowAt[i] = this.clock + d; this.litUntil = Math.max(this.litUntil, this.clock + d);
    }
  },

  // Whatever no creature can reach is ours.
  resolve(wx, wy, quiet) {
    for (const h of this.hostiles()) if (!pushOut(h, this.grid) && h === this.boss) h.confine(0, this);
    const { label, cells } = this.grid.regions(), crowd = cells.map(() => 0), hs = this.hostiles();
    for (const h of hs) { h.region = label[Math.floor(h.y / CELL) * COLS + Math.floor(h.x / CELL)]; if (h.region >= 0) crowd[h.region]++; }

    const taken = [];
    cells.forEach((list, id) => {
      if (crowd[id]) return;
      for (const i of list) { this.light(i, Math.min(0.55, Math.hypot(mid(i % COLS) - wx, mid((i / COLS) | 0) - wy) / 850)); taken.push(i); }
    });
    for (const p of this.gifts) if (!p.dead && this.grid.get(Math.floor(p.x / CELL), Math.floor(p.y / CELL))) this.take(p);
    if (taken.length) {
      this.chain = this.chainT > 0 ? Math.min(TUNE.chainMax, this.chain + 1) : 1; this.chainT = TUNE.chainWindow;
      const points = taken.length * 10 * this.chain;
      this.award(points); this.sound('capture', { cells: taken.length, chain: this.chain });
      if (taken.length > 200) this.hitStop(0.05);
      if (this.lesson) { this.lesson = 0; Save.data.learned = true; Save.write(); }
      Bus.emit('capture', { x: wx, y: wy, cells: taken, points, chain: this.chain, quiet });
    }
    for (const e of hs) {
      if (e === this.boss || e.region < 0) continue;
      e.room = cells[e.region].length;
      if (e.type === 'volatile' && e.fuse < 0 && e.room <= TUNE.trapCells) { e.fuse = TUNE.fuse; this.sound('lit'); }
      if (!e.cornered && crowd[e.region] === 1 && e.room <= TUNE.cornerCells) {
        e.cornered = true;
        if (e.type !== 'volatile') { this.award(TUNE.cornerBonus); this.sound('corner'); this.say(e.x, e.y - 14, `Cornered +${TUNE.cornerBonus}`); }
      }
    }
    if (this.boss && this.boss.dying < 0 && this.boss.region >= 0) this.boss.confine(cells[this.boss.region].length, this);
    if (!this.land.boss && this.grid.frac() >= TARGET) this.win(wx, wy);
  },

  split(e) {
    if (e.dead) return;
    e.dead = true; this.sound('split');
    Bus.emit('split', { x: e.x, y: e.y });
    const a = Math.atan2(e.vy, e.vx);
    for (const s of [-1, 1]) {
      const n = new Creature('drifter', e.x, e.y, this.land.tempo);
      [n.vx, n.vy] = diagonal(n.cruise, a + s * 0.9); n.room = e.room; this.enemies.push(n);
    }
  },
  hatch(type, from) { this.enemies.push(new Creature(type, from.x, from.y, this.land.tempo)); this.sound('hatch'); },

  detonate(v) {
    v.dead = true;
    const victims = this.enemies.filter(e => !e.dead && Math.hypot(e.x - v.x, e.y - v.y) < TUNE.blast + e.r);
    for (const e of victims) e.dead = true;
    for (const s of this.sparks) if (Math.hypot(s.x - v.x, s.y - v.y) < TUNE.blast) s.dead = true;
    const before = this.score;
    this.award(250 + victims.length * 400); this.hitStop(0.09); this.sound('blast');
    Bus.emit('blast', { x: v.x, y: v.y, victims });
    this.resolve(v.x, v.y, true);
    if (this.state === 'play') this.say(v.x, v.y - 70, `+${count(this.score - before)}`, true);   // one number for the whole event
  },

  // ── endings ─────────────────────────────────────────────
  win(x, y) {
    if (this.demo) { this.disperse(); this.flood(x, y, 700); this.endAt = this.clock + 5; return; }
    if (this.state !== 'play') return;
    const D = Save.data, frac = this.grid.frac(), boss = !!this.land.boss;
    const bonus = boss ? 0 : Math.round((frac - TARGET) * 100) * 100 + Math.max(0, Math.round(TUNE.parTime - this.time)) * 25;
    this.award(bonus);
    this.tally = { frac, bonus: boss ? 10000 : bonus, time: this.time };
    this.lives = Math.min(TUNE.maxLives, this.lives + 1);
    D.furthest = Math.max(D.furthest, Math.min(this.index + 1, LANDS.length - 1));
    if (this.index === LANDS.length - 1) D.endless = true;
    this.keepBest();
    this.disperse(); this.flood(x, y, 620);
    if (!boss) this.sound('clear');
    Music.light(1);
    this.setState('clear');
  },
  disperse() {
    for (const e of this.enemies) if (!e.dead) Bus.emit('disperse', { x: e.x, y: e.y, type: e.type });
    this.enemies = []; this.gifts = []; this.sparks = []; this.arms = []; this.chain = this.chainT = 0; this.hush = 0;
  },
  wardenFalls(b) {
    this.boss = null; this.award(10000);
    this.hitStop(0.2); this.sound('fall');
    Bus.emit('fall', { x: b.x, y: b.y });
    this.disperse(); this.flood(b.x, b.y, 620);
    this.endAt = this.clock + 1.8;
  },
  keepBest() { if (this.score > Save.data.best) { Save.data.best = this.score; this.newBest = true; } Save.write(); },

  // ── small things ────────────────────────────────────────
  award(n) { if (!this.demo) this.score += n; },
  hitStop(s) { if (!this.demo) this.freeze = Math.max(this.freeze, s); },
  say(x, y, s, big) { if (!this.demo) FX.say(x, y, s, big); },
  sound(name, arg) { if (!this.demo) Sound.play(name, arg); },
  take(p) {
    p.dead = true; if (this.demo) return;
    if (p.kind === 'swift') this.swift += TUNE.swiftWalls;
    if (p.kind === 'hush') this.hush = TUNE.hushTime;
    if (p.kind === 'ward') this.ward = true;
    if (p.kind === 'flame') this.lives = Math.min(TUNE.maxLives, this.lives + 1);
    this.sound('gift'); Bus.emit('gift', { x: p.x, y: p.y });
    const { name, note } = GIFTS[p.kind];
    this.say(p.x, p.y, this.known[p.kind] ? name : `${name}: ${note}`);   // explained the first time
    this.known[p.kind] = true;
  },
  offerGift(kind) {
    if (!kind) { let r = Math.random() * Object.values(GIFTS).reduce((s, g) => s + g.w, 0); kind = Object.keys(GIFTS).find(k => (r -= GIFTS[k].w) <= 0) || 'swift'; }
    const open = []; for (let i = 0; i < this.grid.c.length; i++) if (!this.grid.c[i]) open.push(i);
    if (!open.length) return;
    const i = open[Math.floor(Math.random() * open.length)];
    this.gifts.push(new Gift(kind, mid(i % COLS), mid((i / COLS) | 0))); this.sound('offer');
  },

  // ── update ──────────────────────────────────────────────
  simulate(dt) {
    for (const e of this.enemies) if (!e.dead) e.update(dt, this);
    if (this.boss) this.boss.update(dt, this);
    for (const p of this.gifts) p.update(dt, this);
    const slow = this.hush > 0 ? TUNE.hushSlow : 1;
    for (const s of this.sparks) { s.t += dt; s.x += s.vx * dt * slow; s.y += s.vy * dt * slow; if (this.grid.get(Math.floor(s.x / CELL), Math.floor(s.y / CELL))) s.dead = true; }
    this.growArms(dt);
    const alive = o => !o.dead;
    this.enemies = this.enemies.filter(alive); this.gifts = this.gifts.filter(alive); this.sparks = this.sparks.filter(alive);
  },
  playTick(dt) {
    this.keyRepeat(dt);
    if (this.freeze > 0) { this.freeze -= dt; return; }
    this.landT += dt;
    if (this.endAt) { if (this.clock > this.endAt) { this.endAt = 0; this.win(FIELD_W / 2, FIELD_H / 2); } return; }
    if (this.begun) this.time += dt;
    this.hush = Math.max(0, this.hush - dt);
    if ((this.chainT = Math.max(0, this.chainT - dt)) === 0) this.chain = 0;
    if (this.begun && this.giftsLeft > 0 && (this.giftT -= dt) <= 0) { this.giftsLeft--; this.giftT = rand(10, 15); this.offerGift(); }
    this.simulate(dt);
    if (this.state === 'play') Music.light(this.land.boss ? 1 - (this.boss ? this.boss.hp : 0) : this.grid.frac() / TARGET);
  },
  update(dt) {
    this.clock += dt; this.stateT += dt;
    if (this.next) { if ((this.curtain += dt / 0.25) >= 1) { const n = this.next; this.next = null; this.curtain = 1; n.fn(); } }
    else this.curtain = Math.max(0, this.curtain - dt / 0.6);
    const wide = this.state === 'title' || this.state === 'victory' || (this.state === 'clear' && this.stateT > 0.5);
    this.cam += ((wide ? 1 : 0) - this.cam) * Math.min(1, dt * 2.6);
    FX.update(dt);
    if (this.demo) { this.landT += dt; this.demoTick(dt); }
    else if (this.state === 'play') this.playTick(dt);
    else if (this.state === 'dying' && this.stateT > 1.5) { this.keepBest(); this.setState('over'); }
  },

  // ── keyboard aim ────────────────────────────────────────
  nudge(dx, dy) { this.cursor.cx = clamp(this.cursor.cx + dx, 1, COLS - 2); this.cursor.cy = clamp(this.cursor.cy + dy, 1, ROWS - 2); },
  keyRepeat(dt) {
    const k = this.held, dx = (k.right ? 1 : 0) - (k.left ? 1 : 0), dy = (k.down ? 1 : 0) - (k.up ? 1 : 0);
    if (!dx && !dy) { this.repeat = 0.18; return; }
    for (this.repeat -= dt; this.repeat <= 0; this.repeat += k.fast ? 0.02 : 0.045) this.nudge(dx, dy);
  },
};

function toggleMusic() { Save.data.music = !Save.data.music; Sound.setMusic(Save.data.music); Save.write(); }
function toggleSfx() { Save.data.sfx = !Save.data.sfx; Sound.setSfx(Save.data.sfx); Save.write(); }

// ── Input ───────────────────────────────────────────────────
function choose(i) { const it = G.menu && G.menu.items[i]; if (it) { G.menu.sel = i; Sound.play('select'); it.fn(); } }
function menuAt(x, y) { return G.menu ? G.menu.items.findIndex(({ rect: r }) => r && x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[3]) : -1; }
function atView(ev) { const r = canvas.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * VIEW_W, (ev.clientY - r.top) / r.height * VIEW_H]; }
function aim(x, y) {
  G.cursor.cx = clamp(Math.floor((x - FIELD_X) / CELL), 1, COLS - 2); G.cursor.cy = clamp(Math.floor((y - FIELD_Y) / CELL), 1, ROWS - 2);
}
// "Go on" from a finished land. True when the press has been dealt with.
function advance() { if (G.state === 'clear' && G.stateT > 1.6) G.onward(); return G.state !== 'play' || !!G.next; }

canvas.addEventListener('pointermove', ev => {
  const [x, y] = atView(ev); G.pointer = ev.pointerType;
  const i = menuAt(x, y); if (i >= 0 && i !== G.menu.sel) { G.menu.sel = i; Sound.play('hover'); }
  if (G.menu) canvas.style.cursor = i >= 0 ? 'pointer' : 'default';
  if (G.swipe) {                                // touch: the wall runs the way you drag
    const dx = x - G.swipe.x, dy = y - G.swipe.y;
    if (Math.hypot(dx, dy) > 14) G.cursor.orient = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
  } else if (ev.pointerType !== 'touch') aim(x, y);
});
canvas.addEventListener('pointerdown', ev => {
  Sound.wake();
  const [x, y] = atView(ev); G.pointer = ev.pointerType;
  if (G.menu) { if (ev.button === 0) choose(menuAt(x, y)); return; }
  if (advance()) return;
  if (ev.button === 2) { G.rotate(); return; }
  if (ev.button !== 0) return;
  if (ev.pointerType === 'touch') {
    if (y < FIELD_Y - 14) { if (x > VIEW_W - 60) G.setState('paused'); return; }
    aim(x, y); G.swipe = { x, y }; canvas.setPointerCapture(ev.pointerId); return;
  }
  if (y > FIELD_Y - 8) { aim(x, y); G.launch(); }
});
canvas.addEventListener('pointerup', () => { if (G.swipe && G.state === 'play') { G.swipe = null; G.launch(); if (G.lesson === 2) G.lesson = 3; } });
canvas.addEventListener('pointercancel', () => { G.swipe = null; });
canvas.addEventListener('contextmenu', ev => ev.preventDefault());
let wheelAt = 0;
canvas.addEventListener('wheel', ev => { ev.preventDefault(); if (G.state === 'play' && performance.now() - wheelAt > 160) { wheelAt = performance.now(); G.rotate(); } }, { passive: false });

const KEYS = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ShiftLeft: 'fast', ShiftRight: 'fast', Space: 'fire', Enter: 'fire', NumpadEnter: 'fire', KeyZ: 'fire', KeyJ: 'fire',
  KeyQ: 'turn', KeyE: 'turn', KeyR: 'turn', KeyX: 'turn', KeyK: 'turn', Tab: 'turn', Escape: 'pause', KeyP: 'pause', KeyM: 'music', KeyN: 'sfx',
};
addEventListener('keydown', ev => {
  const k = KEYS[ev.code]; if (!k || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  ev.preventDefault(); Sound.wake();
  if (ev.repeat) return;
  if (k === 'music') return toggleMusic();
  if (k === 'sfx') return toggleSfx();
  if (G.menu) {
    const n = G.menu.items.length, d = k === 'down' || k === 'right' ? 1 : k === 'up' || k === 'left' ? n - 1 : 0;
    if (d) { G.menu.sel = (G.menu.sel + d) % n; Sound.play('hover'); }
    if (k === 'fire') choose(G.menu.sel);
    if (k === 'pause' && G.state === 'paused') G.setState('play');
    return;
  }
  if (G.state !== 'play' || G.next) { if (k === 'fire') advance(); return; }
  G.pointer = 'keys';
  if (k === 'pause') return G.setState('paused');
  if (k === 'fire') return G.launch();
  if (k === 'turn') return G.rotate();
  G.held[k] = true;
  G.nudge(k === 'right' ? 1 : k === 'left' ? -1 : 0, k === 'down' ? 1 : k === 'up' ? -1 : 0);
});
addEventListener('keyup', ev => { G.held[KEYS[ev.code]] = false; });
function away() { if (QA_ON) return; G.held = {}; if (G.state === 'play') G.setState('paused'); }
addEventListener('blur', away);
document.addEventListener('visibilitychange', () => { if (document.hidden) away(); Sound.hidden(document.hidden); });

// ── Main loop ───────────────────────────────────────────────
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);                 // queued first, so one bad frame can't stop the game
  const dt = clamp((now - last) / 1000, 0, 1 / 30); last = now;
  if (!(QA_ON && QA.hold)) { G.update(dt); render(ctx); }
}
Sound.setMusic(Save.data.music); Sound.setSfx(Save.data.sfx);
G.toTitle();
requestAnimationFrame(frame);
window.G = G;                                   // for poking at from the console
