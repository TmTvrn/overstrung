'use strict';
// ─────────────────────────────────────────────────────────────
//  FX: motes, sparks, rings, short words and the shake. Listens to
//  the Bus; never touches the rules. Loudness follows importance:
//  most things are a few motes, a detonation is a jolt, and only
//  the Warden's fall fills the screen.
// ─────────────────────────────────────────────────────────────

const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

const FX = {
  bits: [], rings: [], arcs: [], words: [], fires: [], dust: [],
  shake: 0, hurt: 0, flash: 0,
  // presentation keeps its own dice, so drawing never changes how a run plays out
  seed: 1, r(a = 0, b = 1) { let t = this.seed = this.seed + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return a + ((t ^ t >>> 14) >>> 0) / 4294967296 * (b - a); },

  bit(x, y, vx, vy, life, color, size, o = {}) { if (this.bits.length < 420) this.bits.push({ x, y, vx, vy, life, max: life, color, size, drag: 2.2, rise: 0, ...o }); },
  // embers thrown out from a point
  spray(x, y, n, speed, color, o) { for (let i = 0; i < n; i++) { const a = this.r(0, TAU), s = speed * this.r(0.25, 1); this.bit(x, y, Math.cos(a) * s, Math.sin(a) * s, this.r(0.35, 0.9), color, this.r(1, 2.4), o); } },
  ring(x, y, r0, r1, life, color, w = 2) { this.rings.push({ x, y, r0, r1, life, max: life, color, w }); },
  jolt(n) { if (!CALM) this.shake = Math.max(this.shake, n); },
  say(x, y, s, big = false) {
    const size = big ? 34 : 19, life = big ? 1.9 : clamp(0.9 + s.length * 0.03, 1.1, 2.4), half = s.length * size * 0.25 + 8;
    y = clamp(y, 26, FIELD_H - 20); x = clamp(x, half, FIELD_W - half);
    for (let k = 0; k < 6; k++) { const o = this.words.find(w => Math.abs(w.x - x) < w.half + half && Math.abs(w.y - y) < (w.size + size) * 0.55); if (!o) break; y = o.y + (o.y > 70 ? -1 : 1) * (o.size + size) * 0.6; }
    this.words.push({ x, y, s, size, life, max: life, half });
  },

  update(dt) {
    this.shake *= Math.exp(-dt * 7); if (this.shake < 0.1) this.shake = 0;
    this.hurt = Math.max(0, this.hurt - dt * 1.6); this.flash = Math.max(0, this.flash - dt * 2.2);
    const age = l => { for (const o of l) o.life -= dt; return l.filter(o => o.life > 0); };
    for (const p of this.bits) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy = p.vy * k - p.rise * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    for (const w of this.words) w.y -= dt * 10;
    this.bits = age(this.bits); this.rings = age(this.rings); this.arcs = age(this.arcs); this.words = age(this.words); this.fires = age(this.fires);
    // dust hangs in the air of every land and is shoved about by what happens
    while (this.dust.length < 70) this.dust.push({ x: this.r(0, FIELD_W), y: this.r(0, FIELD_H), vx: 0, vy: 0, p: this.r(0, TAU), s: this.r(0.7, 1.7) });
    for (const d of this.dust) {
      d.p += dt; d.vx += (Math.sin(d.p * 0.6) * 7 - d.vx) * dt * 1.5; d.vy += (Math.cos(d.p * 0.45) * 5 - 3 - d.vy) * dt * 1.5;
      for (const r of this.rings) { const dx = d.x - r.x, dy = d.y - r.y, q = Math.hypot(dx, dy) || 1, R = r.r0 + (r.r1 - r.r0) * (1 - r.life / r.max); if (Math.abs(q - R) < 26) { d.vx += dx / q * 420 * dt; d.vy += dy / q * 420 * dt; } }
      d.x = (d.x + d.vx * dt + FIELD_W) % FIELD_W; d.y = (d.y + d.vy * dt + FIELD_H) % FIELD_H;
    }
    const b = G.boss;
    if (b && b.dying >= 0) { this.jolt(3 + b.dying * 3); if (this.r() < dt * 40) this.spray(b.x, b.y, 3, 260, b.P.color); }
  },

  drawDust(c) { c.fillStyle = IVORY; for (const d of this.dust) { c.globalAlpha = 0.16 + 0.14 * Math.sin(d.p * 1.7); c.fillRect(d.x, d.y, d.s, d.s); } c.globalAlpha = 1; },
  draw(c) {
    for (const f of this.fires) {               // painted, not added, so it holds its colour over a bright land
      const k = 1 - f.life / f.max, R = f.r * (0.45 + 0.55 * (1 - (1 - k) ** 4)), a = 1 - smooth((k - 0.35) / 0.65), g = c.createRadialGradient(f.x, f.y - k * 10, 0, f.x, f.y, R), h = 1 - k;
      g.addColorStop(0, `rgba(255,${lerp(120, 246, h)},${lerp(50, 214, h)},${a})`); g.addColorStop(0.35, `rgba(255,${lerp(70, 176, h)},${lerp(40, 80, h)},${a})`); g.addColorStop(0.7, `rgba(${lerp(70, 226, h)},${lerp(28, 70, h)},38,${a * 0.9})`); g.addColorStop(1, 'rgba(30,12,22,0)');
      c.fillStyle = g; c.beginPath(); c.arc(f.x, f.y, R, 0, TAU); c.fill();
    }
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (const r of this.rings) { const k = 1 - r.life / r.max, e = 1 - (1 - k) ** 3; c.globalAlpha = (1 - k) ** 1.5; c.strokeStyle = r.color; c.lineWidth = r.w * (1 - k * 0.6); c.beginPath(); c.arc(r.x, r.y, lerp(r.r0, r.r1, e), 0, TAU); c.stroke(); }
    for (const a of this.arcs) { c.globalAlpha = a.life / a.max; c.strokeStyle = '#ffe9cf'; c.lineWidth = 2.5; c.beginPath(); for (const [x, y] of a.pts) c.lineTo(x, y); c.stroke(); }
    for (const p of this.bits) {
      const k = p.life / p.max; c.globalAlpha = Math.min(1, k * 1.6);
      if (p.streak) { c.strokeStyle = p.color; c.lineWidth = p.size; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045); c.stroke(); }
      else glow(c, p.x, p.y, p.size * 3.2, p.color, 1);
    }
    c.restore();
  },
  drawWords(c) {
    for (const w of this.words) {
      const t = w.max - w.life, z = 1 + 0.25 * Math.exp(-t * 14);
      c.save(); c.translate(w.x, w.y); c.scale(z, z); type(c, w.s, 0, 0, w.size, { align: 'center', alpha: Math.min(1, t * 8, w.life * 2.5), shade: 1 }); c.restore();
    }
  },
};

