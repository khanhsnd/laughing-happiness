import { rand, clamp } from './math.js';

/** Every sound is synthesised, so the game ships without audio files. */
export class AudioEngine {
  constructor() { this.ctx = null; this.muted = false; this.last = new Map(); }

  unlock() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const Ctx = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.5;
    const comp = this.ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(this.ctx.destination);
    this.reverb = this.ctx.createConvolver(); this.reverb.buffer = this.#impulse(2.6);
    const wet = this.ctx.createGain(); wet.gain.value = 0.35;
    this.reverb.connect(wet).connect(this.master);
    const n = this.ctx.sampleRate; this.noise = this.ctx.createBuffer(1, n, n);
    const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.#music();
  }

  toggle() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.5; return this.muted; }

  #impulse(sec) {
    const len = this.ctx.sampleRate * sec, b = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
    return b;
  }

  #env(vol, dur, wet) {
    const g = this.ctx.createGain(), t = this.ctx.currentTime;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(this.master); if (wet) g.connect(this.reverb);
    return g;
  }
  #tone(type, f0, f1, dur, vol, wet = true) {
    const o = this.ctx.createOscillator(), t = this.ctx.currentTime; o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    o.connect(this.#env(vol, dur, wet)); o.start(); o.stop(t + dur);
  }
  #burst(f0, f1, dur, vol, q = 1, type = 'bandpass', wet = true) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), t = this.ctx.currentTime;
    s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    s.connect(f).connect(this.#env(vol, dur, wet)); s.start(0, Math.random()); s.stop(t + dur);
  }

  static SOUNDS = {
    swing: (a, v) => a.pub.burst(900, 3200, 0.16, 0.22 * v, 1.5),
    hit: (a, v) => { a.pub.tone('triangle', rand(150, 200), 50, 0.12, 0.35 * v, false); a.pub.burst(2400, 500, 0.08, 0.2 * v); },
    crit: (a, v) => { a.pub.tone('square', 260, 60, 0.18, 0.22 * v); a.pub.burst(5000, 700, 0.2, 0.3 * v); },
    shoot: (a, v) => a.pub.burst(3000, 600, 0.14, 0.2 * v, 3),
    cast: (a, v) => { a.pub.tone('sine', 300, 900, 0.25, 0.14 * v); a.pub.burst(700, 2600, 0.25, 0.1 * v, 4); },
    zap: (a, v) => { a.pub.tone('sawtooth', rand(1400, 2100), 110, 0.17, 0.12 * v); a.pub.burst(6000, 1500, 0.2, 0.22 * v); },
    boom: (a, v) => { a.pub.tone('sine', 120, 28, 0.7, 0.7 * v); a.pub.burst(1200, 60, 0.6, 0.45 * v, 0.6, 'lowpass'); },
    ice: (a, v) => { for (const f of [1900, 2500, 3300]) a.pub.tone('sine', f * rand(0.95, 1.05), f * 0.7, 0.3, 0.05 * v); a.pub.burst(7000, 3000, 0.2, 0.15 * v); },
    dodge: (a, v) => a.pub.burst(400, 1800, 0.22, 0.2 * v, 1),
    hurt: (a, v) => a.pub.tone('sawtooth', 190, 70, 0.2, 0.2 * v),
    pickup: (a, v) => a.pub.tone('triangle', 700, 1050, 0.15, 0.18 * v),
    drop: (a, v) => [880, 1320, 1760, 2640].forEach((f, i) => setTimeout(() => a.pub.tone('triangle', f, f * 0.99, 0.7, 0.14 * v), i * 70)),
    level: (a, v) => [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => a.pub.tone('triangle', f, f, 0.9, 0.18 * v), i * 90)),
    roar: (a, v) => { a.pub.tone('sawtooth', 95, 38, 1.5, 0.4 * v); a.pub.tone('square', 61, 30, 1.7, 0.25 * v); a.pub.burst(500, 90, 1.4, 0.5 * v, 1.2); },
    echo: (a, v) => { a.pub.tone('sine', 1200, 200, 0.7, 0.2 * v); a.pub.tone('sine', 200, 1200, 0.7, 0.16 * v); },
    ui: (a, v) => a.pub.tone('triangle', 520, 620, 0.07, 0.1 * v, false),
  };
  get pub() { return { tone: (...x) => this.#tone(...x), burst: (...x) => this.#burst(...x) }; }

  play(name, volume = 1) {
    if (!this.ctx || this.muted || volume < 0.03) return;
    const now = this.ctx.currentTime; // throttle: a crowd must not turn into white noise
    if (now - (this.last.get(name) ?? -1) < 0.045) return;
    this.last.set(name, now);
    AudioEngine.SOUNDS[name]?.(this, clamp(volume));
  }

  #music() {
    const t = this.ctx.currentTime, pad = this.ctx.createGain(); pad.gain.value = 0.045;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    lp.connect(pad); pad.connect(this.master); pad.connect(this.reverb);
    for (const f of [55, 55.3, 82.4, 110.4]) { const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(t); }
    const scale = [220, 246.9, 261.6, 329.6, 349.2, 440, 523.3];
    let step = 0;
    setInterval(() => {
      if (this.muted || document.hidden) return;
      if (step % 8 === 0) this.#tone('sine', 55, 40, 1.2, 0.3);
      if (Math.random() < 0.45) { const f = scale[Math.floor(Math.random() * scale.length)]; this.#tone('triangle', f, f * 0.995, 2.2, 0.05); }
      step++;
    }, 520);
  }
}
