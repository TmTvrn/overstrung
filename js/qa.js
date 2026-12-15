'use strict';
// ─────────────────────────────────────────────────────────────
//  QA bridge. Inert unless the page URL has ?qa=1.
//  With it on: Math.random is seeded, the real-time loop is held,
//  and window.QA drives the game with a fixed timestep so headless
//  captures land on exact frames. Loaded before every other script.
// ─────────────────────────────────────────────────────────────

const QA_ON = /[?&]qa=1(&|$)/.test(location.search);

if (QA_ON) (function () {
  let seed = 1;
  Math.random = function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };

  const errors = { console: [], page: [] };
  const origError = console.error.bind(console);
  console.error = (...a) => { errors.console.push(a.map(String).join(' ')); origError(...a); };
  addEventListener('error', e => errors.page.push(String(e.message || e)));
  addEventListener('unhandledrejection', e => errors.page.push(String(e.reason)));

  const DT = 1 / 60;
  const sfx = {};
  const cellX = cx => (cx + 0.5) * CELL;
  const fxStore = () => (typeof FX !== 'undefined' ? FX : G);
  const round = (v, n = 2) => Math.round(v * 10 ** n) / 10 ** n;

  const QA = window.QA = {
    hold: true, errors, sfx, renderMs: [], updateMs: [], violations: [],

    seed(n) { seed = n | 0; },

    // Resolve once fonts and every backdrop have settled (loaded or failed).
    async ready() {
      await document.fonts.ready;
      if (typeof REVEAL_LOADED !== 'undefined') await REVEAL_LOADED;
      else await Promise.all(REVEAL_IMAGES.map(im => (im.complete && im.naturalWidth) ? 0 : new Promise(r => {
        im.addEventListener('load', r, { once: true }); im.addEventListener('error', r, { once: true });
      })));
      if (!Sound._qaWrapped) {
        const orig = Sound.play.bind(Sound);
        Sound.play = (n, a) => { sfx[n] = (sfx[n] || 0) + 1; return orig(n, a); };
        Sound._qaWrapped = true;
      }
      return this.images();
    },
    images() {
      return REVEAL_IMAGES.map(im => ({ src: (im.currentSrc || im.src || '').split('/').pop(), ok: !!(im.complete && im.naturalWidth), w: im.naturalWidth, h: im.naturalHeight }));
    },

    // ── fixed-timestep driving ───────────────────────────
    step(seconds) {
      const n = Math.max(1, Math.round(seconds / DT));
      for (let i = 0; i < n; i++) this.tick();
    },
    tick() {
      const t0 = performance.now();
      G.update(DT);
      this.updateMs.push(performance.now() - t0);
      if (this.updateMs.length > 4000) this.updateMs.splice(0, 2000);
      this.check();
    },
    until(pred, maxSeconds = 10) {
      let t = 0;
      while (t < maxSeconds) { if (pred()) return true; this.tick(); t += DT; }
      return !!pred();
    },
    render() {
      const t0 = performance.now();
      try { render(); } catch (e) { errors.page.push('render: ' + (e && e.message)); }
      this.renderMs.push(performance.now() - t0);
    },

    // ── world helpers (all go through the game's own code) ──
    place(e, cx, cy, vx, vy) {
      e.x = cellX(cx); e.y = cellX(cy); e.spawnT = 0;
      if (vx !== undefined) { e.vx = vx; e.vy = vy; }
      if (e.trail) e.trail = [];
    },
    // Build a wall instantly: grow both arms to their obstacles, then
    // complete them through the normal capture path.
    wall(cx, cy, orient) {
      if (G.grid.get(cx, cy)) return false;
      G.cursor.cx = cx; G.cursor.cy = cy; G.cursor.orient = orient;
      const arms = orient === 'h' ? [new Arm(cx, cy, -1, 0), new Arm(cx, cy, 1, 0)] : [new Arm(cx, cy, 0, -1), new Arm(cx, cy, 0, 1)];
      for (const a of arms) a.grow(1, 100000, G.grid);
      for (const a of arms) G.completeArm(a);
      return true;
    },
    // Where the player is aiming (staged walls leave the cursor on a wall).
    aim(cx, cy, orient) { G.cursor.cx = cx; G.cursor.cy = cy; if (orient) G.cursor.orient = orient; },
    // Fire a real wall from the cursor, exactly as a click would.
    // Hand the player a power-up through the normal pickup path.
    grant(value) { G.collect(new Pickup('gift', value, FIELD_W / 2, FIELD_H / 2)); },
    fire(cx, cy, orient) {
      G.cursor.cx = cx; G.cursor.cy = cy; G.cursor.orient = orient;
      G.launch();
    },
    start(levelIndex) {
      G.newRun(levelIndex);
      G.setState('play');
    },

    // ── invariants checked after every fixed tick ─────────
    check() {
      const bad = msg => { if (this.violations.length < 50) this.violations.push(`${G.state} L${G.levelIndex} t=${round(G.clock)}: ${msg}`); };
      const list = G.enemies.slice(); if (G.boss) list.push(G.boss);
      for (const e of list) {
        if (!Number.isFinite(e.x) || !Number.isFinite(e.y) || !Number.isFinite(e.vx) || !Number.isFinite(e.vy)) bad(`${e.type} non-finite`);
        else if (e.x < 0 || e.y < 0 || e.x > FIELD_W || e.y > FIELD_H) bad(`${e.type} outside field (${round(e.x)},${round(e.y)})`);
      }
      if (G.boss && !(G.boss.hp >= 0 && G.boss.hp <= 1)) bad(`boss hp ${G.boss.hp}`);
      if (G.grid.filled > INTERIOR) bad(`filled ${G.grid.filled} > interior`);
      if (!Number.isFinite(G.score) || !Number.isFinite(G.levelScore)) bad('score non-finite');
      if (G.lives < 0 && G.state === 'play') bad(`lives ${G.lives}`);
      if (fxStore().particles.length > 2000) bad(`particles ${fxStore().particles.length}`);
    },

    // ── telemetry ─────────────────────────────────────────
    telemetry() {
      const b = G.boss, f = fxStore();
      const s = {};
      for (const k in sfx) s[k] = sfx[k];
      for (const k in sfx) delete sfx[k];
      return {
        state: G.state, stage: G.state === 'title' ? null : G.stageLabel(), levelIndex: G.levelIndex,
        clock: round(G.clock), stateTime: round(G.stateT),
        capturedPct: round(G.grid.frac() * 100, 1), capturedPctShown: Math.floor(G.grid.frac() * 100), targetPct: TARGET * 100,
        lives: G.lives, score: G.score, levelScore: G.levelScore, stageMult: G.levelMult, chain: G.chain,
        powerups: { overdrive: G.overdrive, stasis: round(Math.max(0, G.stasis)), lightning: G.lightning, shield: G.shield },
        // The title cast is drawn at fixed layout spots, so report types only.
        titleCast: G.state === 'title' ? G.deco.map(e => e.type) : undefined,
        enemies: (G.state === 'title' ? [] : G.enemies).filter(e => !e.dead).map(e => {
          const o = { type: e.type, x: Math.round(e.x), y: Math.round(e.y), spawning: e.spawnT > 0 || undefined };
          if (e.fuse >= 0) o.fuse = round(e.fuse);
          if (e.isolated) o.isolated = true;
          return o;
        }),
        boss: b ? {
          hp: round(b.hp, 3), phase: b.phase, area: b.area, r: b.r, x: Math.round(b.x), y: Math.round(b.y),
          windup: b.tele > 0 ? { left: round(b.tele), of: round(b.teleMax || 0) } : null,
          volley: b.volley ? { n: b.volley.n, rings: b.volley.rings, speed: b.volley.speed } : null,
          ringsQueued: b.ringsLeft || 0, nextRingIn: b.ringsLeft ? round(b.ringT || 0) : null,
          dying: b.dying >= 0 ? round(b.dying) : null,
        } : null,
        sparks: G.sparks.length,
        arms: G.arms.map(a => ({ dir: [a.dx, a.dy], cells: a.covered, complete: !!a.complete, dead: !!a.dead, done: !!a.done })),
        pickups: G.pickups.map(p => ({ kind: p.kind, value: p.value })),
        fx: {
          particles: f.particles.length, rings: f.rings.length, pops: G.pops.length,
          floatTexts: f.texts.map(t => t.s), shake: round(f.shake), flash: round(f.flash),
        },
        sfxSinceLast: s,
        renderMsLast: this.renderMs.length ? round(this.renderMs[this.renderMs.length - 1]) : null,
        errors: { console: errors.console.slice(), page: errors.page.slice() },
        violations: this.violations.slice(),
      };
    },

    // ── deterministic capture scenarios ───────────────────
    // Each one starts from scratch with its own seed, drives the real
    // simulation and stops on the frame worth judging.
    scenarios: {
      title() {
        G.setState('title');
        QA.step(2.2);
      },
      intro() {
        G.newRun(5);              // stage 6 introduces the Volatile
        QA.step(0.9);
      },
      build() {
        QA.start(7);              // stage 8: every enemy type at once
        const spots = [[24, 14], [30, 21], [37, 12], [41, 24], [27, 26], [34, 17]];
        G.enemies.forEach((e, i) => QA.place(e, ...spots[i % spots.length]));
        QA.wall(10, 16, 'v');
        QA.wall(30, 7, 'h');
        QA.settle();
        QA.grant('lightning');    // collected earlier in the stage
        G.spawnPickup('gift', 'overdrive');
        G.spawnPickup('coin', 3);
        QA.step(1.5);
        QA.fire(25, 19, 'h');
        QA.step(0.3);
      },
      capture() {
        QA.start(3);              // stage 4: drifters + skitters
        const spots = [[36, 20], [40, 24], [38, 14], [43, 27]];
        G.enemies.forEach((e, i) => QA.place(e, ...spots[i % spots.length], 120, i % 2 ? 90 : -90));
        QA.grant('shield');       // collected earlier in the stage
        QA.wall(20, 8, 'h');
        QA.step(0.5);
        QA.fire(28, 20, 'v');
        QA.until(() => !G.arms.length, 3);
        QA.step(0.2);
      },
      fuse() {
        QA.volatilePocket();
        QA.until(() => G.enemies.some(e => e.type === 'volatile' && e.fuse >= 0 && e.fuse < 0.4), 3);
      },
      detonation() {
        QA.volatilePocket();
        const v = G.enemies.find(e => e.type === 'volatile');
        QA.until(() => v.dead, 3);
        QA.step(0.1);
      },
      bossPhase1() {
        QA.start(8);              // stage 9, opening minute: the Warden at full strength
        G.enemies.forEach(e => QA.place(e, 30, 22));
        QA.wall(7, 12, 'v');
        QA.aim(12, 24, 'h');
        QA.until(() => G.boss.tele > 0 && G.boss.tele < (G.boss.teleMax || 0.9) * 0.5, 8);
      },
      bossWindup() {
        QA.bossToRage();
        QA.until(() => G.boss.tele > 0 && G.boss.tele < (G.boss.teleMax || 0.9) * 0.35, 4);
      },
      bossVolley() {
        QA.bossToRage();
        QA.until(() => G.sparks.length > 0, 4);
        QA.step(0.3);
      },
      bossDefeat() {
        QA.bossToRage();
        QA.step(0.6);
        const b = G.boss, bx = Math.floor(b.x / CELL), by = Math.floor(b.y / CELL);
        if (bx - 3 > 12) QA.wall(bx - 3, by, 'v');
        if (bx + 3 < 36) QA.wall(bx + 3, by, 'v');
        QA.aim(5, 27, 'h');
        QA.until(() => !G.boss, 4);
        QA.step(0.3);
      },
      clear() {
        QA.start(2);              // stage 3
        const spots = [[3, 3], [5, 6], [4, 2], [6, 8]];
        G.enemies.forEach((e, i) => QA.place(e, ...spots[i % spots.length]));
        QA.wall(9, 12, 'v');
        QA.step(1.7);
      },
      finalClear() {
        QA.scenarios.bossDefeat();
        QA.until(() => G.state === 'clear', 4);
        QA.step(1.9);
      },
    },
    // Stage 6 staged mid-stage: a Volatile and a drifter sealed into a
    // 7x8 pocket (56 cells, under the 64-cell trap limit) left of centre.
    volatilePocket() {
      QA.start(5);
      const v = G.enemies.find(e => e.type === 'volatile');
      const ds = G.enemies.filter(e => e.type === 'drifter');
      QA.place(v, 18, 14); QA.place(ds[0], 20, 17); QA.place(ds[1], 34, 8); QA.place(ds[2], 40, 24);
      QA.wall(15, 16, 'v'); QA.wall(23, 16, 'v');
      QA.wall(19, 11, 'h');
      QA.settle();
      QA.wall(19, 20, 'h');     // seals the pocket: the fuse lights
      QA.aim(33, 17, 'v');
    },
    bossToRage() {
      QA.start(8);                // stage 9: The Warden
      G.enemies.forEach(e => QA.place(e, 27, 13));
      QA.wall(12, 16, 'v'); QA.wall(36, 16, 'v');
      QA.wall(24, 8, 'h'); QA.wall(24, 24, 'h');
      QA.settle();
      QA.aim(16, 21, 'v');
    },
    // Staging shortcut: setup walls are built in one frame, but in play they
    // would be seconds apart, so drop their now-stale score popups.
    settle() { const f = fxStore(); f.texts.length = 0; },

    // Run one scenario and return its telemetry.
    run(name, seed = 7) {
      this.seed(seed);
      const before = errors.page.length + errors.console.length;
      try { this.scenarios[name](); }
      catch (e) { errors.page.push(`scenario ${name}: ${e && e.message}`); }
      this.render();
      const t = this.telemetry();
      t.scenario = name;
      t.newErrors = errors.page.length + errors.console.length - before;
      return t;
    },

    // ── autoplay soak: a bot plays every stage (and some of Endless),
    //    forcing progress when it stalls, rendering at ~10 Hz. ──
    soak(secondsPerStage = 40, stages = 13) {
      const stats = { stages: 0, launches: 0, captures: 0, breaks: 0, clears: 0, bossKills: 0, gameOvers: 0, renders: 0, simSeconds: 0 };
      this.seed(1234);
      G.newRun(0);
      let fireT = 0, n = 0;
      const startStage = () => { stats.stages++; };
      startStage();
      let stageT = 0, lastLevel = G.levelIndex;
      const total = secondsPerStage * stages;
      for (let t = 0; t < total && stats.stages <= stages; t += DT) {
        if (G.state === 'intro' && G.stateT > 0.5) G.setState('play');
        if (G.state === 'clear' && G.stateT > 1.3) { G.nextLevel(); }
        if (G.state === 'victory') { G.loadLevel(LEVELS.length); }
        if (G.state === 'over') { stats.gameOvers++; G.newRun(G.levelIndex, true); }
        if (G.levelIndex !== lastLevel) { lastLevel = G.levelIndex; stageT = 0; startStage(); }
        if (G.state === 'play') {
          stageT += DT; fireT -= DT;
          if (fireT <= 0 && !G.arms.length) {
            fireT = 0.35 + Math.random() * 0.5;
            for (let k = 0; k < 40; k++) {
              const cx = 1 + Math.floor(Math.random() * (COLS - 2)), cy = 1 + Math.floor(Math.random() * (ROWS - 2));
              if (!G.grid.get(cx, cy)) { G.cursor.orient = Math.random() < 0.5 ? 'h' : 'v'; G.cursor.cx = cx; G.cursor.cy = cy; G.launch(); stats.launches++; break; }
            }
          }
          if (stageT > secondsPerStage * 0.8) {
            if (G.boss && G.boss.dying < 0) { G.boss.setArea(0, G); }
            else if (!G.level.boss && !G.clearAt) G.levelClear();
          }
        }
        const lives = G.lives, cap = G.lastCapture, wasBoss = !!G.boss, wasClear = G.state === 'clear';
        this.tick();
        if (G.lives < lives) stats.breaks++;
        if (G.lastCapture !== cap) stats.captures++;
        if (wasBoss && !G.boss) stats.bossKills++;
        if (!wasClear && G.state === 'clear') stats.clears++;
        if (++n % 6 === 0) { this.render(); stats.renders++; }
        stats.simSeconds += DT;
      }
      stats.simSeconds = round(stats.simSeconds, 1);
      stats.reachedLevel = G.levelIndex;
      return stats;
    },

    // Offline cost: renders run back-to-back inside one task, so Chrome
    // rasterizes in occasional big flushes; only the amortized figure is
    // meaningful. The live loop measurement (capture.mjs) is the real one.
    perf(levelIndex = 7, seconds = 6) {
      this.seed(99);
      this.start(levelIndex);
      this.renderMs = []; this.updateMs = [];
      const t0 = performance.now();
      for (let t = 0; t < seconds; t += DT) {
        if (!G.arms.length && Math.random() < 0.05) {
          G.cursor.orient = Math.random() < 0.5 ? 'h' : 'v';
          G.cursor.cx = 2 + Math.floor(Math.random() * (COLS - 4)); G.cursor.cy = 2 + Math.floor(Math.random() * (ROWS - 4));
          G.launch();
        }
        this.tick(); this.render();
      }
      const frames = this.renderMs.length, total = performance.now() - t0;
      const upd = this.updateMs.slice().sort((x, y) => x - y);
      return { frames, amortizedFrameMs: round(total / frames), updateMsP95: round(upd[Math.floor(upd.length * 0.95)]) };
    },
    // Real-time loop with a bot firing walls; reports true frame intervals.
    live(levelIndex = 7, ms = 3000) {
      return new Promise(resolve => {
        this.start(levelIndex); this.hold = false;
        const iv = []; let prev = 0; const t0 = performance.now();
        const step = now => {
          if (prev) iv.push(now - prev); prev = now;
          if (G.state === 'play' && !G.arms.length && Math.random() < 0.05) {
            G.cursor.orient = Math.random() < 0.5 ? 'h' : 'v';
            G.cursor.cx = 2 + Math.floor(Math.random() * (COLS - 4)); G.cursor.cy = 2 + Math.floor(Math.random() * (ROWS - 4));
            G.launch();
          }
          if (now - t0 < ms) requestAnimationFrame(step);
          else {
            this.hold = true;
            const s = iv.slice().sort((a, b) => a - b);
            resolve({ frames: iv.length, fps: round(1000 * iv.length / (now - t0 - (iv.length ? 0 : 1)), 1), frameMsP50: round(s[s.length >> 1]), frameMsP95: round(s[Math.floor(s.length * 0.95)]), frameMsMax: round(s[s.length - 1]), longFrames: s.filter(v => v > 33.4).length, state: G.state });
          }
        };
        requestAnimationFrame(step);
      });
    },
  };
})();
