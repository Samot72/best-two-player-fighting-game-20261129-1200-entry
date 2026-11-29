// Synthesised sound effects with WebAudio: no audio files, no network.
// The context is created on the first user gesture, so browsers that
// block autoplay never throw.
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AudioContext = window.AudioContext ?? window.webkitAudioContext;
        this.ctx = new AudioContext();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  tone(freq, duration, type, volume, slideTo = null) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), ctx.currentTime + duration);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  noise(duration, volume, filterFreq = 1200) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  }

  punch() {
    this.noise(0.09, 0.5, 900);
    this.tone(140, 0.1, 'sine', 0.5, 55);
  }

  heavyPunch() {
    this.noise(0.14, 0.7, 700);
    this.tone(110, 0.16, 'sine', 0.7, 40);
  }

  block() {
    this.tone(1250, 0.06, 'square', 0.16, 900);
    this.noise(0.04, 0.2, 3000);
  }

  whoosh() {
    this.noise(0.18, 0.3, 2400);
  }

  jurus() {
    this.tone(220, 0.35, 'sawtooth', 0.25, 880);
    this.noise(0.3, 0.25, 3600);
  }

  bell() {
    this.tone(1244, 0.5, 'sine', 0.3);
    this.tone(1866, 0.4, 'sine', 0.15);
  }

  ko() {
    this.tone(98, 0.9, 'sine', 0.7, 49);
    this.noise(0.4, 0.5, 500);
    this.tone(196, 0.7, 'triangle', 0.3, 98);
  }
}
