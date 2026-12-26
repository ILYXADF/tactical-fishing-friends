// Procedural Web Audio API sound effects (no external audio assets required)

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone(freq, endFreq, duration, type = 'sine', gainVal = 0.14) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playNoise(duration, gainVal = 0.16, filterFreq = 1200) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  splash(big = false) {
    this.playNoise(big ? 0.35 : 0.18, big ? 0.22 : 0.12, big ? 900 : 1500);
    this.playTone(big ? 220 : 420, 90, big ? 0.24 : 0.12, 'sine', 0.1);
  }

  bite() {
    this.playTone(680, 960, 0.1, 'triangle', 0.16);
    setTimeout(() => this.playTone(960, 1240, 0.14, 'triangle', 0.16), 95);
  }

  catchFish() {
    this.playTone(523, 523, 0.1, 'triangle', 0.13);
    setTimeout(() => this.playTone(659, 659, 0.1, 'triangle', 0.13), 80);
    setTimeout(() => this.playTone(784, 1046, 0.18, 'triangle', 0.15), 160);
  }

  shoot(weaponId) {
    switch (weaponId) {
      case 'shotgun':
        this.playNoise(0.24, 0.26, 1100);
        this.playTone(170, 50, 0.18, 'sawtooth', 0.18);
        break;
      case 'smg':
        this.playNoise(0.07, 0.13, 2400);
        this.playTone(340, 130, 0.06, 'square', 0.08);
        break;
      case 'assault_rifle':
        this.playNoise(0.11, 0.18, 1900);
        this.playTone(260, 95, 0.09, 'sawtooth', 0.12);
        break;
      case 'sniper':
        this.playNoise(0.32, 0.28, 2800);
        this.playTone(520, 75, 0.24, 'sawtooth', 0.2);
        break;
      case 'rocket_launcher':
        this.playNoise(0.35, 0.22, 950);
        this.playTone(140, 290, 0.28, 'sawtooth', 0.16);
        break;
      default:
        this.playNoise(0.09, 0.15, 2100);
        this.playTone(300, 110, 0.08, 'square', 0.1);
        break;
    }
  }

  explosion() {
    this.playNoise(0.55, 0.34, 480);
    this.playTone(110, 28, 0.45, 'sawtooth', 0.24);
  }

  bossSpawn() {
    this.playTone(130, 48, 0.75, 'sawtooth', 0.22);
    this.playNoise(0.5, 0.2, 600);
  }

  coin() {
    this.playTone(880, 1320, 0.11, 'sine', 0.12);
  }
}

export const sfx = new SoundEngine();
