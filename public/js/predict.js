// Client-side prediction (mirrors the server): turns are queued and happen at the centre of a cell.
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], SPEED = 6.5, cl = (v, a, b) => Math.min(b, Math.max(a, v));
export class Predictor {
  constructor() { this.on = false; this.ready = false; this.x = this.y = 0; this.dir = 0; this.want = -1; this.lat = .06; this.pend = 0; }
  turn(d) { this.want = d === this.dir ? -1 : d; this.pend = performance.now() + 800; }
  step(dt, size) {
    if (!this.on || !this.ready) return;
    let d = SPEED * dt, guard = 0;
    while (d > 1e-7 && guard++ < 20) {
      let st = Math.min(.4, d), turn = false;
      if (this.want >= 0) {
        const pos = this.dir & 1 ? this.x : this.y, sg = this.dir === 1 || this.dir === 2 ? 1 : -1;
        let dc = (Math.floor(pos) + .5 - pos) * sg; if (dc < -1e-6) dc += 1;
        if (dc <= st) { st = Math.max(0, dc); turn = true; }
      }
      d -= st;
      this.x = cl(this.x + DX[this.dir] * st, .5, size - .5); this.y = cl(this.y + DY[this.dir] * st, .5, size - .5);
      if (turn) { this.dir = this.want; this.want = -1; }
    }
  }
  server(x, y, dir, alive, paused) {
    this.on = !!alive && !paused; if (!alive || paused) return;
    if (!this.ready || Math.hypot(x - this.x, y - this.y) > 3) { Object.assign(this, { x, y, dir, want: -1, ready: true }); return; }
    if (performance.now() >= this.pend) { this.dir = dir; this.want = -1; } else if (dir !== this.dir) return;
    const L = SPEED * this.lat;
    this.x += (x + DX[dir] * L - this.x) * .15; this.y += (y + DY[dir] * L - this.y) * .15;
  }
}
