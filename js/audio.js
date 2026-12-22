'use strict';
// ─────────────────────────────────────────────────────────────
//  Sound: everything is synthesized, from one small family of
//  voices (pluck, pad, sub, breath) through one shared room, so
//  effects sit inside the music. The score starts almost bare and
//  gains a layer at a time as the land fills with light.
// ─────────────────────────────────────────────────────────────

const hz = midi => 440 * 2 ** ((midi - 69) / 12);
const GAPS = { bounce: 0.09, fuse: 0.06, seal: 0.05, skitter: 0.08, deny: 0.1, hover: 0.04, split: 0.05 };   // least seconds between repeats

const Sound = {
  ctx: null, musicOn: true, sfxOn: true, last: {},

  wake() {                                      // browsers want a gesture first
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.build(new AC());
    Music.next = this.ctx.currentTime + 0.15;
    setInterval(() => Music.schedule(), 30);
  },
  build(ctx) {                                  // also takes an OfflineAudioContext, for level checks
    this.ctx = ctx; this.last = {};
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -8; limit.knee.value = 6; limit.ratio.value = 12; limit.attack.value = 0.003; limit.release.value = 0.2;
    limit.connect(ctx.destination);
    this.master = gain(0.8, limit);
    this.sfx = gain(this.sfxOn ? 1 : 0, this.master);
    this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 16000; this.tone.connect(this.master);
    this.music = gain(this.musicOn ? 0.7 : 0, this.tone);
    // the room: two seconds of softened, decaying noise
    const n = Math.floor(ctx.sampleRate * 2.2), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let y = 0; for (let i = 0; i < n; i++) { y += ((Math.random() * 2 - 1) - y) * 0.35; d[i] = y * (1 - i / n) ** 3.2; } }
    const room = ctx.createConvolver(); room.buffer = ir;
    const wet = gain(0.55, this.master); room.connect(wet);
    this.sfxRoom = gain(this.sfxOn ? 0.5 : 0, room); this.musicRoom = gain(this.musicOn ? 0.4 : 0, room);
    const m = Math.floor(ctx.sampleRate * 1.5); this.hiss = ctx.createBuffer(1, m, ctx.sampleRate);
    const h = this.hiss.getChannelData(0); for (let i = 0; i < m; i++) h[i] = Math.random() * 2 - 1;
    Music.layers = {}; for (const k of ['pad', 'bass', 'pluck', 'beat', 'lead']) Music.layers[k] = gain(0, this.music);
    Music.mix(0.01);
  },
  setSfx(on) { this.sfxOn = on; if (this.ctx) { this.sfx.gain.value = on ? 1 : 0; this.sfxRoom.gain.value = on ? 0.5 : 0; } },
  setMusic(on) { this.musicOn = on; if (this.ctx) { this.music.gain.setTargetAtTime(on ? 0.7 : 0, this.ctx.currentTime, 0.1); this.musicRoom.gain.setTargetAtTime(on ? 0.4 : 0, this.ctx.currentTime, 0.1); } },
  hidden(h) { if (this.ctx) h ? this.ctx.suspend() : this.ctx.resume(); },

  // ── voices ──────────────────────────────────────────────
  env(vol, t, attack, dur, to, room) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(to); if (room) g.connect(room);
    return g;
  },
  osc(type, f, t, dur, to, f2) {
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    o.connect(to); o.start(t); o.stop(t + dur + 0.02); return o;
  },
  // Kalimba-ish: a sine body with a short bright knock on top.
  pluck(f, vol = 0.1, dur = 0.9, delay = 0, to = this.sfx, room = this.sfxRoom) {
    const t = this.ctx.currentTime + delay, body = this.env(vol, t, 0.004, dur, to, room), knock = this.env(vol * 0.35, t, 0.002, dur * 0.22, to, room);
    this.osc('sine', f, t, dur, body); this.osc('sine', f * 3.01, t, dur * 0.22, knock);
    this.osc('triangle', f, t, dur * 0.5, this.env(vol * 0.25, t, 0.003, dur * 0.5, to));
  },
  sub(f, f2, vol, dur, delay = 0, to = this.sfx) { const t = this.ctx.currentTime + delay; this.osc('sine', f, t, dur, this.env(vol, t, 0.004, dur, to), f2); },
  breath(f, f2, vol, dur, { q = 1, delay = 0, attack = 0.005, type = 'bandpass', to = this.sfx, room = this.sfxRoom } = {}) {
    const t = this.ctx.currentTime + delay, s = this.ctx.createBufferSource(), b = this.ctx.createBiquadFilter();
    s.buffer = this.hiss; s.loop = true; b.type = type; b.Q.value = q;
    b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + dur);
    s.connect(b); b.connect(this.env(vol, t, attack, dur, to, room)); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  },
  // A slow reed: two detuned saws behind a closed filter.
  swell(midis, vol, attack, dur, { lp = 700, lp2 = lp, delay = 0, to = this.sfx, room = this.sfxRoom } = {}) {
    const t = this.ctx.currentTime + delay, f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.4;
    f.frequency.setValueAtTime(lp, t); f.frequency.linearRampToValueAtTime(lp2, t + dur * 0.6);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.setValueAtTime(vol, t + Math.max(attack, dur * 0.6)); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    f.connect(g); g.connect(to); g.connect(room);
    for (const m of midis) for (const d of [-5, 5]) this.osc('sawtooth', hz(m), t, dur, f).detune.value = d;
  },

  play(name, arg) {
    if (!this.ctx || !this.sfxOn) return;
    const now = this.ctx.currentTime;
    if (GAPS[name]) { if (now - (this.last[name] ?? -9) < GAPS[name]) return; this.last[name] = now; }
    // everything pitched is drawn from the chord that is sounding
    const ch = Music.chord().notes, note = i => hz(ch[((i % 4) + 4) % 4] + 12 * Math.floor(i / 4));
    switch (name) {
      case 'launch': this.breath(500, arg ? 5200 : 2600, 0.5, 0.3); this.pluck(note(0), 0.13, 0.5); break;
      case 'seal': this.sub(170, 58, 0.75, 0.26); this.breath(1100, 260, 0.5, 0.09, { q: 0.7 }); this.pluck(note(1), 0.05, 0.5); break;
      case 'capture': {                         // an upward strum: longer for more ground, higher for longer chains
        const n = 3 + Math.min(6, Math.floor(arg.cells / 45)), from = 3 + arg.chain;
        for (let i = 0; i < n; i++) this.pluck(note(from + i), 0.085, 1.3, i * 0.055);
        if (arg.cells > 200) { this.swell(ch.map(m => m + 12), 0.03, 0.35, 2.2, { lp: 500, lp2: 2600 }); this.sub(hz(ch[0] - 12), 0, 0.2, 1.2); }
        break;
      }
      case 'break':
        this.sub(170, 42, 0.7, 0.45); this.breath(5200, 700, 0.5, 0.35, { q: 0.6 });
        [6, 5, 3, 1].forEach((d, i) => this.pluck(note(d) * 0.985, 0.06, 0.35, 0.02 + i * 0.04));
        Music.duck(0.35, 0.5); break;
      case 'ward': this.pluck(note(6), 0.09, 1); this.pluck(note(4), 0.07, 1, 0.08); this.breath(3000, 1200, 0.06, 0.4); break;
      // each bounce is a barely-there note, so the swarm plays along
      case 'bounce': this.pluck(note({ drifter: 8, skitter: 11, splitter: 5, volatile: 10, seeker: 7 }[arg] + (Math.random() * 3 | 0)), 0.028, 0.3); break;
      case 'skitter': this.breath(1800, 4200, 0.35, 0.14, { q: 3 }); break;
      case 'split': this.pluck(note(5), 0.08, 0.5); this.pluck(note(7), 0.08, 0.5, 0.05); this.breath(1200, 400, 0.08, 0.12); break;
      case 'lit': this.pluck(note(4), 0.08, 0.3); this.pluck(note(7), 0.08, 0.4, 0.09); break;
      case 'fuse': this.pluck(note(6 + Math.round(arg * 4)), 0.12 + arg * 0.1, 0.18); break;
      case 'blast':
        this.sub(110, 26, 0.7, 1.1); this.breath(2600, 90, 0.5, 1.2, { q: 0.3, type: 'lowpass' }); this.breath(6000, 1800, 0.12, 0.25);
        Music.duck(0.25, 0.8); break;
      case 'corner': this.pluck(note(4), 0.08, 1); this.pluck(note(8), 0.07, 1.2, 0.1); break;
      case 'offer': this.pluck(note(9), 0.03, 1.2); this.pluck(note(11), 0.025, 1.2, 0.12); break;
      case 'gift': [4, 6, 8, 9].forEach((d, i) => this.pluck(note(d), 0.08, 1.1, i * 0.06)); break;
      case 'deny': this.sub(120, 90, 0.4, 0.12); break;
      case 'rotate': this.pluck(note(8), 0.06, 0.16); break;
      case 'hover': this.pluck(note(8), 0.045, 0.25); break;
      case 'select': this.pluck(note(4), 0.07, 0.6); this.pluck(note(6), 0.06, 0.8, 0.06); break;
      case 'clear': [0, 2, 4, 6, 8, 10, 12].forEach((d, i) => this.pluck(note(d), 0.085, 2, i * 0.085)); this.swell(ch.map(m => m + 12), 0.035, 0.8, 4, { lp: 400, lp2: 3000 }); break;
      case 'over': [6, 4, 2, 0].forEach((d, i) => this.pluck(note(d), 0.1, 1.6, 0.15 + i * 0.26)); this.sub(90, 34, 0.4, 1.4); break;

      // the Warden
      case 'hatch': this.sub(90, 190, 0.16, 0.2); break;
      case 'charge': this.breath(200, 3400, 0.45, arg, { q: 4, attack: arg * 0.9 }); this.swell([36, 43], 0.05, arg * 0.8, arg * 1.05, { lp: 180, lp2: 1400 }); break;
      case 'volley': this.sub(210, 48, 0.75, 0.26); this.breath(3200, 600, 0.5, 0.22, { q: 0.8 }); break;
      case 'phase': this.sub(100, 30, 0.6, 1.3); this.swell(arg > 2 ? [36, 42, 48, 51] : [36, 43, 48, 51], 0.07, 0.06, 1.8, { lp: 1800, lp2: 250 }); this.breath(3000, 200, 0.2, 0.8, { q: 0.5 }); Music.duck(0.3, 0.8); break;
      case 'crush': this.sub(70, 32, 0.6, 1.9); this.breath(400, 5000, 0.16, 1.9, { q: 2, attack: 1.7 }); this.swell([36, 37, 43], 0.06, 0.3, 2, { lp: 200, lp2: 2200 }); Music.duck(0.05, 2); break;
      case 'fall':
        this.sub(82, 22, 0.8, 2.2); this.breath(4200, 60, 0.6, 2.4, { q: 0.2, type: 'lowpass' });
        [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => this.pluck(hz(m), 0.09, 2.6, 0.5 + i * 0.11)); this.swell([48, 55, 60, 64], 0.06, 1, 5, { lp: 300, lp2: 3200, delay: 0.4 }); break;
    }
  },
};

