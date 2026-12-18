// Client-side prediction: your own avatar reacts instantly to input, then is gently corrected by the server.
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], SPEED = 6.5, cl = (v, a, b) => Math.min(b, Math.max(a, v));
export class Predictor {
  constructor() { this.on = false; this.ready = false; this.x = this.y = 0; this.dir = 0; this.lat = .06; this.pend = 0; }
  turn(d) { this.dir = d; this.pend = performance.now() + 700; }
  step(dt, size) {
    if (!this.on || !this.ready) return;
    this.x = cl(this.x + DX[this.dir] * SPEED * dt, 0, size - .01); this.y = cl(this.y + DY[this.dir] * SPEED * dt, 0, size - .01);
  }
  server(x, y, dir, alive, paused) {
    this.on = !!alive && !paused; if (!alive || paused) return;
    if (!this.ready || Math.hypot(x - this.x, y - this.y) > 3) { this.x = x; this.y = y; this.dir = dir; this.ready = true; return; }
    if (performance.now() >= this.pend) this.dir = dir; else if (dir !== this.dir) return; // turn still in flight
    const L = SPEED * this.lat; // server position is ~latency old, so aim slightly ahead
    this.x += (x + DX[dir] * L - this.x) * .15; this.y += (y + DY[dir] * L - this.y) * .15;
  }
}
