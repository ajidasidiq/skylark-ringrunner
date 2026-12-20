// All sound is synthesised live: a little piston engine whose note follows
// the throttle, wind that rises with airspeed, chimes, warnings and thuds.
export class SoundEngine {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(ctx.destination);
    this.engineOsc = ctx.createOscillator(); this.engineOsc.type = 'sawtooth';
    this.engineSub = ctx.createOscillator(); this.engineSub.type = 'square';
    this.engineFilter = ctx.createBiquadFilter(); this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter); this.engineSub.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc.start(); this.engineSub.start();
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; data[i] = last * 3.2; }
    this.wind = ctx.createBufferSource(); this.wind.buffer = noise; this.wind.loop = true;
    this.windFilter = ctx.createBiquadFilter(); this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 700;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    this.wind.connect(this.windFilter); this.windFilter.connect(this.windGain); this.windGain.connect(this.master);
    this.wind.start();
  }
  update(plane, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = flying && plane.fuel > 0 ? 34 + plane.throttle * 74 : 0;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engineSub.frequency.setTargetAtTime(rpm * 0.5 + 2, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(300 + plane.throttle * 900, t, 0.1);
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : flying ? 0.05 + plane.throttle * 0.075 : 0, t, 0.1);
    this.windGain.gain.setTargetAtTime(this.muted ? 0 : flying ? Math.min(0.16, plane.speed * 0.0016) : 0, t, 0.15);
    this.windFilter.frequency.setTargetAtTime(420 + plane.speed * 9, t, 0.2);
  }
  blip(freq, dur = 0.14, type = 'sine', gain = 0.16, slide = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g); g.connect(this.master); osc.start(); osc.stop(ctx.currentTime + dur + 0.02);
  }
  ring(combo) { this.blip(660 + combo * 60, 0.16, 'sine', 0.18); this.blip(990 + combo * 60, 0.22, 'sine', 0.12); }
  pickup() { this.blip(520, 0.12, 'triangle', 0.16, 260); }
  warning() { this.blip(1180, 0.09, 'square', 0.05); }
  thud(hard) { this.blip(hard ? 70 : 110, 0.3, 'sine', 0.3, -40); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, 0.34, 'triangle', 0.16), i * 130)); }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