// ── The score ─────────────────────────────────────────────────
// Four chords a mood: a bass note and four tones, low to high. `light`
// (0–1) opens the layers in order: pad, bass, pluck, beat, lead.
const MOODS = {
  title:   { bpm: 76, floor: 0.35, chords: [[41, 57, 60, 64, 67], [43, 55, 59, 62, 69], [45, 57, 60, 64, 71], [48, 55, 60, 64, 67]] },
  dawn:    { bpm: 84, floor: 0.1,  chords: [[45, 57, 60, 64, 71], [41, 57, 60, 65, 67], [48, 55, 60, 64, 67], [43, 55, 59, 62, 69]] },
  dusk:    { bpm: 88, floor: 0.1,  chords: [[50, 57, 62, 65, 69], [46, 58, 62, 65, 69], [41, 57, 60, 65, 69], [48, 55, 60, 64, 70]] },
  storm:   { bpm: 94, floor: 0.2,  chords: [[40, 55, 59, 64, 66], [36, 55, 60, 64, 71], [45, 57, 60, 64, 67], [47, 54, 59, 62, 66]] },
  eclipse: { bpm: 104, floor: 0.55, chords: [[36, 55, 60, 63, 67], [44, 56, 60, 63, 67], [41, 56, 60, 65, 68], [43, 55, 59, 62, 65]] },
  home:    { bpm: 80, floor: 0.75, chords: [[41, 57, 60, 65, 69], [43, 55, 59, 62, 67], [48, 55, 60, 64, 67], [45, 57, 60, 64, 69]] },
};
const FIGURE = [0, 2, 1, 3, 2, 4, 3, 1, 0, 2, 3, 5, 4, 2, 3, 1];               // the plucked figure, in chord steps
const LEAD = [[7, 0, 0, 6, 0, 5, 0, 0], [6, 0, 0, 0, 4, 0, 5, 0], [7, 0, 0, 8, 0, 7, 0, 0], [6, 0, 5, 0, 0, 0, 0, 0]];   // eighths; 0 rests

