/* ==========================================================================
   audio.js - The Unseen Atlas
   Zero-dependency procedural sound & music engine (Web Audio API).
   The AudioContext is created lazily on the first user gesture (autoplay policy);
   every public method is a safe no-op until then.
   ========================================================================== */

// C-major pentatonic across two octaves - the "laughing bells" of the stars.
const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0];

const AMBIENCE = {
  // The grown-up ledger: a flat fluorescent hum and a metronomic clock.
  intro: { chord: [110, 110.6, 220], type: 'sine', cutoff: 420, gain: 0.05, wind: 0, sparkle: 0, tick: true },
  hub: { chord: [146.83, 220.0, 293.66, 369.99, 440.0], type: 'triangle', cutoff: 1500, gain: 0.05, wind: 0.22, sparkle: 0.8, lfo: 0.07 },
  asteroid: { chord: [130.81, 196.0, 261.63, 329.63, 392.0], type: 'triangle', cutoff: 1300, gain: 0.05, wind: 0.32, sparkle: 1, lfo: 0.05 },
  joradighi: { chord: [73.42, 110.0, 146.83, 174.61, 220.0], type: 'sawtooth', cutoff: 520, gain: 0.04, wind: 0.55, sparkle: 0.15, lfo: 0.11 },
  labyrinth: { chord: [164.81, 246.94, 311.13, 415.3, 493.88], type: 'triangle', cutoff: 1700, gain: 0.045, wind: 0.18, sparkle: 0.7, lfo: 0.16 },
  kitchen: { chord: [196.0, 293.66, 392.0, 493.88], type: 'triangle', cutoff: 950, gain: 0.05, wind: 0.08, sparkle: 0.35, sparkleSound: 'bubble', lfo: 0.09 },
  supper: { chord: [174.61, 261.63, 349.23, 440.0, 523.25], type: 'triangle', cutoff: 1100, gain: 0.05, wind: 0.12, sparkle: 0.5, lfo: 0.06 },
};

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 0.8;
    this._pendingRealm = null;
    this._ambience = null;
    this._distortion = null;
    this._lastChime = 0;
  }

  /* ---------- lifecycle ---------- */
  get ready() {
    return !!this.ctx && this.ctx.state === 'running';
  }

  /** Call from any user gesture. Creates or resumes the context. */
  unlock() {
    if (!this.ctx) this._init();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  /** Hush everything while the game is hidden behind the device gate. */
  suspend() {
    if (this.ctx && this.ctx.state === 'running') { this._gateHushed = true; this.ctx.suspend().catch(() => {}); }
  }

  /** Undo suspend(), but only if the gate was what silenced it. */
  resume() {
    if (this._gateHushed && this.ctx) { this._gateHushed = false; this.ctx.resume().catch(() => {}); }
  }

  _init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.006;
    comp.release.value = 0.25;
    this.master.connect(comp).connect(ctx.destination);

    // Generated hall reverb
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this._impulse(2.8, 2.6);
    this.reverbReturn = ctx.createGain();
    this.reverbReturn.gain.value = 0.55;
    this.reverb.connect(this.reverbReturn).connect(this.master);

    this.sfx = ctx.createGain();
    this.sfx.gain.value = 0.9;
    this.sfx.connect(this.master);
    this.sfxVerb = ctx.createGain();
    this.sfxVerb.gain.value = 0.35;
    this.sfx.connect(this.sfxVerb).connect(this.reverb);

    this.music = ctx.createGain();
    this.music.gain.value = 0.9;
    this.music.connect(this.master);
    const musicVerb = ctx.createGain();
    musicVerb.gain.value = 0.6;
    this.music.connect(musicVerb).connect(this.reverb);

    this.noiseBuf = this._noiseBuffer(2.5);
    this.brownBuf = this._noiseBuffer(4, true);

    if (this._pendingRealm) {
      const r = this._pendingRealm;
      this._pendingRealm = null;
      this.setAmbience(r);
    }
  }

  _impulse(seconds, decay) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  _noiseBuffer(seconds, brown = false) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else d[i] = w;
    }
    return buf;
  }

  /* ---------- volume ---------- */
  setMuted(m) {
    this.muted = m;
    if (!this.ctx) return;
    const g = this.master.gain;
    g.cancelScheduledValues(this.ctx.currentTime);
    g.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.08);
  }
  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }
  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.ctx && !this.muted) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
  }

  /* ---------- building blocks ---------- */
  _tone({ freq, type = 'sine', t, attack = 0.005, decay = 0.6, gain = 0.2, dest, endFreq, detune = 0, release }) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + (release ?? decay) * 0.6);
    o.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    o.connect(g).connect(dest || this.sfx);
    o.start(t);
    o.stop(t + attack + decay + 0.05);
    return { o, g };
  }

  _noise({ t, dur = 0.3, type = 'bandpass', freq = 1200, endFreq, q = 1, gain = 0.2, attack = 0.005, dest, buf }) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buf || this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (endFreq) f.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest || this.sfx);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
    return { src, f, g };
  }

  /** Bell: fundamental + inharmonic partials, long shimmering decay. */
  _bell(freq, t, gain = 0.12, decay = 1.8, dest) {
    const partials = [
      [1, 1, 1],
      [2.0, 0.42, 0.7],
      [2.76, 0.26, 0.5],
      [5.4, 0.1, 0.28],
    ];
    for (const [ratio, amp, d] of partials) {
      this._tone({ freq: freq * ratio, type: 'sine', t, attack: 0.003, decay: decay * d, gain: gain * amp, dest });
    }
  }

  /* ---------- public SFX ---------- */

  /** Pentatonic celesta - the stars' laughing bells. */
  playChime(noteIndex = 0, opts = {}) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this._lastChime < 0.04 && !opts.force) return; // tame rapid hovers
    this._lastChime = now;
    const i = ((noteIndex % PENTA.length) + PENTA.length) % PENTA.length;
    const f = PENTA[i] * (opts.octave ? Math.pow(2, opts.octave) : 1);
    this._bell(f, now + (opts.delay || 0), opts.gain ?? 0.09, opts.decay ?? 1.6);
    // soft harmonic fifth underneath
    this._tone({ freq: f * 1.5, t: now + (opts.delay || 0) + 0.02, decay: 0.9, gain: (opts.gain ?? 0.09) * 0.18 });
  }

  playPageTurn() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise({ t, dur: 0.42, type: 'bandpass', freq: 700, endFreq: 3200, q: 0.8, gain: 0.22, attack: 0.08 });
    this._noise({ t: t + 0.18, dur: 0.22, type: 'highpass', freq: 2500, q: 0.5, gain: 0.06, attack: 0.01 });
    this._noise({ t: t + 0.33, dur: 0.12, type: 'lowpass', freq: 400, q: 0.7, gain: 0.12, attack: 0.004 });
  }

  playPaperTear() {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const grains = 46;
    for (let i = 0; i < grains; i++) {
      const p = i / grains;
      const t = t0 + p * 0.62 + Math.random() * 0.012;
      this._noise({
        t, dur: 0.018 + Math.random() * 0.03, type: 'bandpass',
        freq: 1800 + Math.random() * 3200, q: 1.4 + Math.random() * 2,
        gain: (0.12 + Math.random() * 0.22) * (1 - p * 0.4), attack: 0.001,
      });
    }
    this._noise({ t: t0, dur: 0.75, type: 'highpass', freq: 3500, q: 0.4, gain: 0.05, attack: 0.02 });
    this._tone({ freq: 140, endFreq: 50, type: 'sine', t: t0, decay: 0.35, gain: 0.2 });
  }

  playPluck(freq = 392, gain = 0.16) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 4;
    f.frequency.setValueAtTime(freq * 10, t);
    f.frequency.exponentialRampToValueAtTime(freq * 1.2, t + 0.35);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(f).connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + 1);
    this._tone({ freq: freq * 2, t, decay: 0.25, gain: gain * 0.25 });
  }

  playWaterDrop() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const f = 500 + Math.random() * 300;
    this._tone({ freq: f, endFreq: f * 2.6, type: 'sine', t, attack: 0.002, decay: 0.16, gain: 0.22, release: 0.07 });
    this._tone({ freq: f * 1.9, endFreq: f * 3.2, type: 'sine', t: t + 0.05, decay: 0.1, gain: 0.05 });
  }

  playHeartbeat() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const thump = (tt, g) => {
      this._tone({ freq: 70, endFreq: 38, type: 'sine', t: tt, attack: 0.006, decay: 0.22, gain: g });
      this._noise({ t: tt, dur: 0.06, type: 'lowpass', freq: 160, gain: g * 0.4 });
    };
    thump(t, 0.45);
    thump(t + 0.22, 0.32);
  }

  playSwordClang() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const parts = [1210, 1873, 2654, 3417, 4980];
    parts.forEach((f, i) => {
      this._tone({ freq: f * (0.99 + Math.random() * 0.02), type: i < 2 ? 'square' : 'sine', t, attack: 0.001, decay: 0.7 - i * 0.08, gain: 0.05 / (i * 0.6 + 1) });
    });
    this._noise({ t, dur: 0.09, type: 'highpass', freq: 2400, q: 0.6, gain: 0.35, attack: 0.001 });
  }

  playHoofbeat(count = 3) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const pattern = [0, 0.11, 0.24, 0.42, 0.53, 0.66];
    for (let i = 0; i < Math.min(count, pattern.length); i++) {
      const t = t0 + pattern[i];
      this._noise({ t, dur: 0.07, type: 'bandpass', freq: 700 + Math.random() * 300, q: 3, gain: 0.25, attack: 0.002, buf: this.brownBuf });
      this._tone({ freq: 120 + Math.random() * 20, endFreq: 60, t, attack: 0.002, decay: 0.09, gain: 0.25 });
    }
  }

  playBubble() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const f = 180 + Math.random() * 260;
    this._tone({ freq: f, endFreq: f * 3, type: 'sine', t, attack: 0.004, decay: 0.12, gain: 0.12, release: 0.06 });
  }

  playLadleTap() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone({ freq: 880, type: 'sine', t, attack: 0.001, decay: 0.18, gain: 0.14 });
    this._tone({ freq: 2310, type: 'sine', t, attack: 0.001, decay: 0.09, gain: 0.06 });
    this._noise({ t, dur: 0.03, type: 'highpass', freq: 3000, gain: 0.12, attack: 0.001 });
  }

  /** Continuous unsettling drone while `active`. */
  playDistortion(active) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (active && !this._distortion) {
      const out = ctx.createGain();
      out.gain.value = 0.0001;
      out.gain.setTargetAtTime(0.06, t, 0.3);
      const shaper = ctx.createWaveShaper();
      const curve = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) {
        const x = (i / 1023) * 2 - 1;
        curve[i] = Math.tanh(x * 6);
      }
      shaper.curve = curve;
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 600;
      filt.Q.value = 6;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.7;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 380;
      lfo.connect(lfoGain).connect(filt.frequency);
      const oscs = [55, 58.3, 82.4].map((f) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        o.connect(shaper);
        o.start(t);
        return o;
      });
      shaper.connect(filt).connect(out).connect(this.sfx);
      lfo.start(t);
      this._distortion = { out, oscs, lfo };
    } else if (!active && this._distortion) {
      const d = this._distortion;
      this._distortion = null;
      d.out.gain.cancelScheduledValues(t);
      d.out.gain.setTargetAtTime(0.0001, t, 0.25);
      [...d.oscs, d.lfo].forEach((o) => o.stop(t + 1.5));
    }
  }

  playSuccessChord() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [261.63, 329.63, 392.0, 493.88, 587.33, 783.99];
    notes.forEach((f, i) => this._bell(f * 2, t + i * 0.085, 0.07, 2.4));
    notes.slice(0, 4).forEach((f) => {
      this._tone({ freq: f, type: 'triangle', t: t + 0.1, attack: 0.35, decay: 2.6, gain: 0.05, dest: this.music });
    });
  }

  playWarningTone() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone({ freq: 392, type: 'triangle', t, attack: 0.01, decay: 0.25, gain: 0.12 });
    this._tone({ freq: 369.99, type: 'triangle', t: t + 0.16, attack: 0.01, decay: 0.4, gain: 0.12 });
  }

  /** Deep ground rumble - the planet cracking. */
  playRumble() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise({ t, dur: 0.9, type: 'lowpass', freq: 180, endFreq: 60, q: 1.2, gain: 0.5, attack: 0.02, buf: this.brownBuf });
    this._tone({ freq: 55, endFreq: 32, type: 'sine', t, attack: 0.01, decay: 0.8, gain: 0.3 });
    this._noise({ t: t + 0.05, dur: 0.12, type: 'bandpass', freq: 1400, q: 2, gain: 0.12, attack: 0.002 });
  }

  /** The dacoits' rolling "হাঁরে রে রে রে!" - a formant-filtered vocal trill. */
  playWarCry() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const base = 150 + Math.random() * 40;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(base, t0);
    o.frequency.linearRampToValueAtTime(base * 1.5, t0 + 0.18);
    o.frequency.linearRampToValueAtTime(base * 1.35, t0 + 0.9);
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.value = 750;
    f1.Q.value = 5;
    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.value = 1150;
    f2.Q.value = 6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    // "hā - re re re re": a held vowel, then a rolling trill
    g.gain.linearRampToValueAtTime(0.16, t0 + 0.05);
    g.gain.setValueAtTime(0.16, t0 + 0.22);
    for (let i = 0; i < 6; i++) {
      const tt = t0 + 0.26 + i * 0.1;
      g.gain.linearRampToValueAtTime(0.03, tt);
      g.gain.linearRampToValueAtTime(0.14 - i * 0.012, tt + 0.05);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.05);
    o.connect(f1).connect(g);
    o.connect(f2).connect(g);
    g.connect(this.sfx);
    o.start(t0);
    o.stop(t0 + 1.1);
  }

  /** Blade cutting the air. */
  playWhoosh() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise({ t, dur: 0.2, type: 'bandpass', freq: 600, endFreq: 3800, q: 1.4, gain: 0.18, attack: 0.03 });
  }

  /** A lens cracking and falling apart in glittering pieces. */
  playShatter() {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    this._noise({ t: t0, dur: 0.08, type: 'highpass', freq: 3200, q: 0.7, gain: 0.32, attack: 0.001 });
    for (let i = 0; i < 14; i++) {
      const t = t0 + 0.02 + i * 0.035 + Math.random() * 0.03;
      const f = 2400 + Math.random() * 3600;
      this._tone({ freq: f, type: 'sine', t, attack: 0.001, decay: 0.18 + Math.random() * 0.25, gain: 0.035 });
    }
    this._noise({ t: t0 + 0.05, dur: 0.5, type: 'bandpass', freq: 5000, endFreq: 2600, q: 1.5, gain: 0.08, attack: 0.01 });
  }

  /** Flames catching: a soft whump and a breathy roar (louder when `big`). */
  playFlame(big = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const g = big ? 0.42 : 0.2;
    this._tone({ freq: 90, endFreq: 45, type: 'sine', t, attack: 0.01, decay: 0.4, gain: g * 0.8 });
    this._noise({ t, dur: big ? 1.6 : 0.8, type: 'lowpass', freq: 500, endFreq: big ? 1600 : 900, q: 0.8, gain: g, attack: 0.06, buf: this.brownBuf });
    this._noise({ t: t + 0.05, dur: big ? 1.2 : 0.5, type: 'bandpass', freq: 1800, q: 0.6, gain: g * 0.25, attack: 0.1 });
  }

  /** Oil and spices hitting a hot pan. */
  playSizzle(dur = 1.4) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    this._noise({ t: t0, dur, type: 'highpass', freq: 4200, q: 0.4, gain: 0.12, attack: 0.02 });
    const n = Math.round(dur * 22);
    for (let i = 0; i < n; i++) {
      const t = t0 + Math.random() * dur;
      this._noise({ t, dur: 0.012 + Math.random() * 0.02, type: 'bandpass', freq: 2500 + Math.random() * 4500, q: 2, gain: 0.05 + Math.random() * 0.08, attack: 0.001 });
    }
  }

  /** A puff of steam. */
  playSteam() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise({ t, dur: 0.55, type: 'bandpass', freq: 2600, endFreq: 1200, q: 0.7, gain: 0.1, attack: 0.04 });
  }

  /** Chapter failed: a low thud, then a falling minor phrase on muffled strings. */
  playFail() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone({ freq: 70, endFreq: 38, type: 'sine', t, attack: 0.005, decay: 0.7, gain: 0.32 });
    this._noise({ t, dur: 0.5, type: 'lowpass', freq: 380, q: 0.7, gain: 0.18, attack: 0.004, buf: this.brownBuf });
    [392.0, 349.23, 311.13, 261.63].forEach((f, i) => {
      this._tone({ freq: f, type: 'triangle', t: t + 0.25 + i * 0.26, attack: 0.03, decay: 0.9 + i * 0.25, gain: 0.07 });
      this._tone({ freq: f / 2, type: 'sine', t: t + 0.25 + i * 0.26, attack: 0.05, decay: 1.1, gain: 0.04 });
    });
  }

  /** Losing a heart: a short dissonant sting with a body thump. */
  playHurt() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone({ freq: 160, endFreq: 70, type: 'sine', t, attack: 0.002, decay: 0.28, gain: 0.28 });
    this._tone({ freq: 466.16, type: 'square', t, attack: 0.002, decay: 0.16, gain: 0.035 });
    this._tone({ freq: 493.88, type: 'square', t: t + 0.01, attack: 0.002, decay: 0.16, gain: 0.035 });
  }

  /** Canary wine poured from a decanter: glugs falling in pitch. */
  playPour() {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      const t = t0 + i * 0.09 + Math.random() * 0.02;
      this._tone({ freq: 520 - i * 38, endFreq: 300 - i * 20, type: 'sine', t, attack: 0.004, decay: 0.09, gain: 0.08 });
    }
    this._noise({ t: t0, dur: 0.6, type: 'bandpass', freq: 1400, endFreq: 700, q: 1.2, gain: 0.05, attack: 0.03 });
  }

  /** The finale: a slow swell from a single low note to a wide, open chord. */
  playSwell() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [87.31, 130.81, 174.61, 220.0, 261.63, 329.63, 392.0, 523.25];
    notes.forEach((f, i) => {
      for (const det of [-5, 5]) {
        this._tone({ freq: f, type: i < 3 ? 'sine' : 'triangle', t: t + i * 0.32, attack: 2.2 - i * 0.12, decay: 5.5, gain: 0.032, dest: this.music, detune: det });
      }
    });
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._bell(f, t + 2.6 + i * 0.22, 0.05, 3.2));
  }

  /** Tiny UI blip used for button hovers. */
  playTick(gain = 0.05) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone({ freq: 1800, type: 'sine', t, attack: 0.001, decay: 0.04, gain });
  }

  /* ---------- generative ambience ---------- */
  setAmbience(realm) {
    if (!this.ctx) {
      this._pendingRealm = realm;
      return;
    }
    if (this._ambience && this._ambience.realm === realm) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    // fade out the old layer
    if (this._ambience) {
      const old = this._ambience;
      old.alive = false;
      clearTimeout(old.timer);
      clearInterval(old.tickTimer);
      old.out.gain.cancelScheduledValues(t);
      old.out.gain.setTargetAtTime(0.0001, t, 0.9);
      old.sources.forEach((s) => {
        try { s.stop(t + 4); } catch { /* already stopped */ }
      });
    }
    this._ambience = null;
    const cfg = AMBIENCE[realm];
    if (!cfg) return;

    const out = ctx.createGain();
    out.gain.value = 0.0001;
    out.gain.setTargetAtTime(1, t, 1.2);
    out.connect(this.music);
    const layer = { realm, out, sources: [], alive: true, timer: null, tickTimer: null };

    // Pad: detuned oscillator pairs through a breathing lowpass
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = cfg.cutoff;
    filt.Q.value = 0.6;
    filt.connect(out);
    if (cfg.lfo) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = cfg.lfo;
      const lg = ctx.createGain();
      lg.gain.value = cfg.cutoff * 0.35;
      lfo.connect(lg).connect(filt.frequency);
      lfo.start(t);
      layer.sources.push(lfo);
    }
    cfg.chord.forEach((f, i) => {
      const g = ctx.createGain();
      g.gain.value = cfg.gain / Math.sqrt(cfg.chord.length) * 1.6;
      // slow per-voice swell
      const vl = ctx.createOscillator();
      vl.frequency.value = 0.03 + i * 0.017;
      const vg = ctx.createGain();
      vg.gain.value = g.gain.value * 0.45;
      vl.connect(vg).connect(g.gain);
      vl.start(t);
      layer.sources.push(vl);
      for (const det of [-6, 6]) {
        const o = ctx.createOscillator();
        o.type = cfg.type;
        o.frequency.value = f;
        o.detune.value = det + (Math.random() - 0.5) * 3;
        o.connect(g);
        o.start(t);
        layer.sources.push(o);
      }
      g.connect(filt);
    });

    // Wind: looping brown noise through a wandering bandpass
    if (cfg.wind > 0) {
      const src = ctx.createBufferSource();
      src.buffer = this.brownBuf;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 500;
      bp.Q.value = 0.9;
      const wl = ctx.createOscillator();
      wl.frequency.value = 0.08;
      const wg = ctx.createGain();
      wg.gain.value = 320;
      wl.connect(wg).connect(bp.frequency);
      const g = ctx.createGain();
      g.gain.value = cfg.wind * 0.22;
      src.connect(bp).connect(g).connect(out);
      src.start(t);
      wl.start(t);
      layer.sources.push(src, wl);
    }

    // Generative sparkles (bells or bubbles) at gentle random intervals
    if (cfg.sparkle > 0) {
      const schedule = () => {
        if (!layer.alive) return;
        const wait = (2200 + Math.random() * 4200) / cfg.sparkle;
        layer.timer = setTimeout(() => {
          if (!layer.alive || this.muted) return schedule();
          if (cfg.sparkleSound === 'bubble') this.playBubble();
          else {
            const tt = this.ctx.currentTime;
            const n = 3 + ((Math.random() * 6) | 0);
            this._bell(PENTA[n] * (Math.random() < 0.3 ? 0.5 : 1), tt, 0.022, 2.6, out);
          }
          schedule();
        }, wait);
      };
      schedule();
    }

    // Rigid clock tick for the grown-up ledger
    if (cfg.tick) {
      layer.tickTimer = setInterval(() => {
        if (!layer.alive) return;
        const tt = this.ctx.currentTime;
        this._noise({ t: tt, dur: 0.025, type: 'highpass', freq: 3800, q: 1, gain: 0.05, attack: 0.001, dest: out });
        this._tone({ freq: 2100, t: tt, attack: 0.001, decay: 0.03, gain: 0.02, dest: out });
      }, 1000);
    }

    this._ambience = layer;
  }
}

export const audio = new AudioEngine();