Bus.on('land', () => { FX.bits = []; FX.rings = []; FX.arcs = []; FX.fires = []; FX.words = []; FX.shake = FX.hurt = FX.flash = 0; });
Bus.on('launch', ({ x, y }) => { FX.spray(x, y, 5, 70, GOLD); FX.ring(x, y, 4, 22, 0.3, GOLD, 1.5); });
Bus.on('seal', ({ rect: [x0, y0, x1, y1] }) => { FX.jolt(1.6); for (let i = 0; i < 10; i++) FX.bit(FX.r(x0, x1), FX.r(y0, y1), FX.r(-24, 24), FX.r(-24, 24), FX.r(0.4, 0.9), GOLD, 1.3, { rise: 30 }); });
Bus.on('capture', ({ x, y, cells, points, chain, quiet }) => {
  const n = cells.length, big = clamp(n / 500, 0, 1);
  for (let i = 0; i < Math.min(60, 6 + n / 9); i++) { const c = cells[Math.floor(FX.r(0, n))]; FX.bit(mid(c % COLS), mid((c / COLS) | 0), FX.r(-10, 10), FX.r(-14, 0), FX.r(0.9, 2.2), i % 3 ? GOLD : IVORY, FX.r(0.8, 1.9), { rise: 26, drag: 1 }); }
  if (!quiet) FX.ring(x, y, 10, 60 + big * 260, 0.5 + big * 0.4, GOLD, 1.5 + big * 2);
  if (n > 200) FX.jolt(3 + big * 3);
  let sx = 0, sy = 0; for (const c of cells) { sx += mid(c % COLS); sy += mid((c / COLS) | 0); }
  if (!G.demo && !quiet) FX.say(sx / n, sy / n, `+${points.toLocaleString('en')}${chain > 1 ? `  ×${chain}` : ''}`, n > 200);
});
Bus.on('break', ({ rect: [x0, y0, x1, y1], x, y, free }) => {
  for (let i = 0; i < 26; i++) FX.bit(FX.r(x0, x1), FX.r(y0, y1), FX.r(-150, 150), FX.r(-150, 150), FX.r(0.3, 0.8), i % 3 ? DANGER : IVORY, FX.r(1, 2), { streak: true, drag: 3 });
  FX.ring(x, y, 4, 40, 0.35, DANGER, 2.5); if (!free) { FX.jolt(9); FX.hurt = 1; }
});
Bus.on('split', ({ x, y }) => { FX.spray(x, y, 14, 150, ENEMY.splitter.color); FX.ring(x, y, 6, 34, 0.35, ENEMY.splitter.color); });
Bus.on('gift', ({ x, y }) => { FX.spray(x, y, 16, 120, GOLD, { rise: 40 }); FX.ring(x, y, 8, 44, 0.45, GOLD); });
// a creature caught by the light comes apart into it
Bus.on('disperse', ({ x, y, type }) => { FX.spray(x, y, 16, 90, ENEMY[type].color, { rise: 50, drag: 1.4 }); FX.ring(x, y, 4, 30, 0.5, ENEMY[type].color); });
Bus.on('blast', ({ x, y, victims }) => {
  FX.jolt(11); FX.flash = CALM ? 0 : 0.16;
  FX.ring(x, y, 6, TUNE.blast, 0.55, '#ffb07a', 6); 
  FX.fires.push({ x, y, r: TUNE.blast * 0.85, life: 0.7, max: 0.7 });
  FX.spray(x, y, 34, 330, '#ff9a55', { streak: true, drag: 3.2 }); FX.spray(x, y, 18, 130, '#ffd9a0', { rise: 60 });
  for (const e of victims) {                    // the blast jumps to each neighbour, which goes in its own colour
    const pts = [[x, y]]; for (let i = 1; i < 6; i++) pts.push([lerp(x, e.x, i / 6) + FX.r(-8, 8), lerp(y, e.y, i / 6) + FX.r(-8, 8)]);
    pts.push([e.x, e.y]); FX.arcs.push({ pts, life: 0.35, max: 0.35 });
    const col = ENEMY[e.type].color; FX.ring(e.x, e.y, 4, 38, 0.5, col, 3); FX.spray(e.x, e.y, 20, 190, col); FX.bit(e.x, e.y, 0, 0, 0.45, col, 10);
  }
});
Bus.on('volley', ({ boss: b }) => { FX.jolt(2.5); FX.ring(b.x, b.y, b.r, b.r * 1.9, 0.25, b.P.color); });
Bus.on('phase', ({ boss: b, phase }) => { FX.jolt(9); FX.ring(b.x, b.y, b.r, 170, 0.7, b.P.color, 4); FX.spray(b.x, b.y, 40, 260, b.P.color, { streak: true }); G.say(b.x, b.y - 66, phase === 2 ? 'The Warden stirs' : 'The Warden burns', true); });
Bus.on('crushed', ({ boss: b }) => { FX.jolt(8); FX.ring(b.x, b.y, 150, b.r, 0.6, '#fff1d8', 2); });
Bus.on('fall', ({ x, y }) => {
  FX.jolt(16); FX.flash = CALM ? 0.25 : 1;
  FX.ring(x, y, 20, 760, 1.5, '#fff1d8', 7); FX.ring(x, y, 10, 420, 1.1, GOLD, 4);
  FX.spray(x, y, 90, 520, GOLD, { streak: true, drag: 1.8 }); FX.spray(x, y, 80, 260, IVORY, { rise: 40, drag: 1.2 });
});