const Music = {
  mood: 'title', step: 0, next: 0, level: 0, layers: null,
  chord() { const [bass, ...notes] = MOODS[this.mood].chords[Math.floor(this.step / 16) % 4]; return { bass, notes }; },
  set(mood) { if (this.mood !== mood) { this.mood = mood; this.step = 0; } this.level = 0; this.dim(false); this.mix(1.2); },
  light(k) { k = clamp(k, 0, 1); if (Math.abs(k - this.level) > 0.02) { this.level = k; this.mix(1.5); } },
  mix(time) {
    if (!this.layers) return;
    const k = lerp(MOODS[this.mood].floor, 1, this.level), t = Sound.ctx.currentTime, at = (a, b) => smooth((k - a) / (b - a));
    const to = { pad: 0.9, bass: at(0.08, 0.3), pluck: 0.25 + 0.75 * at(0.15, 0.5), beat: at(0.4, 0.75), lead: at(0.65, 0.95) };
    for (const l in to) this.layers[l].gain.setTargetAtTime(to[l], t, time / 3);
  },
  duck(to, back) { if (!Sound.ctx || !Sound.musicOn) return; const g = Sound.music.gain, t = Sound.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(0.7 * to, t, 0.02); g.setTargetAtTime(0.7, t + 0.15, back / 2); },
  dim(on) { if (Sound.ctx) Sound.tone.frequency.setTargetAtTime(on ? 380 : 16000, Sound.ctx.currentTime, 0.3); },
  schedule() {
    const t = Sound.ctx.currentTime;
    if (this.next < t - 0.5) this.next = t + 0.05;                               // came back from the background
    for (; this.next < t + 0.14; this.next += 15 / MOODS[this.mood].bpm) { if (Sound.musicOn) this.tick(this.step, this.next - t); this.step = (this.step + 1) % 128; }
  },
  tick(s, d) {
    const { bass, notes } = this.chord(), i = s % 16, bar = (s >> 4) % 4, L = this.layers, R = Sound.musicRoom, S = Sound, boss = this.mood === 'eclipse', beat = 60 / MOODS[this.mood].bpm;
    const tone = n => hz(notes[n % 4] + 12 * Math.floor(n / 4));
    if (i === 0) S.swell(notes.slice(0, 3), 0.05, beat * 1.1, beat * 4.6, { lp: 420, lp2: 760, delay: d, to: L.pad, room: R });
    if (boss ? i % 4 !== 3 && i % 2 === 0 : i === 0 || i === 6 || i === 10) S.sub(hz(bass), 0, i ? 0.2 : 0.28, beat * (boss ? 0.45 : 1.3), d, L.bass);
    if (i % 2 === 0) S.pluck(tone(FIGURE[(s >> 1) % 16]), i % 8 ? 0.055 : 0.08, 1, d, L.pluck, R);
    if (boss ? i % 4 === 0 : i === 0 || i === 10) S.sub(105, 42, 0.32, 0.2, d, L.beat);
    if (i === 4 || i === 12) S.breath(1500, 900, 0.16, 0.14, { q: 0.8, delay: d, to: L.beat, room: R });
    if (i % 4 === 2) S.breath(7500, 6500, 0.045, 0.05, { q: 0.7, type: 'highpass', delay: d, to: L.beat, room: R });
    const l = i % 2 === 0 && LEAD[bar][i >> 1]; if (l) S.pluck(tone(l), 0.085, 1.8, d, L.lead, R);
  },
};
