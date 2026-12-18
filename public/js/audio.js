// Tiny WebAudio synth: sound effects + looping background music (no asset files).
export class Sound {
  constructor() { this.ctx = null; this.sfx = true; this.mus = false; this.timer = null; this.step = 0; }
  ensure() {
    if (!this.ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return false; this.ctx = new A(); }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }
  tone(f, d, type = 'sine', v = .12, at = 0) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + .02);
  }
  play(n) {
    if (!this.sfx || !this.ensure()) return;
    const S = { cap: [523, 659, 784, 1047], coin: [988, 1319], pop: [300, 200, 120], win: [523, 659, 784, 1047, 784, 1047], lose: [300, 250, 200, 150], no: [150, 120] }[n] || [440];
    S.forEach((f, i) => this.tone(f, .14, n === 'pop' || n === 'lose' ? 'sawtooth' : 'triangle', .1, i * .08));
  }
  music(on) {
    this.mus = on; clearInterval(this.timer); this.timer = null;
    if (!on || !this.ensure()) return;
    const bass = [110, 110, 165, 147], arp = [440, 523, 659, 523, 587, 698, 880, 698];
    this.timer = setInterval(() => {
      const s = this.step++;
      if (s % 4 === 0) this.tone(bass[(s >> 2) % 4], .4, 'square', .035);
      this.tone(arp[s % 8], .18, 'triangle', .03);
    }, 230);
  }
}
