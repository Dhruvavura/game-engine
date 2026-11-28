// Part 9: Modular Audio Engine with Surface Footsteps & Positional Panning
export class AudioEngine {
  constructor() {
    this.AC = null;
    this.NB = null;
    this.ambGain = null;
    this.muted = false;
    this.cd = {};
  }

  init() {
    if (!this.AC) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) {
        this.AC = new Ctx();
        this.NB = this.AC.createBuffer(1, this.AC.sampleRate, this.AC.sampleRate);
        const d = this.NB.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

        const osc = this.AC.createOscillator();
        const flt = this.AC.createBiquadFilter();
        this.ambGain = this.AC.createGain();
        osc.type = 'sawtooth'; osc.frequency.value = 52;
        flt.type = 'lowpass'; flt.frequency.value = 125;
        this.ambGain.gain.value = this.muted ? 0 : 0.022;
        osc.connect(flt).connect(this.ambGain).connect(this.AC.destination);
        osc.start();
      }
    }
    if (this.AC?.state === 'suspended') this.AC.resume().catch(() => {});
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ambGain) this.ambGain.gain.value = this.muted ? 0 : 0.022;
    return this.muted;
  }

  playSurfaceStep(surface = 'stone', weightIntensity = 1.0) {
    if (this.muted || !this.AC || !this.NB) return;
    const freq = surface === 'grate' ? 860 : surface === 'water' ? 520 : 320;
    const vol = Math.min(0.18, 0.05 * weightIntensity);
    const now = this.AC.currentTime;
    if (this.cd.step && now - this.cd.step < 0.08) return;
    this.cd.step = now;
    const s = this.AC.createBufferSource(), f = this.AC.createBiquadFilter(), g = this.AC.createGain();
    s.buffer = this.NB; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = surface === 'grate' ? 2.5 : 1.1;
    g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    s.connect(f).connect(g).connect(this.AC.destination);
    s.start(now); s.stop(now + 0.06);
  }

  playPositional(k, sourceX, listenerX, maxDist = 600) {
    const dist = Math.abs(sourceX - listenerX);
    if (dist >= maxDist) return 0;
    const gainScale = Math.max(0.05, 1 - dist / maxDist);
    this.play(k, gainScale);
    return gainScale;
  }

  play(k, volumeScale = 1.0) {
    if (this.muted || !this.AC || !this.NB) return;
    const now = this.AC.currentTime;
    if (this.cd[k] && now - this.cd[k] < 0.05) return;
    this.cd[k] = now;

    const pitch = 0.94 + Math.random() * 0.12;
    const o = (f, d, ty, v, f2, del = 0) => {
      const s = this.AC.createOscillator(), g = this.AC.createGain();
      s.type = ty;
      s.frequency.setValueAtTime(f * pitch, now + del);
      s.frequency.exponentialRampToValueAtTime(Math.max(20, (f2 || f * 0.5) * pitch), now + del + d);
      g.gain.setValueAtTime(v * volumeScale, now + del);
      g.gain.exponentialRampToValueAtTime(0.001, now + del + d);
      s.connect(g).connect(this.AC.destination);
      s.start(now + del); s.stop(now + del + d + 0.01);
    };
    const n = (d, fr, v, q) => {
      const s = this.AC.createBufferSource(), f = this.AC.createBiquadFilter(), g = this.AC.createGain();
      s.buffer = this.NB; f.type = 'bandpass'; f.frequency.value = fr * pitch; f.Q.value = q;
      g.gain.setValueAtTime(v * volumeScale, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + d);
      s.connect(f).connect(g).connect(this.AC.destination);
      s.start(now); s.stop(now + d + 0.01);
    };

    if (k === 'swing') { n(0.11, 2100, 0.16, 1.2); o(460, 0.08, 'triangle', 0.05, 180); }
    if (k === 'airSwing') { n(0.10, 2400, 0.14, 1.4); o(540, 0.07, 'triangle', 0.05, 240); }
    if (k === 'hit') { o(125, 0.16, 'sine', 0.55, 40); n(0.09, 950, 0.28, 0.7); }
    if (k === 'crit') { o(88, 0.32, 'sine', 0.8, 28); n(0.22, 680, 0.42, 0.6); }
    if (k === 'clang') { o(1960, 0.38, 'triangle', 0.24, 1650); o(2840, 0.32, 'sine', 0.14, 2400); n(0.08, 3900, 0.25, 2.2); }
    if (k === 'guard') { o(420, 0.12, 'triangle', 0.15, 180); n(0.06, 1400, 0.14, 1.5); }
    if (k === 'parryFail') { o(240, 0.09, 'triangle', 0.1, 140); }
    if (k === 'dash') { n(0.15, 840, 0.16, 0.7); o(250, 0.09, 'sine', 0.05, 95); }
    if (k === 'step') { n(0.04, 340, 0.05, 1.1); }
    if (k === 'land') { o(76, 0.09, 'sine', 0.26, 38); }
    if (k === 'hurt') { o(155, 0.24, 'sawtooth', 0.22, 55); n(0.12, 480, 0.25, 0.6); }
    if (k === 'heal') { o(440, 0.16, 'sine', 0.11, 660); o(660, 0.22, 'sine', 0.09, 880, 0.07); }
    if (k === 'fervor') { o(220, 0.28, 'sawtooth', 0.12, 440); n(0.18, 1200, 0.18, 1.0); }
    if (k === 'unlock') { o(180, 0.5, 'triangle', 0.3, 90); o(360, 0.6, 'sine', 0.2, 540, 0.12); }
  }
}
