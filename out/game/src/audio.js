// Synthesised sound effects via Web Audio. No audio files, no network.
// Everything is guarded: in a headless screenshot run there may be no
// AudioContext at all, and sounds must never throw.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this._noiseBuf = null;
  }

  // Call from a user gesture; safe to call repeatedly.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  setMuted(m) {
    this.muted = !!m;
  }

  _tone(freq, dur, type, vol, when = 0, slideTo = 0) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Silence is always an acceptable fallback.
    }
  }

  _noise(dur, vol, when = 0, freq = 4000) {
    if (!this.ctx || this.muted) return;
    try {
      if (!this._noiseBuf) {
        const len = Math.floor(this.ctx.sampleRate * 0.5);
        this._noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this._noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
      const t0 = this.ctx.currentTime + when;
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    } catch {
      // Ignore.
    }
  }

  click() {
    this._tone(660, 0.06, 'square', 0.08);
  }

  build() {
    this._tone(180, 0.16, 'triangle', 0.18, 0, 90);
    this._noise(0.12, 0.1, 0, 900);
  }

  coin() {
    this._tone(988, 0.09, 'sine', 0.14);
    this._tone(1319, 0.16, 'sine', 0.12, 0.07);
  }

  slurp() {
    this._tone(420, 0.22, 'sine', 0.1, 0, 150);
    this._noise(0.18, 0.05, 0.02, 2500);
  }

  sizzle() {
    this._noise(0.35, 0.07, 0, 5200);
  }

  pop() {
    this._tone(520, 0.08, 'sine', 0.1, 0, 880);
  }

  grumble() {
    this._tone(140, 0.3, 'sawtooth', 0.08, 0, 70);
  }

  jingle() {
    [523, 659, 784, 1047].forEach((f, i) => this._tone(f, 0.22, 'sine', 0.12, i * 0.11));
  }

  fanfare() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => this._tone(f, 0.3, 'triangle', 0.12, i * 0.13));
  }
}
