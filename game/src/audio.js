// Ember Coast Soccer — all sound is synthesized with the Web Audio API.
// No audio files, no network: a whistle, a boot on the ball, a crowd swell.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.crowdGain = null;
    this.crowdNodes = null;
  }

  // AudioContext may only start after a user gesture; call from the first input.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.startCrowdBed();
  }

  // A quiet, looping murmur of the crowd that swells when the crowd cheers.
  startCrowdBed() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // Brown-ish noise: cheap to make, soft to hear.
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 2.4;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = 0.045;
    src.connect(filter).connect(this.crowdGain).connect(ctx.destination);
    src.start();
    this.crowdNodes = { src, filter };
  }

  setCrowdLevel(level) {
    if (this.crowdGain && this.ctx) {
      this.crowdGain.gain.setTargetAtTime(0.045 + level * 0.22, this.ctx.currentTime, 0.25);
    }
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  kick(power) {
    // A short thump: low sine plus a click of noise.
    this.tone(150 + power * 60, 0.09, 'sine', 0.5, 60);
    this.tone(900, 0.03, 'square', 0.12, 300);
  }

  whistle(blasts) {
    if (!this.ctx || this.muted) return;
    for (let i = 0; i < blasts; i++) {
      const t0 = this.ctx.currentTime + i * 0.32;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2350, t0);
      osc.frequency.setValueAtTime(2600, t0 + 0.07);
      osc.frequency.setValueAtTime(2350, t0 + 0.14);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.14, t0 + 0.02);
      gain.gain.setValueAtTime(0.14, t0 + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    }
  }

  cheer() {
    // A rising wash of noise: the crowd finding its voice after a goal.
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const dur = 1.6;
    const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    // A little horn over the top, for the harbour end.
    this.tone(392, 0.5, 'sawtooth', 0.1, 523);
    this.tone(523, 0.5, 'sawtooth', 0.08, 659);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) this.ctx.suspend();
    if (!this.muted && this.ctx) this.ctx.resume();
    return this.muted;
  }
}
