'use strict';
// ─────────────────────────────────────────────────────────────
//  Procedural audio: every sound effect and the music are synthesized
//  with WebAudio at runtime. No audio files.
//  Mix: sfx + music (→ lowpass for hush sweeps) → master → glue
//  compressor → limiter. Voices are capped and chatty sounds are
//  rate-limited, so a busy screen never turns to mush or clips.
// ─────────────────────────────────────────────────────────────

// Minimum seconds between two plays of the same sound.
const SFX_GAP = {
  bounce: 0.05, fuse: 0.05, complete: 0.04, capture: 0.05, explode: 0.06, throe: 0.09, hatch: 0.12,
  pickupSpawn: 0.25, expire: 0.15, bossHurt: 0.2, skitter: 0.06, split: 0.05, lockdown: 0.1,
  trapped: 0.1, deny: 0.08, rotate: 0.03, menu: 0.03, build: 0.03, pickup: 0.04, coin: 0.05,
};

const Sound = {
  ctx: null, master: null, sfx: null, music: null, musicLP: null, noiseBuf: null, curve: null,
  sfxOn: true, musicOn: true, MUSIC_VOL: 0.32,
  voices: 0, MAX_VOICES: 44, last: {},

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.build(new AC());
    Music.start();
  },

  // Wire the mix on a context (an OfflineAudioContext works too, for level checks).
  build(ctx) {
    this.ctx = ctx; this.voices = 0; this.last = {};
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20;
    limiter.attack.value = 0.001; limiter.release.value = 0.12;
    limiter.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 8; comp.ratio.value = 3.5;
    comp.attack.value = 0.004; comp.release.value = 0.2;
    comp.connect(limiter);
    this.master = ctx.createGain(); this.master.gain.value = 0.62; this.master.connect(comp);
    this.sfx = ctx.createGain(); this.sfx.gain.value = this.sfxOn ? 1 : 0; this.sfx.connect(this.master);
    this.musicLP = ctx.createBiquadFilter(); this.musicLP.type = 'lowpass'; this.musicLP.frequency.value = 18000;
    this.musicLP.connect(this.master);
    this.music = ctx.createGain(); this.music.gain.value = this.musicOn ? this.MUSIC_VOL : 0; this.music.connect(this.musicLP);
    const len = ctx.sampleRate * 1.5;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // soft-clip curve for grit (detonations, the boss)
    this.curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; this.curve[i] = Math.tanh(x * 3.2) / Math.tanh(3.2); }
  },

  setSfx(on) { this.sfxOn = on; if (this.sfx) this.sfx.gain.value = on ? 1 : 0; },
  setMusic(on) {
    this.musicOn = on; if (!this.music) return;
    const g = this.music.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now); g.setTargetAtTime(on ? this.MUSIC_VOL : 0, now, 0.05);
  },

  // Pull the music down briefly so a big moment owns the mix.
  duck(depth = 0.35, hold = 0.15, rel = 0.6) {
    const ctx = this.ctx; if (!ctx || !this.musicOn) return;
    const g = this.music.gain, now = ctx.currentTime;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(this.MUSIC_VOL * depth, now + 0.03);
    g.setTargetAtTime(this.MUSIC_VOL, now + 0.03 + hold, rel / 3);
  },

  // Voice budget: low-priority sounds drop first when the screen gets busy.
  voice(pri) {
    if (this.voices >= this.MAX_VOICES + (pri ? 28 : 0)) return false;
    this.voices++; return true;
  },
  release(src) { src.onended = () => { this.voices = Math.max(0, this.voices - 1); }; },

  // One oscillator voice. o: type, slide (end Hz), slideT, vol, attack, hold, delay, detune,
  // lp / lpTo (lowpass sweep), q, dist (soft clip), dest, pri.
  tone(freq, dur, o = {}) {
    const ctx = this.ctx; if (!ctx || !this.voice(o.pri)) return;
    const t = ctx.currentTime + (o.delay || 0);
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'square';
    osc.frequency.setValueAtTime(freq, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t + (o.slideT || dur));
    if (o.detune) osc.detune.value = o.detune;
    const v = o.vol ?? 0.15, a = o.attack || 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + a);
    if (o.hold) g.gain.setValueAtTime(v, t + a + o.hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (o.dist) { const w = ctx.createWaveShaper(); w.curve = this.curve; node.connect(w); node = w; }
    if (o.lp) {
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.lp, t);
      if (o.lpTo) f.frequency.exponentialRampToValueAtTime(o.lpTo, t + dur);
      if (o.q) f.Q.value = o.q;
      node.connect(f); node = f;
    }
    node.connect(g); g.connect(o.dest || this.sfx);
    this.release(osc);
    osc.start(t); osc.stop(t + dur + 0.02);
  },

  // One filtered-noise voice. o: ftype, f0, f1 (filter sweep), q, vol, attack, delay, dest, pri.
  noise(dur, o = {}) {
    const ctx = this.ctx; if (!ctx || !this.voice(o.pri)) return;
    const t = ctx.currentTime + (o.delay || 0);
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = o.ftype || 'lowpass';
    f.frequency.setValueAtTime(o.f0 || 3000, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
    if (o.q) f.Q.value = o.q;
    const g = ctx.createGain(), v = o.vol ?? 0.2;
    if (o.attack) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + o.attack); }
    else g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(o.dest || this.sfx);
    this.release(src);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  },

  // The Warden's wind-up: a detuned pair sweeping up through a resonant filter,
  // with a tremolo that speeds up, so you hear exactly when the volley will land.
  charge(dur, phase) {
    const ctx = this.ctx; if (!this.voice(true)) return;
    const t = ctx.currentTime, f0 = [0, 70, 82, 96][phase] || 70, f1 = f0 * 4;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.12, t + dur * 0.96);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.04);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 5;
    lp.frequency.setValueAtTime(260, t); lp.frequency.exponentialRampToValueAtTime(3800, t + dur);
    const trem = ctx.createGain(); trem.gain.value = 0.6;
    const lfo = ctx.createOscillator(), depth = ctx.createGain(); depth.gain.value = 0.4;
    lfo.frequency.setValueAtTime(5, t); lfo.frequency.exponentialRampToValueAtTime(26, t + dur);
    lfo.connect(depth); depth.connect(trem.gain);
    const oscs = [['sawtooth', -9], ['square', 8]].map(([type, det]) => {
      const o = ctx.createOscillator(); o.type = type; o.detune.value = det;
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      o.connect(lp); return o;
    });
    lp.connect(trem); trem.connect(out); out.connect(this.sfx);
    this.release(oscs[0]);
    for (const o of [lfo, ...oscs]) { o.start(t); o.stop(t + dur + 0.08); }
    this.noise(dur, { ftype: 'bandpass', f0: 700, f1: 6000, q: 2, vol: 0.07, attack: dur * 0.9, pri: true });
  },

  play(name, arg) {
    if (!this.ctx || !this.sfxOn) return;
    const gap = SFX_GAP[name];
    if (gap) { const now = this.ctx.currentTime; if (now - (this.last[name] ?? -9) < gap) return; this.last[name] = now; }
    const P = { pri: true };
    switch (name) {
      case 'build':
        this.tone(330, 0.09, { slide: 990, vol: 0.095, lp: 3200 });
        this.noise(0.12, { ftype: 'bandpass', f0: 1200, f1: 4200, q: 1.2, vol: 0.07 });
        break;
      case 'complete': this.tone(160, 0.18, { type: 'sine', slide: 70, vol: 0.28 }); this.noise(0.08, { f0: 1800, vol: 0.1 }); break;
      case 'capture': {
        // Arpeggio on the chord the music is playing right now, so captures sit in the song.
        // Bigger regions: more notes, longer tails, a body thump and shimmer. Chains climb.
        const { cells = 20, chain = 1 } = typeof arg === 'object' && arg ? arg : { cells: arg || 20 };
        const ch = Music.chord(), size = clamp(Math.log2(Math.max(1, cells) / 6) / 6, 0, 1);
        const n = 3 + Math.round(size * 4), start = Math.min(4, chain - 1), step = 0.05 - size * 0.015;
        const v = 0.07 + 0.03 * size;
        for (let i = 0; i < n; i++) {
          const k = Math.min(10, start + i), f = ch[k % 3] * 2 * 2 ** Math.floor(k / 3);
          this.tone(f, 0.18 + size * 0.25, { type: 'triangle', vol: v, delay: i * step });
          if (i >= n - 2) this.tone(f * 2, 0.12 + size * 0.2, { type: 'sine', vol: v * 0.35, delay: i * step });
        }
        if (cells >= 40) this.tone(ch[0], 0.32, { type: 'sine', slide: ch[0] / 2, vol: 0.1 + 0.16 * size });
        if (cells >= 120) this.noise(0.55, { ftype: 'bandpass', f0: 2200, f1: 9000, q: 1.5, vol: 0.04 + 0.04 * size, attack: 0.08 });
        if (chain > 1) this.tone(ch[0] * 8 * (chain >= 4 ? 2 : 1), 0.6, { type: 'sine', vol: 0.035 + chain * 0.006, delay: n * step });
        break;
      }
      case 'massive': {
        // A bloom: the current chord swells open over a sub drop and an airy riser.
        const ch = Music.chord();
        ch.forEach((f, i) => {
          this.tone(f * 2, 1.5, { type: 'sawtooth', vol: 0.04, attack: 0.22, lp: 500, lpTo: 4200, detune: i * 5 - 5, ...P });
          this.tone(f * 4, 1.3, { type: 'triangle', vol: 0.035, attack: 0.3, ...P });
        });
        this.tone(ch[0], 0.8, { type: 'sine', slide: ch[0] / 4, vol: 0.28, ...P });
        this.noise(0.9, { ftype: 'highpass', f0: 1500, f1: 8000, vol: 0.07, attack: 0.3, ...P });
        this.duck(0.5, 0.1, 0.8);
        break;
      }
      case 'break':
        this.noise(0.45, { f0: 2400, f1: 150, vol: 0.32, ...P });
        this.tone(220, 0.4, { type: 'sawtooth', slide: 50, vol: 0.16, lp: 1200, ...P });
        this.tone(90, 0.3, { type: 'sine', slide: 35, vol: 0.3, ...P });
        this.duck(0.45, 0.1, 0.5);
        break;
      case 'shield': this.tone(900, 0.3, { type: 'sine', slide: 300, vol: 0.2 }); this.noise(0.2, { ftype: 'highpass', f0: 3000, vol: 0.08 }); break;
      case 'pickup': [880, 1320, 1760].forEach((f, i) => this.tone(f, 0.12, { type: 'triangle', vol: 0.11, delay: i * 0.05 })); break;
      case 'pickupSpawn':
        this.tone(arg === 'coin' ? 1318.5 : 1568, 0.15, { type: 'sine', vol: 0.03 });
        this.tone(arg === 'coin' ? 1760 : 2093, 0.22, { type: 'sine', vol: 0.025, delay: 0.06 });
        break;
      case 'expire': this.tone(880, 0.18, { type: 'sine', slide: 330, vol: 0.035 }); break;
      case 'coin': this.tone(1046, 0.08, { vol: 0.09 }); this.tone(1568, 0.25, { vol: 0.09, delay: 0.07 }); break;
      case 'badcoin': this.tone(330, 0.35, { type: 'sawtooth', slide: 110, vol: 0.14, lp: 1500 }); break;
      case 'bounce': this.tone(arg || 600, 0.03, { type: 'sine', vol: 0.025 }); break;
      // the Volatile's fuse beeps climb as it burns down
      case 'fuse': { const p = clamp(arg || 0, 0, 1); this.tone(1200 + 900 * p, 0.05, { vol: 0.07 + 0.05 * p, ...P }); break; }
      case 'trapped':
        this.tone(660, 0.08, { vol: 0.05, slide: 990, lp: 3000 });
        this.tone(990, 0.09, { vol: 0.05, slide: 1480, lp: 3000, delay: 0.1 });
        break;
      case 'explode':
        this.noise(0.9, { f0: 4000, f1: 80, vol: 0.4 });
        this.tone(110, 0.7, { type: 'sine', slide: 28, vol: 0.36 });
        break;
      case 'detonate': {
        // Weight: a sub drop, a crack, a long body, grit, then debris ticking down.
        this.tone(95, 1.0, { type: 'sine', slide: 26, vol: 0.5, attack: 0.002, ...P });
        this.noise(0.1, { ftype: 'highpass', f0: 1800, vol: 0.32, ...P });
        this.noise(1.3, { f0: 3500, f1: 70, vol: 0.4, ...P });
        this.tone(150, 0.55, { type: 'sawtooth', slide: 38, vol: 0.11, dist: true, lp: 1000, ...P });
        for (let i = 0; i < 4; i++) this.noise(0.04, { ftype: 'bandpass', f0: rand(1500, 4000), q: 3, vol: 0.05, delay: 0.12 + i * 0.11 + rand(0, 0.05) });
        this.duck(0.3, 0.15, 0.7);
        break;
      }
      case 'split': this.tone(500, 0.15, { type: 'sine', slide: 1200, vol: 0.12 }); this.tone(500, 0.15, { type: 'sine', slide: 250, vol: 0.12 }); break;
      case 'skitter': this.tone(1800, 0.05, { type: 'triangle', slide: 2600, vol: 0.05 }); break;
      case 'lockdown': [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.18, { type: 'square', vol: 0.06, delay: i * 0.06, lp: 2500 })); break;
      case 'hatch': this.tone(200, 0.2, { type: 'square', slide: 600, vol: 0.07, lp: 1500 }); break;

      // ── the Warden ──
      case 'bossCharge': { const o = arg || {}; this.charge(o.dur || 0.9, o.phase || 1); break; }
      case 'volley': {
        const { ring = 0, phase = 1 } = arg || {}, up = 1 + ring * 0.13;
        this.tone(200 * up, 0.16, { type: 'sine', slide: 50, vol: 0.28, ...P });
        this.tone(1500 * up, 0.16, { type: 'sawtooth', slide: 260, vol: 0.06, lp: 3500, ...P });
        this.noise(0.14, { ftype: 'bandpass', f0: 2400 * up, f1: 500, q: 1.5, vol: 0.2, ...P });
        if (phase >= 3) this.noise(0.05, { ftype: 'highpass', f0: 5000, vol: 0.09, ...P });
        break;
      }
      case 'bossHurt': {
        const f = 80 + 15 * (arg || 1);
        this.tone(f, 0.28, { type: 'sawtooth', slide: 50, vol: 0.11, lp: 600 });
        this.noise(0.2, { f0: 900, f1: 200, vol: 0.07 });
        break;
      }
      case 'phase2':
        // "It stirs": a sub drop under a swelling D-minor brass stab.
        this.tone(130, 0.8, { type: 'sine', slide: 40, vol: 0.38, ...P });
        [73.4, 110, 146.8, 174.6].forEach((f, i) => this.tone(f, 0.9, { type: 'sawtooth', vol: 0.055, attack: 0.02, lp: 300, lpTo: 2200, detune: i * 4 - 6, ...P }));
        this.noise(0.5, { ftype: 'bandpass', f0: 400, f1: 2400, q: 1.2, vol: 0.12, attack: 0.25, ...P });
        this.noise(0.4, { f0: 3000, f1: 200, vol: 0.22, ...P });
        break;
      case 'phase3':
        // "It rages": a deeper drop, a gritty tritone cluster and a klaxon.
        this.tone(160, 1.2, { type: 'sine', slide: 30, vol: 0.46, ...P });
        [73.4, 103.8, 146.8, 155.6].forEach((f, i) => this.tone(f, 1.3, { type: 'sawtooth', vol: 0.045, attack: 0.02, lp: 400, lpTo: 3000, dist: true, detune: i * 6 - 9, ...P }));
        for (let i = 0; i < 4; i++) this.tone(i % 2 ? 622 : 880, 0.08, { type: 'square', vol: 0.045, lp: 3000, delay: 0.05 + i * 0.1, ...P });
        this.noise(0.7, { f0: 5000, f1: 100, vol: 0.32, ...P });
        this.noise(0.1, { ftype: 'highpass', f0: 2500, vol: 0.22, ...P });
        break;
      case 'crush':
        // Its territory closes: a grinding descent, a metallic clang and a sub thump.
        this.tone(60, 1.4, { type: 'sawtooth', slide: 38, vol: 0.13, dist: true, lp: 900, ...P });
        this.noise(1.3, { ftype: 'bandpass', f0: 2500, f1: 180, q: 4, vol: 0.22, ...P });
        [311, 467, 701, 1103].forEach((f, i) => this.tone(f, 1.2 - i * 0.2, { type: 'sine', vol: 0.055, ...P }));
        this.tone(120, 0.5, { type: 'sine', slide: 35, vol: 0.42, ...P });
        break;
      case 'throe': {
        const p = clamp(arg || 0, 0, 1);
        this.noise(0.3, { ftype: 'bandpass', f0: rand(300, 1200), f1: 100, q: 1, vol: 0.11 + 0.12 * p });
        this.tone(110, 0.25, { type: 'sine', slide: 40, vol: 0.14 + 0.14 * p });
        break;
      }
      case 'bossDown':
        this.tone(80, 1.6, { type: 'sine', slide: 22, vol: 0.52, attack: 0.003, ...P });
        this.noise(2.2, { f0: 5000, f1: 50, vol: 0.46, ...P });
        this.noise(0.15, { ftype: 'highpass', f0: 2000, vol: 0.32, ...P });
        this.tone(110, 0.9, { type: 'sawtooth', slide: 30, vol: 0.13, dist: true, lp: 1200, ...P });
        this.noise(1.5, { ftype: 'bandpass', f0: 7000, q: 2, vol: 0.05, attack: 0.2, ...P });
        break;
      case 'fanfare': {
        // Victory in the boss's own key, resolved to major: D – B♭ – C – D.
        const brass = (fs, at, dur) => fs.forEach((f, i) => this.tone(f, dur, { type: 'sawtooth', vol: 0.045, attack: 0.02, lp: 2400, detune: i * 3 - 4, delay: at, ...P }));
        const timp = (f, at) => this.tone(f, 0.5, { type: 'sine', slide: f * 0.92, vol: 0.26, delay: at, ...P });
        const D = [293.7, 370, 440], Bb = [233.1, 293.7, 349.2], C = [261.6, 329.6, 392];
        brass(D, 0.35, 0.3); timp(73.4, 0.35);
        brass(D, 0.6, 0.2);
        brass(Bb, 0.85, 0.3); timp(58.3, 0.85);
        brass(C, 1.15, 0.3); timp(65.4, 1.15);
        brass([...D, 587.3], 1.45, 2.0); timp(73.4, 1.45);
        [440, 587.3, 740, 880].forEach((f, i) => this.tone(f * 2, 0.7, { type: 'sine', vol: 0.035, delay: 1.5 + i * 0.1, ...P }));
        this.tone(1174.7, 1.8, { type: 'triangle', vol: 0.035, attack: 0.3, delay: 1.5, ...P });
        break;
      }

      case 'clear': [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.25, { type: 'triangle', vol: 0.13, delay: i * 0.08, ...P })); break;
      case 'gameover': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.45, { type: 'sawtooth', vol: 0.12, delay: i * 0.22, lp: 1200, ...P })); break;
      case 'menu': this.tone(660, 0.05, { vol: 0.06 }); break;
      case 'select': this.tone(660, 0.06, { vol: 0.08 }); this.tone(990, 0.1, { vol: 0.08, delay: 0.05 }); break;
      case 'deny': this.tone(140, 0.12, { type: 'square', vol: 0.08, lp: 800 }); break;
      case 'rotate': this.tone(1200, 0.025, { type: 'sine', vol: 0.05 }); break;
    }
  },
};

