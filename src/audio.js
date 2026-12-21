// Procedural Web Audio API synthesizer for crisp foley & battle SFX
const MUTE_PREF_KEY = 'stick_bastion_muted_v1';

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.noiseBuffer = null;
    this.lastPlayed = Object.create(null);
    this.muted = false;
    try {
      this.muted = localStorage.getItem(MUTE_PREF_KEY) === 'true';
    } catch {
      // Ignore storage errors
    }
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.15;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.compressor).connect(this.ctx.destination);

      // Pre-generate 1s reusable white noise buffer to avoid per-hit allocations
      const len = Math.max(1, Math.floor(this.ctx.sampleRate));
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
      return null;
    }
    return this.ctx;
  }

  _canPlay(key, minIntervalMs) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastPlayed[key] || 0;
    if (now - prev < minIntervalMs) return false;
    this.lastPlayed[key] = now;
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime);
    }
    try {
      localStorage.setItem(MUTE_PREF_KEY, String(this.muted));
    } catch {
      // Ignore storage errors
    }
    return this.muted;
  }

  playBowRelease(power = 0.7) {
    if (!this._canPlay('bowRelease', 50)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // String twang
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = 160 + power * 90;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.14);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);

    // Air whoosh
    this._noiseBurst(0.08, 1200 + power * 800, 0.06);
  }

  playArrowHit(isHeadshot = false) {
    if (!this._canPlay(isHeadshot ? 'headshot' : 'arrowHit', isHeadshot ? 35 : 50)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isHeadshot ? 'sine' : 'square';
    osc.frequency.setValueAtTime(isHeadshot ? 780 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(isHeadshot ? 1180 : 80, now + (isHeadshot ? 0.12 : 0.07));

    gain.gain.setValueAtTime(isHeadshot ? 0.18 : 0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isHeadshot ? 0.14 : 0.08));

    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playShieldBlock() {
    if (!this._canPlay('shieldBlock', 55)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.08);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playExplosion(big = true) {
    if (!this._canPlay(big ? 'explosionBig' : 'explosionSmall', big ? 85 : 65)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = big ? 0.45 : 0.24;

    this._noiseBurst(dur, big ? 280 : 520, big ? 0.28 : 0.15);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(big ? 115 : 160, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + dur);
    gain.gain.setValueAtTime(big ? 0.25 : 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playWallHit(heavy = false) {
    if (!this._canPlay(heavy ? 'wallHitHeavy' : 'wallHit', heavy ? 75 : 60)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 95 : 130, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + (heavy ? 0.22 : 0.11));
    gain.gain.setValueAtTime(heavy ? 0.24 : 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.24 : 0.12));
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playGrab() {
    if (!this._canPlay('grab', 60)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.08);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playSplat() {
    if (!this._canPlay('splat', 60)) return;
    this._noiseBurst(0.14, 650, 0.16);
  }

  playCoin() {
    if (!this._canPlay('coin', 60)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1175].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(0.09, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.12);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.13);
    });
  }

  playWaveHorn() {
    if (!this._canPlay('waveHorn', 250)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [146.8, 220];
    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 600;

      osc.frequency.setValueAtTime(f * 0.96, now);
      osc.frequency.linearRampToValueAtTime(f, now + 0.15);
      osc.frequency.setValueAtTime(f, now + 0.55);
      osc.frequency.linearRampToValueAtTime(f * 0.92, now + 0.85);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);

      osc.connect(filter).connect(gain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.92);
    });
  }

  playVictory() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.12;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain).connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  playDefeat() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [311.13, 293.66, 261.63, 196.0];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 500;
      const t = now + i * 0.18;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(filter).connect(gain).connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  _noiseBurst(duration, filterFreq, volume) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter).connect(gain).connect(this.masterGain);
    const maxOffset = Math.max(0, this.noiseBuffer.duration - duration - 0.02);
    const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;
    src.start(now, offset, duration + 0.01);
  }
}

export const sound = new SoundEngine();
