// Client-side prediction (mirrors the server). Turns are queued for a specific cell, and that cell is sent to the server.
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], cl = (v, a, b) => Math.min(b, Math.max(a, v));
export class Predictor {
  constructor() { this.on = false; this.ready = false; this.x = this.y = 0; this.dir = 0; this.want = -1; this.wantAt = -1; this.speed = 5; this.lat = .06; this.pend = 0; }
  turn(d) { // returns the cell index (along the heading) where the turn will happen, or -1 when cancelling
    if (d === this.dir) { this.want = -1; this.wantAt = -1; return -1; }
    const pos = this.dir & 1 ? this.x : this.y, sg = this.dir === 1 || this.dir === 2 ? 1 : -1;
    let c = Math.floor(pos) + .5; if ((c - pos) * sg < -1e-6) c += sg;
    this.want = d; this.wantAt = Math.floor(c); this.pend = performance.now() + 800; return this.wantAt;
  }
  step(dt, size) {
    if (!this.on || !this.ready) return;
    let d = this.speed * dt, guard = 0;
    while (d > 1e-7 && guard++ < 20) {
      let st = Math.min(.4, d), turn = false;
      if (this.want >= 0) {
        const pos = this.dir & 1 ? this.x : this.y, sg = this.dir === 1 || this.dir === 2 ? 1 : -1; let dc;
        if (this.wantAt >= 0) dc = Math.max(0, (this.wantAt + .5 - pos) * sg); else { dc = (Math.floor(pos) + .5 - pos) * sg; if (dc < -1e-6) dc += 1; }
        if (dc <= st) { st = Math.max(0, dc); turn = true; }
      }
      d -= st;
      this.x = cl(this.x + DX[this.dir] * st, .5, size - .5); this.y = cl(this.y + DY[this.dir] * st, .5, size - .5);
      if (turn) { this.dir = this.want; this.want = -1; this.wantAt = -1; }
    }
  }
  server(x, y, dir, alive, paused) {
    this.on = !!alive && !paused; if (!alive || paused) return;
    if (!this.ready || Math.hypot(x - this.x, y - this.y) > 3) { Object.assign(this, { x, y, dir, want: -1, wantAt: -1, ready: true }); return; }
    if (performance.now() >= this.pend) { this.dir = dir; this.want = -1; this.wantAt = -1; } else if (dir !== this.dir) return;
    const L = this.speed * this.lat;
    this.x += (x + DX[dir] * L - this.x) * .15; this.y += (y + DY[dir] * L - this.y) * .15;
  }
}
