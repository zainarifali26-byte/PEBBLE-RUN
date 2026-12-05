// All sound is synthesised with the Web Audio API: effects plus a small generative music loop.
// Nothing is downloaded, so the game sounds the same offline.

const CHORDS = [
  [220, 261.63, 329.63], // A minor
  [174.61, 220, 261.63], // F
  [261.63, 329.63, 392], // C
  [196, 246.94, 293.66], // G
];
const ARP = [0, 1, 2, 1, 2, 0, 1, 2];
const MELODY = [
  [659.25, 0, 783.99, 0, 880, 0, 783.99, 659.25],
  [698.46, 0, 659.25, 0, 523.25, 0, 0, 0],
  [783.99, 0, 659.25, 0, 783.99, 0, 1046.5, 0],
  [987.77, 0, 880, 0, 783.99, 0, 0, 0],
];

export class Sound {
  constructor(settings) {
    this.sfxOn = settings.sound;
    this.musicOn = settings.music;
    this.ctx = null;
    this.timer = null;
    this.bpm = 100;
    this.night = 0;
  }

  // Must run inside a user gesture (browsers block audio until then).
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 3;
    comp.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = this.hush ? 0 : 0.9;
    this.master.connect(comp);
    this.sfx = ctx.createGain();
    this.sfx.gain.value = this.sfxOn ? 0.55 : 0;
    this.sfx.connect(this.master);
    this.music = ctx.createGain();
    this.music.gain.value = 0;
    this.music.connect(this.master);
    const len = ctx.sampleRate;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  setSfx(on) {
    this.sfxOn = on;
    if (this.sfx) this.sfx.gain.setTargetAtTime(on ? 0.55 : 0, this.ctx.currentTime, 0.02);
  }

  setMusic(on) {
    this.musicOn = on;
    if (on) this.startMusic();
    else this.stopMusic();
  }

  /** Silences everything (during an ad, or when the platform mutes the game) without changing
   * the player's own sound and music settings. */
  setHush(on) {
    this.hush = on;
    if (this.master) this.master.gain.value = on ? 0 : 0.9;
  }
  suspend() {
    if (this.ctx && this.ctx.state === "running") this.ctx.suspend();
  }

  resume() {
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  }

