// Fully procedural audio (Web Audio API): SFX, ambience and generative music. No audio files needed.
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const MIN_GAP = { shoot: 35, melee: 60, hit: 40, step: 120, zap: 150, turret: 70, pickup: 50, explode: 60, hurt: 120 };

export class SoundManager {
  constructor() {
    this.ctx = null;
    this.vol = { master: 0.8, music: 0.5, sfx: 0.85 };
    this.last = {};
    this.mood = 'menu';
    this.musicTimer = null;
    this.bar = 0;
    this.nextBar = 0;
    this.suspended = false;
    this.platformMute = false;
  }
  setPlatformMute(flag) {
    this.platformMute = !!flag;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.platformMute ? 0 : this.vol.master, t, 0.02);
  }
  setVolumes(v) {
    Object.assign(this.vol, v);
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.platformMute ? 0 : this.vol.master, t, 0.03);
    this.musicG.gain.setTargetAtTime(this.vol.music * 0.55, t, 0.03);
    this.sfxG.gain.setTargetAtTime(this.vol.sfx, t, 0.03);
    this.ambG.gain.setTargetAtTime(this.vol.sfx * 0.5, t, 0.03);
  }
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const c = (this.ctx = new AC());
        this.master = c.createGain(); this.master.connect(c.destination);
        this.musicG = c.createGain(); this.musicG.connect(this.master);
        this.sfxG = c.createGain(); this.sfxG.connect(this.master);
        this.ambG = c.createGain(); this.ambG.connect(this.master);
        const len = c.sampleRate * 2;
        this.nbuf = c.createBuffer(1, len, c.sampleRate);
        const d = this.nbuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.setVolumes(this.vol);
        this.startAmbience();
        this.startMusic();
      }
      if (this.ctx.state === 'suspended' && !this.suspended) this.ctx.resume();
    } catch (e) { console.warn('[audio] unavailable', e); }
  }
  suspend() { this.suspended = true; if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() {
    this.suspended = false;
    if (this.platformMute) return;
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  // ---------- primitives ----------
  tone(f, d, type = 'sine', v = 0.2, o = {}) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + (o.delay || 0);
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = type; osc.frequency.setValueAtTime(f, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(18, f * o.slide), t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + (o.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(g); g.connect(o.dest || this.sfxG);
    osc.start(t); osc.stop(t + d + 0.03);
  }
  noise(d, v = 0.2, o = {}) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + (o.delay || 0);
    const src = c.createBufferSource(); src.buffer = this.nbuf;
    const f = c.createBiquadFilter(); f.type = o.type || 'lowpass'; f.Q.value = o.q || 0.8;
    f.frequency.setValueAtTime(o.freq || 2000, t);
    if (o.slide) f.frequency.exponentialRampToValueAtTime(Math.max(40, (o.freq || 2000) * o.slide), t + d);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + (o.attack || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(f); f.connect(g); g.connect(o.dest || this.sfxG);
    src.start(t, Math.random() * 1.5); src.stop(t + d + 0.03);
  }

  // ---------- sound effects ----------
  play(name, vol = 1) {
    if (!this.ctx || this.suspended || this.ctx.state !== 'running') return;
    const now = performance.now();
    const grp = name.split('_')[0];
    const gap = MIN_GAP[grp] || 0;
    if (gap && now - (this.last[grp] || 0) < gap) return;
    this.last[grp] = now;
    const v = vol;
    switch (name) {
      case 'shoot_pistol': this.noise(0.12, 0.35 * v, { freq: 3500, slide: 0.2 }); this.tone(520, 0.12, 'square', 0.12 * v, { slide: 0.3 }); break;
      case 'shoot_shotgun': this.noise(0.35, 0.6 * v, { freq: 1800, slide: 0.12 }); this.tone(110, 0.25, 'sawtooth', 0.25 * v, { slide: 0.4 }); break;
      case 'shoot_rifle': this.noise(0.09, 0.3 * v, { freq: 4200, slide: 0.25 }); this.tone(300, 0.08, 'square', 0.1 * v, { slide: 0.4 }); break;
      case 'shoot_energy': this.tone(900, 0.3, 'sawtooth', 0.18 * v, { slide: 0.2 }); this.tone(1800, 0.2, 'sine', 0.1 * v, { slide: 0.3 }); break;
      case 'melee_swing': this.noise(0.14, 0.18 * v, { freq: 1400, type: 'bandpass', slide: 3 }); break;
      case 'hit_metal': this.tone(780, 0.09, 'square', 0.1 * v, { slide: 0.6 }); this.noise(0.07, 0.2 * v, { freq: 5000, type: 'highpass' }); break;
      case 'hit_flesh': this.tone(140, 0.12, 'sine', 0.3 * v, { slide: 0.5 }); this.noise(0.1, 0.2 * v, { freq: 700 }); break;
      case 'hurt': this.tone(200, 0.25, 'sawtooth', 0.25 * v, { slide: 0.5 }); this.noise(0.15, 0.25 * v, { freq: 900 }); break;
      case 'explode': this.noise(0.9, 0.85 * v, { freq: 900, slide: 0.06 }); this.tone(70, 0.7, 'sine', 0.5 * v, { slide: 0.35 }); break;
      case 'robot_die': this.noise(0.4, 0.4 * v, { freq: 2500, slide: 0.1 }); this.tone(240, 0.35, 'sawtooth', 0.15 * v, { slide: 0.25 }); break;
      case 'pickup': this.tone(660, 0.09, 'triangle', 0.16 * v); this.tone(990, 0.12, 'triangle', 0.14 * v, { delay: 0.06 }); break;
      case 'loot': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.16 * v, { delay: i * 0.07 })); break;
      case 'build': this.noise(0.08, 0.35 * v, { freq: 1800, type: 'bandpass' }); this.tone(220, 0.14, 'square', 0.14 * v, { slide: 0.5 }); this.noise(0.07, 0.3 * v, { freq: 2600, type: 'bandpass', delay: 0.11 }); break;
      case 'upgrade': [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.22, 'sawtooth', 0.09 * v, { delay: i * 0.06 })); break;
      case 'craft': this.tone(330, 0.1, 'square', 0.12 * v); this.tone(495, 0.18, 'square', 0.12 * v, { delay: 0.1 }); this.noise(0.05, 0.25 * v, { freq: 4000, type: 'highpass', delay: 0.1 }); break;
      case 'reload': this.noise(0.05, 0.3 * v, { freq: 3000, type: 'bandpass' }); this.noise(0.05, 0.3 * v, { freq: 2200, type: 'bandpass', delay: 0.18 }); break;
      case 'empty': this.tone(1200, 0.04, 'square', 0.08 * v); break;
      case 'ui': this.tone(740, 0.05, 'square', 0.06 * v); break;
      case 'deny': this.tone(160, 0.14, 'square', 0.12 * v); break;
      case 'eat': this.noise(0.12, 0.25 * v, { freq: 900 }); this.noise(0.1, 0.25 * v, { freq: 700, delay: 0.14 }); break;
      case 'heal': [440, 554, 659].forEach((f, i) => this.tone(f, 0.25, 'sine', 0.15 * v, { delay: i * 0.08 })); break;
      case 'step': this.tone(95 + Math.random() * 25, 0.07, 'square', 0.07 * v); this.noise(0.04, 0.1 * v, { freq: 2500, type: 'bandpass' }); break;
      case 'zap': this.noise(0.12, 0.2 * v, { freq: 3500, type: 'bandpass', slide: 0.4 }); this.tone(1400, 0.08, 'sawtooth', 0.07 * v, { slide: 0.3 }); break;
      case 'turret': this.tone(420, 0.07, 'square', 0.07 * v, { slide: 0.5 }); this.noise(0.05, 0.15 * v, { freq: 3500 }); break;
      case 'emp': this.tone(60, 0.9, 'sawtooth', 0.3 * v, { slide: 3 }); this.noise(0.6, 0.3 * v, { freq: 6000, type: 'highpass', slide: 0.2 }); break;
      case 'warning':
        for (let i = 0; i < 4; i++) { this.tone(520, 0.5, 'sawtooth', 0.18 * v, { delay: i * 0.6, slide: 1.6 }); this.tone(780, 0.5, 'square', 0.06 * v, { delay: i * 0.6, slide: 1.6 }); }
        break;
      case 'boss':
        this.tone(55, 2.2, 'sawtooth', 0.4 * v, { slide: 0.6 }); this.tone(58, 2.2, 'square', 0.25 * v, { slide: 0.55 });
        this.noise(1.6, 0.5 * v, { freq: 400, slide: 3, attack: 0.5 }); this.tone(220, 1.2, 'sawtooth', 0.12 * v, { delay: 0.4, slide: 0.3 });
        break;
      case 'boss_charge': this.noise(0.7, 0.4 * v, { freq: 300, slide: 6 }); this.tone(90, 0.7, 'sawtooth', 0.25 * v, { slide: 2.5 }); break;
      case 'sunrise': [392, 494, 587, 784].forEach((f, i) => this.tone(f, 1.2, 'sine', 0.14 * v, { delay: i * 0.25, attack: 0.1 })); break;
      case 'death': this.tone(300, 1.4, 'sawtooth', 0.3 * v, { slide: 0.1 }); this.noise(1.2, 0.4 * v, { freq: 1200, slide: 0.05 }); break;
      case 'stealth': this.tone(1500, 0.3, 'sine', 0.05 * v, { slide: 0.4 }); break;
      default: break;
    }
  }

  // ---------- ambience: wind + distant machine hum ----------
  startAmbience() {
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.nbuf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = 0.5;
    const g = c.createGain(); g.gain.value = 0.16;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.12; lg.gain.value = 0.09;
    lfo.connect(lg); lg.connect(g.gain);
    const lfo2 = c.createOscillator(), lg2 = c.createGain(); lfo2.frequency.value = 0.07; lg2.gain.value = 160;
    lfo2.connect(lg2); lg2.connect(f.frequency);
    src.connect(f); f.connect(g); g.connect(this.ambG);
    src.start(); lfo.start(); lfo2.start();
    // robot hum (louder at night)
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 48;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140;
    this.humG = c.createGain(); this.humG.gain.value = 0;
    o.connect(lp); lp.connect(this.humG); this.humG.connect(this.ambG); o.start();
  }

  // ---------- generative music ----------
  setMood(m) {
    if (this.mood === m) return;
    this.mood = m;
    if (this.humG) this.humG.gain.setTargetAtTime(m === 'night' || m === 'boss' ? 0.12 : m === 'day' ? 0.02 : 0, this.ctx.currentTime, 0.8);
  }
  startMusic() {
    if (this.musicTimer) return;
    this.nextBar = this.ctx.currentTime + 0.2;
    this.musicTimer = setInterval(() => this.scheduleMusic(), 250);
  }
  scheduleMusic() {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    if (this.nextBar < c.currentTime) this.nextBar = c.currentTime + 0.05;
    let guard = 0;
    while (this.nextBar < c.currentTime + 0.8 && guard++ < 3) {
      this.playBar(this.nextBar);
      this.nextBar += this.barLen();
    }
  }
  barLen() { const bpm = this.mood === 'boss' ? 116 : this.mood === 'night' ? 90 : this.mood === 'day' ? 66 : 60; return (4 * 60) / bpm; }
  playBar(t0) {
    const c = this.ctx, L = this.barLen(), mood = this.mood, b = this.bar++ % 4;
    const prog = mood === 'night' || mood === 'boss' ? [[45, 1], [41, 0], [38, 1], [40, 0]] : [[45, 1], [41, 0], [48, 0], [43, 0]];
    const [root, minor] = prog[b];
    const tones = minor ? [0, 3, 7, 12] : [0, 4, 7, 12];
    const at = (fn, dt) => { fn(t0 + dt); };
    // pad
    tones.forEach((iv, i) => {
      const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = mtof(root + 12 + iv) * (1 + (i - 1.5) * 0.0015);
      f.type = 'lowpass'; f.frequency.setValueAtTime(mood === 'day' ? 500 : 380, t0);
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.05, t0 + L * 0.35); g.gain.linearRampToValueAtTime(0.0001, t0 + L * 1.05);
      o.connect(f); f.connect(g); g.connect(this.musicG); o.start(t0); o.stop(t0 + L * 1.1);
    });
    const tn = (f, d, type, v, dt) => {
      const o = c.createOscillator(), g = c.createGain(), t = t0 + dt;
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(this.musicG); o.start(t); o.stop(t + d + 0.05);
    };
    if (mood === 'day' || mood === 'menu') {
      const arp = [0, 7, 12, 7, 15, 12, 7, 3];
      for (let i = 0; i < 8; i++) if (Math.random() < 0.7) tn(mtof(root + 24 + (minor ? arp[i] : arp[i] + (arp[i] === 3 ? 1 : 0))), 0.7, 'triangle', 0.045, (L / 8) * i);
    } else {
      const eighth = L / 8;
      for (let i = 0; i < 8; i++) {
        tn(mtof(root - 12 + (i % 4 === 3 ? 7 : 0)), eighth * 0.9, 'sawtooth', 0.07, eighth * i);
        if (i % 2 === 0) this.tone(70, 0.22, 'sine', 0.25, { delay: t0 + eighth * i - c.currentTime, dest: this.musicG, slide: 0.5 });
      }
      if (mood === 'boss') for (let i = 0; i < 16; i++) this.noise(0.04, 0.07, { freq: 7000, type: 'highpass', delay: t0 + (L / 16) * i - c.currentTime, dest: this.musicG });
      else for (let i = 0; i < 4; i++) tn(mtof(root + 24 + [0, 7, 3, 10][i]), 0.9, 'triangle', 0.05, (L / 4) * i);
    }
  }
}
