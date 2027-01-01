/**
 * Procedural Web Audio engine + free browser Web Speech API real-estate agent narration.
 */
export class ResidenceAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = false;
    this.voiceEnabled = true;
    this.stepAccum = 0;
    this.ambientGain = null;
    this.noteIdx = 0;
  }

  toggle() {
    if (!this.ctx) this._init();
    this.enabled = !this.enabled;
    if (this.ctx.state === 'suspended' && this.enabled) this.ctx.resume();
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.enabled ? 0.5 : 0.0, now, 0.18);
    if (!this.enabled) this.stopSpeech();
    return this.enabled;
  }

  _init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.0;
    this.master.connect(this.ctx.destination);

    const len = this.ctx.sampleRate * 3;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.03 * (Math.random() * 2 - 1)) / 1.03;
      d[i] = last * 3.0;
    }
    const amb = this.ctx.createBufferSource();
    amb.buffer = buf;
    amb.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 320;
    bp.Q.value = 0.65;
    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.14;
    amb.connect(bp).connect(this.ambientGain).connect(this.master);
    amb.start();

    const scale = [220, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
    setInterval(() => {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const f = scale[(this.noteIdx++ * 3) % scale.length];
      const o1 = this.ctx.createOscillator(), o2 = this.ctx.createOscillator();
      const g = this.ctx.createGain(), lp = this.ctx.createBiquadFilter();
      o1.type = 'sine'; o2.type = 'triangle';
      o1.frequency.value = f; o2.frequency.value = f * 2.002;
      lp.type = 'lowpass'; lp.frequency.value = 900;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.04, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);
      o1.connect(lp); o2.connect(lp); lp.connect(g).connect(this.master);
      o1.start(now); o2.start(now);
      o1.stop(now + 3.5); o2.stop(now + 3.5);
    }, 2600);
  }

  setOutdoorMix(v) {
    if (!this.ambientGain || !this.ctx) return;
    this.ambientGain.gain.setTargetAtTime(0.10 + v * 0.22, this.ctx.currentTime, 0.35);
  }

  updateWalk(delta, surface = 'stone') {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    this.stepAccum += delta;
    if (this.stepAccum >= 0.72) {
      this.stepAccum -= 0.72;
      this.playFootstep(surface);
    }
  }

  playFootstep(surface) {
    const now = this.ctx.currentTime;
    const j = 0.92 + Math.random() * 0.16;
    if (surface === 'wood' || surface === 'stairs') {
      const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime((surface === 'stairs' ? 195 : 160) * j, now);
      osc.frequency.exponentialRampToValueAtTime(64, now + 0.08);
      g.gain.setValueAtTime(0.2, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(g).connect(this.master);
      osc.start(now); osc.stop(now + 0.11);
    } else {
      const n = Math.floor(this.ctx.sampleRate * 0.055);
      const b = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * 0.28));
      const src = this.ctx.createBufferSource(); src.buffer = b;
      const flt = this.ctx.createBiquadFilter(); flt.type = 'bandpass';
      flt.frequency.value = (surface === 'outdoor' ? 540 : 1280) * j; flt.Q.value = 1.8;
      const g = this.ctx.createGain(); g.gain.value = 0.16;
      src.connect(flt).connect(g).connect(this.master);
      src.start(now);
    }
  }

  playCabinet(open = true) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const n = Math.floor(this.ctx.sampleRate * 0.22);
    const b = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / n) * Math.PI) * 0.4;
    const src = this.ctx.createBufferSource(); src.buffer = b;
    const flt = this.ctx.createBiquadFilter(); flt.type = 'bandpass';
    flt.frequency.setValueAtTime(open ? 380 : 540, now);
    flt.frequency.exponentialRampToValueAtTime(open ? 660 : 280, now + 0.2);
    const g = this.ctx.createGain(); g.gain.value = 0.22;
    src.connect(flt).connect(g).connect(this.master);
    src.start(now);
  }

  speak(text) {
    if (!this.enabled || !this.voiceEnabled || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.98;
      u.pitch = 1.0;
      u.volume = 0.85;
      window.speechSynthesis.speak(u);
    } catch { /* ignore blocked speech */ }
  }

  stopSpeech() {
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }
}