  tone(freq, dur, o = {}) {
    if (!this.ctx || (!this.sfxOn && !o.dest)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + (o.when || 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type || "sine";
    osc.frequency.setValueAtTime(freq, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(o.slide, t + dur);
    const vol = o.vol ?? 0.3;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (o.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (o.lp) {
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.setValueAtTime(o.lp, t);
      if (o.lpEnd) f.frequency.exponentialRampToValueAtTime(o.lpEnd, t + dur);
      osc.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(o.dest || this.sfx);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  noise(dur, o = {}) {
    if (!this.ctx || (!this.sfxOn && !o.dest)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + (o.when || 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = o.hp ? "highpass" : "lowpass";
    f.frequency.value = o.hp || o.lp || 1200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(o.vol ?? 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(o.dest || this.sfx);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  jump(high) {
    const k = high ? 1.25 : 1;
    this.tone(360 * k, 0.15, { type: "triangle", slide: 760 * k, vol: 0.22 });
    this.tone(720 * k, 0.09, { vol: 0.06, when: 0.025 });
  }

  land() {
    this.noise(0.07, { lp: 500, vol: 0.12 });
  }

  gem(combo) {
    const k = Math.pow(1.0595, Math.min(combo, 12));
    this.tone(1318.5 * k, 0.09, { type: "triangle", vol: 0.13 });
    this.tone(1975.5 * k, 0.16, { type: "triangle", vol: 0.1, when: 0.05 });
  }

  power() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.16, { type: "triangle", vol: 0.13, when: i * 0.06 }));
  }

  shield() {
    this.noise(0.3, { hp: 2500, vol: 0.18 });
    this.tone(1200, 0.35, { type: "sine", slide: 300, vol: 0.14 });
  }

  hit() {
    this.noise(0.4, { lp: 900, vol: 0.32 });
    this.tone(260, 0.45, { type: "sawtooth", slide: 55, vol: 0.14, lp: 900 });
  }

  milestone() {
    [783.99, 987.77, 1174.66].forEach((f, i) => this.tone(f, 0.5, { type: "sine", vol: 0.1, when: i * 0.04 }));
  }

  best() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(f, 0.32, { type: "triangle", vol: 0.13, when: i * 0.09 }));
  }

  click() {
    this.tone(700, 0.05, { vol: 0.07 });
  }

  // Dragon roar with the fire: a low growl over a rush of noise.
  roar() {
    this.noise(0.9, { lp: 900, vol: 0.32 });
    this.noise(0.6, { hp: 1800, vol: 0.1, when: 0.05 });
    this.tone(150, 0.7, { type: "sawtooth", slide: 70, vol: 0.16, lp: 700, attack: 0.04 });
    this.tone(110, 0.6, { type: "square", slide: 55, vol: 0.06, lp: 400, attack: 0.05 });
  }

  burn() {
    this.noise(0.35, { lp: 1400, vol: 0.26 });
    this.tone(320, 0.25, { type: "triangle", slide: 90, vol: 0.1 });
  }

  near(mult) {
    this.noise(0.12, { hp: 3000, vol: 0.12 });
    this.tone(880 * Math.pow(1.0595, Math.min(mult, 6) * 2), 0.14, { type: "sine", vol: 0.1, when: 0.03 });
  }

  ready() {
    [659.25, 987.77, 1318.5].forEach((f, i) => this.tone(f, 0.22, { type: "triangle", vol: 0.12, when: i * 0.05 }));
  }

  deny() {
    this.tone(240, 0.12, { type: "triangle", slide: 170, vol: 0.12 });
  }

  whoosh() {
    this.noise(0.5, { hp: 900, vol: 0.14 });
    this.tone(300, 0.45, { type: "sine", slide: 900, vol: 0.06 });
  }

  // Generative music: chords + arpeggio + soft beat, scheduled slightly ahead of time.
  startMusic() {
    if (!this.ctx || !this.musicOn || this.timer) return;
    this.step = 0;
    this.next = this.ctx.currentTime + 0.1;
    this.music.gain.cancelScheduledValues(this.ctx.currentTime);
    this.music.gain.setTargetAtTime(0.2, this.ctx.currentTime, 0.4);
    this.timer = setInterval(() => this.schedule(), 30);
  }

  stopMusic() {
    if (!this.ctx) return;
    this.music.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
    clearInterval(this.timer);
    this.timer = null;
  }

  setPace(speedFactor, night) {
    this.bpm = 98 + speedFactor * 26;
    this.night = night;
  }

  schedule() {
    const spb = 60 / this.bpm / 2;
    while (this.next < this.ctx.currentTime + 0.15) {
      this.playStep(this.step, this.next - this.ctx.currentTime);
      this.next += spb;
      this.step++;
    }
  }

  playStep(i, when) {
    const s = i % 8;
    const bar = (i >> 3) % 4;
    const chord = CHORDS[bar];
    const dest = this.music;
    const cut = 2600 - this.night * 1300;
    if (s === 0 || s === 3 || s === 4) this.tone(chord[0] / 2, 0.32, { type: "sine", vol: 0.32, when, dest });
    if (s === 0 || s === 4) this.tone(110, 0.16, { type: "sine", slide: 40, vol: 0.42, when, dest });
    if (s % 2 === 1) this.noise(0.04, { hp: 7000, vol: 0.05, when, dest });
    this.tone(chord[ARP[s]] * 2, 0.28, { type: "triangle", vol: 0.075, when, dest, lp: cut, lpEnd: 500 });
    const melodyBar = (i >> 3) % 8;
    if (melodyBar >= 4) {
      const n = MELODY[bar][s];
      if (n) this.tone(n, 0.4, { type: "sine", vol: 0.06, when, dest, attack: 0.02 });
    }
  }
}
