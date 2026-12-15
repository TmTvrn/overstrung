'use strict';
// ─────────────────────────────────────────────────────────────
//  FX: particles, shockwave rings, floating text, screen shake and
//  flash. The rules emit events on the Bus; this module turns them
//  into juice. Nothing here changes the outcome of the game.
// ─────────────────────────────────────────────────────────────

const FX = {
  particles: [], rings: [], texts: [],
  shake: 0, flash: 0, flashColor: '#ff2040',
  MAX_PARTICLES: 1200,

  reset() { this.particles = []; this.rings = []; this.texts = []; },

  // ── emitters ────────────────────────────────────────────
  burst(x, y, color, n, spd) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = rand(0.2, 1) * spd;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.3, 0.8), max: 0.8, color, size: rand(1.5, 3.2) });
    }
  },
  // Particles scattered over a rectangle (a wall arm).
  spray(rect, n, colors, spd, life, size) {
    const [x0, y0, x1, y1] = rect;
    for (let i = 0; i < n; i++) {
      const l = Array.isArray(life) ? rand(life[0], life[1]) : life;
      this.particles.push({
        x: rand(x0, x1), y: rand(y0, y1), vx: rand(-spd, spd), vy: rand(-spd, spd),
        life: l, max: Array.isArray(life) ? life[1] : life, color: colors[i % colors.length],
        size: Array.isArray(size) ? rand(size[0], size[1]) : size,
      });
    }
  },
  ring(x, y, r, max, life, color = '255,190,120') {
    this.rings.push({ x, y, r, max, life, life0: life, color });
  },
  floatText(x, y, s, color, life = 1, size = 13) {
    this.texts.push({ x: clamp(x, 70, FIELD_W - 70), y: clamp(y, 20, FIELD_H - 10), s, color, life, max: life, size });
  },
  addShake(n) { this.shake = Math.max(this.shake, n); },
  setFlash(a, color) { this.flash = a; this.flashColor = color; },

  // ── update / draw ───────────────────────────────────────
  update(dt) {
    this.shake = Math.max(0, this.shake - dt * 40);
    this.flash = Math.max(0, this.flash - dt);
    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 2.5; p.vy *= 1 - dt * 2.5; p.life -= dt; }
    this.particles = this.particles.filter(p => p.life > 0);
    if (this.particles.length > this.MAX_PARTICLES) this.particles.splice(0, this.particles.length - this.MAX_PARTICLES);
    for (const t of this.texts) { t.y -= dt * 22; t.life -= dt; }
    this.texts = this.texts.filter(t => t.life > 0);
    for (const r of this.rings) r.life -= dt;
    this.rings = this.rings.filter(r => r.life > 0);

    // the Warden's death throes
    const b = G.boss;
    if (b && b.dying >= 0 && G.state === 'play') {
      if (Math.random() < dt * 14) this.burst(b.x + rand(-24, 24), b.y + rand(-24, 24), ENEMY.warden.color, 10, 160);
      this.addShake(6);
    }
    // victory fireworks
    if (G.state === 'victory') {
      for (let i = 0; i < 3; i++) if (Math.random() < 0.1) this.burst(rand(0, FIELD_W), rand(0, FIELD_H * 0.6), `hsl(${rand(0, 360)},100%,70%)`, 20, 200);
    }
  },

  // Particles and shockwaves, in field coordinates.
  drawWorld(c) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const p of this.particles) {
      c.globalAlpha = clamp(p.life / p.max, 0, 1);
      c.fillStyle = p.color; c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    c.globalAlpha = 1;
    for (const r of this.rings) {
      const k = clamp(1 - r.life / r.life0, 0, 1);
      c.strokeStyle = `rgba(${r.color},${1 - k})`; c.lineWidth = 3;
      c.beginPath(); c.arc(r.x, r.y, Math.max(0, r.r + (r.max - r.r) * k), 0, Math.PI * 2); c.stroke();
    }
    c.restore();
  },

  // Floating score / status text, in field coordinates.
  drawTexts(c) {
    c.save();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.7)';
    for (const tx of this.texts) {
      c.globalAlpha = clamp(tx.life / tx.max * 2, 0, 1);
      c.font = `800 ${tx.size}px ${FONT}`;
      c.strokeText(tx.s, tx.x, tx.y);
      c.fillStyle = tx.color; c.fillText(tx.s, tx.x, tx.y);
    }
    c.restore();
  },

  // Full-screen flash, in view coordinates.
  drawFlash(c) {
    if (this.flash <= 0) return;
    c.save(); c.globalAlpha = this.flash * 0.6; c.fillStyle = this.flashColor; c.fillRect(0, 0, VIEW_W, VIEW_H); c.restore();
  },
};

// ── event reactions ───────────────────────────────────────────
Bus.on('levelStart', () => FX.reset());
Bus.on('armBreak', ({ rect, shielded }) => {
  FX.spray(rect, 26, ['#ffffff', '#ff5a6a'], 160, [0.4, 0.9], [1.5, 3.5]);
  if (shielded) { FX.shake = 6; return; }
  FX.shake = 12; FX.setFlash(0.35, '#ff2040');
});
Bus.on('armComplete', ({ rect }) => {
  FX.addShake(2.5);
  FX.spray(rect, 10, ['#bff4ff'], 40, 0.5, 2);
});
Bus.on('startle', ({ enemy }) => FX.burst(enemy.x, enemy.y, ENEMY.skitter.color, 5, 80));
Bus.on('split', ({ x, y }) => FX.burst(x, y, ENEMY.splitter.color, 16, 140));
Bus.on('spawn', ({ x, y, type }) => FX.burst(x, y, ENEMY[type].color, 8, 90));
Bus.on('massive', () => FX.addShake(6));
Bus.on('detonate', ({ x, y, radius }) => {
  FX.shake = 16; FX.setFlash(0.25, '#ffb060');
  FX.burst(x, y, '#ffb347', 40, 320); FX.burst(x, y, '#ffffff', 16, 200);
  FX.ring(x, y, 4, radius, 0.45);
});
Bus.on('kill', ({ x, y, type }) => FX.burst(x, y, ENEMY[type].color, 12, 150));
Bus.on('pickup', ({ x, y, color }) => FX.burst(x, y, color, 18, 160));
Bus.on('pickupSpawn', ({ x, y, color }) => FX.burst(x, y, color, 10, 80));
Bus.on('pickupExpire', ({ x, y, color }) => FX.burst(x, y, color || '#556', 6, 60));
Bus.on('sparkDie', ({ x, y }) => FX.burst(x, y, '#ff7ac0', 4, 60));
Bus.on('bossPhase', () => { FX.shake = 14; });
Bus.on('bossDefeated', ({ x, y }) => {
  FX.shake = 24; FX.setFlash(0.6, '#ffffff');
  FX.burst(x, y, ENEMY.warden.color, 80, 420); FX.burst(x, y, '#ffffff', 40, 300);
  FX.ring(x, y, 10, 400, 0.9);
});