// Small step sequencer. Moods: 'title', 'calm' (stages), 'boss', 'victory'.
// The boss mood escalates with the Warden's phase (heat 1–3): tempo,
// a driving bass, busier hats, a counter-line, kick fills and snare rolls.
const Music = {
  step: 0, nextTime: 0, timer: null, mood: 'calm', bpm: 112, heat: 1,
  PROG: {
    calm:    [[110, 130.8, 164.8], [87.3, 110, 130.8], [130.8, 164.8, 196], [98, 123.5, 146.8]],    // Am F C G
    boss:    [[146.8, 174.6, 220], [116.5, 146.8, 174.6], [98, 116.5, 146.8], [110, 138.6, 164.8]], // Dm B♭ Gm A
    victory: [[146.8, 185, 220], [116.5, 146.8, 174.6], [130.8, 164.8, 196], [146.8, 185, 220]],    // D B♭ C D
  },
  start() {
    if (this.timer) return;
    this.nextTime = Sound.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 25);
  },
  setMood(m) {
    this.mood = m; this.heat = 1;
    this.bpm = m === 'boss' ? 132 : m === 'title' ? 96 : m === 'victory' ? 104 : 112;
    this.hush(false);
  },
  setIntensity(n) {
    this.heat = clamp(n, 1, 3);
    if (this.mood === 'boss') { this.bpm = [132, 132, 142, 152][this.heat]; Sound.duck(0.12, 0.3, 0.9); }
  },
  // Muffle the music (filter sweep down) or open it back up; a muffle can
  // schedule its own reopening `reopenAfter` seconds later.
  hush(on, rel = 0.4, reopenAfter = 0) {
    const ctx = Sound.ctx; if (!ctx || !Sound.musicLP) return;
    const f = Sound.musicLP.frequency, now = ctx.currentTime;
    f.cancelScheduledValues(now); f.setValueAtTime(f.value, now);
    f.setTargetAtTime(on ? 320 : 18000, now, on ? 0.08 : rel / 3);
    if (on && reopenAfter) f.setTargetAtTime(18000, now + reopenAfter, rel / 3);
  },
  chord() { return (this.PROG[this.mood] || this.PROG.calm)[Math.floor(this.step / 16) % 4]; },
  schedule() {
    const ctx = Sound.ctx; if (!ctx) return;
    while (this.nextTime < ctx.currentTime + 0.12) {
      this.playStep(this.step, this.nextTime);
      this.nextTime += 60 / this.bpm / 4;
      this.step = (this.step + 1) % 64;
    }
  },
  playStep(s, t) {
    if (!Sound.musicOn) return;
    const ctx = Sound.ctx, dest = Sound.music;
    const bar = Math.floor(s / 16), i = s % 16;
    const boss = this.mood === 'boss', title = this.mood === 'title';
    const heat = boss ? this.heat : 0;
    const ch = this.chord();
    const tone = (f, d, type, v, lp) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      let n = o;
      if (lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); n = fl; }
      n.connect(g); g.connect(dest); o.start(t); o.stop(t + d + 0.02);
    };
    const hit = (dur, vol, ftype, f0) => Sound.noise(dur, { ftype, f0, vol, dest, delay: t - ctx.currentTime, pri: true });
    // bass (heat 2+: driving off-step 16ths under it)
    if (i % 4 === 0 || (boss && i % 2 === 0)) tone(ch[0] / 2, 0.22, 'sawtooth', 0.22, heat >= 3 ? 700 : 420);
    if (heat >= 2 && i % 2 === 1) tone(ch[0] / 2, 0.1, 'sawtooth', 0.11, 520);
    // arpeggio
    const arp = [0, 1, 2, 1, 2, 0, 1, 2];
    if (!title || i % 2 === 0) {
      const f = ch[arp[i % 8]] * (i >= 8 ? 4 : 2);
      tone(f, 0.12, boss ? 'square' : 'triangle', boss ? 0.05 : 0.07, boss ? 1800 + heat * 400 : 3000);
    }
    // heat 3: an urgent counter-line two octaves up
    if (heat >= 3 && i % 2 === 1) tone(ch[arp[(i + 3) % 8]] * 8, 0.08, 'sawtooth', 0.022, 3200);
    // pad on bar start
    if (i === 0) ch.forEach(f => tone(f * 2, 1.9, 'sine', 0.05));
    // drums
    if (!title) {
      if (i % 4 === 0 || (heat >= 3 && i === 14)) { // kick
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.setValueAtTime(heat >= 3 ? 160 : 140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
        g.gain.setValueAtTime(heat >= 3 ? 0.55 : 0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
        o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.2);
      }
      if (i % 4 === 2) hit(0.04, 0.12, 'highpass', 7000);
      else if (heat >= 2 && i % 2 === 1) hit(0.025, 0.05, 'highpass', 9000);
      if (i === 4 || i === 12) hit(0.12, 0.18, 'bandpass', 1800);
      else if (heat >= 3 && bar === 3 && i >= 8 && i % 2 === 0) hit(0.07, 0.06 + (i - 8) * 0.012, 'bandpass', 2000);   // snare roll into the loop
      if (heat >= 2 && s === 0) hit(0.9, 0.09, 'highpass', 5000);   // crash at the top of the loop
    }
  },
};

// Music follows the fight.
Bus.on('bossPhase', ({ phase }) => Music.setIntensity(phase));
Bus.on('bossCrushed', () => { Music.hush(true); Sound.duck(0.6, 1.8, 0.5); });
Bus.on('bossDefeated', () => { Music.setMood('victory'); Music.hush(true, 2.4, 2.6); Sound.duck(0.03, 2.6, 2.4); });
Bus.on('gameOver', () => Music.hush(true));
