'use strict';
// ─────────────────────────────────────────────────────────────
//  QA bridge. Inert unless the URL has ?qa=1. With it on, chance is
//  seeded and the real-time loop is held, so window.QA can step the
//  game at a fixed 60 Hz and land on exact frames.
// ─────────────────────────────────────────────────────────────

const QA_ON = /[?&]qa=1(&|$)/.test(location.search);

if (QA_ON) (function () {
  let seed = 1;
  Math.random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const DT = 1 / 60, errors = [], faults = [];
  addEventListener('error', e => errors.push(String(e.message))); addEventListener('unhandledrejection', e => errors.push(String(e.reason)));

  const QA = window.QA = {
    hold: true, errors, faults, sounds: {},
    async ready() {
      await Promise.all([document.fonts.load('20px Marcellus'), document.fonts.load('16px "Alegreya Sans"'), Paintings.ready]);
      const play = Sound.play; Sound.play = (n, a) => { this.sounds[n] = (this.sounds[n] || 0) + 1; play.call(Sound, n, a); };
      return { paintings: LANDS.map((_, i) => Paintings.has(i)), fonts: document.fonts.check('20px Marcellus') && document.fonts.check('16px "Alegreya Sans"') };
    },

    // ── driving ───────────────────────────────────────────
    tick() { G.update(DT); this.check(); },
    step(s) { for (let i = Math.round(s / DT); i > 0; i--) this.tick(); },
    until(fn, max = 10) { for (let t = 0; t < max; t += DT) { if (fn()) return true; this.tick(); } return false; },
    start(i) { G.next = null; G.newRun(i); G.curtain = 0; G.landT = 2; G.lesson = 0; Save.data.learned = true; },
    put(e, cx, cy, vx, vy) { e.x = mid(cx); e.y = mid(cy); e.born = 1; e.trail = []; if (vx !== undefined) { e.vx = vx; e.vy = vy; } },
    aim(cx, cy, orient) { Object.assign(G.cursor, { cx, cy, orient }); },
    fire(cx, cy, orient) { this.aim(cx, cy, orient); G.launch(); },
    // Finish a wall in one go, through the same code a real one runs.
    wall(cx, cy, orient) {
      if (G.grid.get(cx, cy)) return;
      G.begun = true;
      for (const [dx, dy] of orient === 'h' ? [[-1, 0], [1, 0]] : [[0, -1], [0, 1]]) { const a = new Arm(cx, cy, dx, dy); a.grow(1e5, G.grid); G.seal(a); }
    },
    settle(s = 2.4) { FX.words = []; FX.bits = []; FX.rings = []; for (let i = 0; i < G.lightAt.length; i++) if (G.lightAt[i] < Infinity) { G.lightAt[i] -= s; G.glowAt[i] -= s; } G.chain = G.chainT = 0; G.time = 9; G.freeze = 0; },

    // ── invariants, checked every tick ────────────────────
    check() {
      const bad = m => { if (faults.length < 30) faults.push(`${G.state} land ${G.index + 1} t=${G.clock.toFixed(1)}: ${m}`); };
      for (const e of G.boss ? [...G.enemies, G.boss] : G.enemies) {
        if (![e.x, e.y, e.vx, e.vy].every(Number.isFinite)) bad(`${e.type} is not finite`);
        else if (G.grid.get(Math.floor(e.x / CELL), Math.floor(e.y / CELL)) && !(e.dying >= 0)) bad(`${e.type} is inside a wall`);
      }
      if (G.grid.filled > INTERIOR) bad('overfilled');
      if (!Number.isFinite(G.score) || G.lives < 0) bad(`score ${G.score}, lives ${G.lives}`);
      if (G.state === 'play' && !G.land.boss && !G.endAt && G.grid.frac() >= TARGET) bad('should have cleared');
    },

    // ── scenes worth looking at ───────────────────────────
    scenes: {
      title() { G.toTitle(); G.curtain = 0; G.next = null; QA.until(() => G.grid.frac() > 0.3 && G.arms.length && G.arms[0].len > 5, 60); },
      glimpse() { QA.start(2); G.landT = 0; QA.step(0.95); },
      meet() { QA.start(2); G.landT = 0; QA.step(5); },
      lesson() { QA.start(0); G.landT = 0; G.lesson = 1; QA.step(5); },
      build() {
        QA.start(7);
        const at = [[24, 14], [30, 21], [37, 12], [41, 24], [27, 26], [34, 17]]; G.enemies.forEach((e, i) => QA.put(e, ...at[i]));
        QA.wall(10, 16, 'v'); QA.wall(30, 7, 'h'); QA.settle(); G.swift = 0;
        G.gifts.push(new Gift('hush', mid(20), mid(12))); QA.step(1.2); QA.fire(25, 19, 'h'); QA.step(0.42);
      },
      capture() {
        QA.start(3); const at = [[36, 20], [40, 24], [38, 14], [43, 27]]; G.enemies.forEach((e, i) => QA.put(e, ...at[i], 100, i % 2 ? 80 : -80));
        QA.wall(20, 8, 'h'); QA.settle(); QA.fire(28, 20, 'v'); QA.until(() => !G.arms.length, 3); QA.step(0.3);
      },
      broken() { QA.start(1); G.enemies.forEach((e, i) => QA.put(e, 30 + i * 4, 8 + i * 6, -80, 60)); QA.wall(9, 12, 'v'); QA.settle(); QA.fire(20, 18, 'h'); QA.step(0.3); QA.put(G.enemies[0], 26, 17.6, -30, 40); QA.until(() => G.lives < 3, 2); QA.step(0.16); },
      pocket() {
        QA.start(5); const v = G.enemies.find(e => e.type === 'volatile'), d = G.enemies.filter(e => e.type === 'drifter');
        QA.put(v, 18, 14); QA.put(d[0], 20, 17); QA.put(d[1], 34, 8); QA.put(d[2], 40, 24);
        QA.wall(15, 16, 'v'); QA.wall(23, 16, 'v'); QA.wall(19, 11, 'h'); QA.wall(19, 20, 'h'); QA.settle(); QA.aim(33, 17, 'v'); return v;
      },
      fuse() { const v = QA.scenes.pocket(); QA.until(() => v.fuse < 0.5, 3); },
      blast() { const v = QA.scenes.pocket(); QA.until(() => v.dead, 3); QA.step(0.12); },
      warden() { QA.start(8); G.enemies.forEach((e, i) => QA.put(e, 30 + i * 6, 22)); QA.wall(7, 12, 'v'); QA.settle(); QA.aim(12, 24, 'h'); QA.until(() => G.boss.tele > 0 && G.boss.tele < 0.4, 8); },
      cornered() { QA.start(8); G.enemies.forEach(e => QA.put(e, 27, 13)); QA.wall(12, 16, 'v'); QA.wall(36, 16, 'v'); QA.wall(24, 7, 'h'); QA.wall(24, 25, 'h'); QA.settle(); QA.aim(16, 21, 'v'); },
      rage() { QA.scenes.cornered(); QA.until(() => G.boss.tele > 0 && G.boss.tele < 0.25, 4); },
      volley() { QA.scenes.cornered(); QA.until(() => G.sparks.length > 0, 4); QA.step(0.32); },
      fall() { QA.scenes.cornered(); QA.step(0.4); const b = G.boss, x = Math.floor(b.x / CELL), y = Math.floor(b.y / CELL); QA.wall(clamp(x - 3, 13, 35), y, 'v'); QA.wall(clamp(x + 3, 13, 35), y, 'v'); QA.until(() => !G.boss, 4); QA.step(0.62); },
      clear() { QA.start(2); const at = [[3, 3], [5, 6], [4, 8]]; G.enemies.forEach((e, i) => QA.put(e, ...at[i])); QA.wall(9, 12, 'v'); QA.step(3.4); },
      over() { QA.start(3); QA.wall(15, 16, 'v'); G.lives = 1; G.score = 4210; G.setState('dying'); QA.step(3); },
      paused() { QA.start(6); G.enemies.forEach((e, i) => QA.put(e, 30 + i * 3, 10 + i * 4)); QA.wall(18, 12, 'v'); QA.settle(); QA.step(0.5); G.setState('paused'); QA.step(0.2); },
      victory() { G.score = 48210; G.newBest = true; G.demo = false; G.painting = 8; G.cam = 1; G.next = null; G.curtain = 0; G.setState('victory'); QA.step(5.9); },
    },
    show(name) {
      seed = 7; const n = errors.length; this.scenes[name](); render(ctx);
      return { scene: name, state: G.state, lit: Math.floor(G.grid.frac() * 100), lives: G.lives, score: G.score, creatures: G.enemies.map(e => e.type), boss: G.boss && { phase: G.boss.phase, hp: +G.boss.hp.toFixed(2) }, errors: errors.length - n };
    },

    // ── a bot plays lands from..to, helped along when it stalls ──
    soak(from, to, seconds = 40) {
      const s = { walls: 0, captures: 0, broken: 0, clears: 0, falls: 0 }; seed = 99 + from;
      Bus.on('launch', () => s.walls++); Bus.on('capture', () => s.captures++); Bus.on('break', () => s.broken++); Bus.on('fall', () => s.falls++);
      for (let i = from; i <= to; i++) {
        this.start(i); G.landT = 0; let wait = 0;
        for (let t = 0, n = 0; t < seconds && G.state !== 'clear'; t += DT) {
          if (G.state === 'over') G.newRun(i);
          if (G.state === 'play' && !G.arms.length && (wait -= DT) <= 0) { wait = 0.2 + Math.random() * 0.4; this.aim(1 + Math.floor(Math.random() * (COLS - 2)), 1 + Math.floor(Math.random() * (ROWS - 2)), Math.random() < 0.5 ? 'h' : 'v'); G.launch(); }
          if (t > seconds * 0.8 && G.state === 'play' && !G.endAt) { if (G.boss) G.boss.confine(0, G); else if (!G.land.boss) G.win(300, 200); }
          this.tick(); if (++n % 20 === 0) render(ctx);
        }
        if (G.state === 'clear') s.clears++; this.step(1); render(ctx);
      }
      return s;
    },
    // Real frames through requestAnimationFrame, with the bot building.
    live(i, ms = 3000) {
      this.start(i); this.hold = false;
      return new Promise(done => {
        const gaps = [], t0 = performance.now(); let was = 0;
        requestAnimationFrame(function f(now) {
          if (was) gaps.push(now - was); was = now;
          if (G.state === 'play' && !G.arms.length && Math.random() < 0.05) { QA.aim(2 + Math.floor(Math.random() * 44), 2 + Math.floor(Math.random() * 28), Math.random() < 0.5 ? 'h' : 'v'); G.launch(); }
          if (now - t0 < ms) return requestAnimationFrame(f);
          QA.hold = true; gaps.sort((a, b) => a - b);
          done({ fps: Math.round(1000 * gaps.length / gaps.reduce((a, b) => a + b, 0)), p95: +gaps[Math.floor(gaps.length * 0.95)].toFixed(1), worst: +gaps[gaps.length - 1].toFixed(1) });
        });
      });
    },
  };
})();
