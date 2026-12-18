// Authoritative game room: grid ownership, trails, capture (flood fill), bots, rounds.
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0]; // 0=up 1=right 2=down 3=left
const PAL = ['#ff4d6d','#4dabff','#ffd24d','#4dff9e','#b84dff','#ff8f4d','#4dfff0','#ff4de1','#a6ff4d','#ffffff'];
const MAPS = { meadow: { size: 60 }, arena: { size: 80 }, mega: { size: 100 } };
const MODES = { classic: 180, endless: 0 }; // seconds (0 = no limit)
const SPEED = 5, MIN_PLAYERS = 6, BOT_NAMES = ['Zip','Nova','Blitz','Pixel','Rex','Luna','Orbit','Kiwi','Jet','Mochi'];
let botId = 0;

class Room {
  constructor(io, map, mode, onEmpty) {
    this.io = io; this.key = map + ':' + mode; this.onEmpty = onEmpty;
    this.size = MAPS[map].size; this.limit = MODES[mode] * 1000;
    const n = this.size * this.size;
    this.grid = new Uint8Array(n); this.trail = new Uint8Array(n);
    this.bySlot = []; this.ended = false; this.dirty = true;
    this.start = Date.now(); this.last = Date.now(); this.lbAt = 0; this.gridAt = 0;
    this.timer = setInterval(() => this.tick(), 33);
  }
  all() { return this.bySlot.filter(Boolean); }
  humans() { return this.all().filter(p => !p.bot); }

  add(p) {
    let s = 1; while (this.bySlot[s]) s++;
    p.slot = s; this.bySlot[s] = p;
    const used = new Set(this.all().filter(q => q !== p).map(q => q.color));
    if (used.has(p.color)) p.color = PAL.find(c => !used.has(c)) || p.color;
    p.trail = []; p.kills = 0; p.alive = false; p.pct = 0;
    this.spawn(p); this.balance(); this.meta();
  }
  drop(p) { this.kill(p, null); this.bySlot[p.slot] = null; }
  remove(p) {
    this.drop(p);
    if (!this.humans().length) { clearInterval(this.timer); this.onEmpty(this.key); return; }
    this.balance(); this.meta();
  }
  balance() {
    const want = Math.max(0, MIN_PLAYERS - this.humans().length);
    const bots = this.all().filter(p => p.bot);
    while (bots.length > want) this.drop(bots.pop());
    while (bots.length < want) {
      const b = { bot: true, name: BOT_NAMES[botId++ % BOT_NAMES.length], color: PAL[(botId * 3) % PAL.length], av: { s: (Math.random() * 4) | 0, f: (Math.random() * 4) | 0, h: (Math.random() * 5) | 0 } };
      this.add2(b); bots.push(b);
    }
  }
  add2(b) { // add bot without re-balancing
    let s = 1; while (this.bySlot[s]) s++;
    b.slot = s; this.bySlot[s] = b;
    const used = new Set(this.all().filter(q => q !== b).map(q => q.color));
    if (used.has(b.color)) b.color = PAL.find(c => !used.has(c)) || b.color;
    b.trail = []; b.kills = 0; b.alive = false; b.pct = 0; b.ai = 0; b.run = 8;
    this.spawn(b);
  }
  meta() { this.io.to(this.key).emit('meta', this.all().map(p => [p.slot, p.name, p.color, p.av.s, p.av.f, p.av.h])); }

  areaFree(x, y) {
    const s = this.size;
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
      const k = (y + j) * s + x + i; if (this.grid[k] || this.trail[k]) return false;
    }
    return true;
  }
  spawn(p) {
    const s = this.size; let x = 5, y = 5;
    for (let t = 0; t < 80; t++) {
      x = (3 + Math.random() * (s - 6)) | 0; y = (3 + Math.random() * (s - 6)) | 0;
      if (this.areaFree(x, y)) break;
    }
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) this.grid[(y + j) * s + x + i] = p.slot;
    Object.assign(p, { x: x + .5, y: y + .5, cx: x, cy: y, hx: x, hy: y, dir: (Math.random() * 4) | 0, alive: true, trail: [], frozen: false, want: -1, wantAt: -1 });
    this.dirty = true;
  }
  freeOwn(p) { const g = this.grid; for (let i = 0; i < g.length; i++) if (g[i] === p.slot) g[i] = 0; this.dirty = true; }
  reward(p, n) { if (!p.bot) p.sock.emit('coins', n); }

  kill(p, killer) {
    if (!p.alive) return;
    p.alive = false; p.deadAt = Date.now();
    for (const i of p.trail) this.trail[i] = 0;
    p.trail = []; this.freeOwn(p);
    if (killer && killer !== p) { killer.kills++; this.reward(killer, 25); }
    if (!p.bot) p.sock.emit('dead', { by: killer && killer !== p ? killer.name : null, pct: p.pct, kills: p.kills });
    this.io.to(this.key).emit('fx', { k: 'die', x: p.x, y: p.y, c: p.color });
  }

  enter(p, i) {
    const t = this.trail[i];
    if (t) {
      const v = this.bySlot[t];
      if (!v) this.trail[i] = 0;
      else if (v === p) return this.kill(p, null);   // hit own trail
      else this.kill(v, p);                          // cut someone's trail
    }
    if (this.grid[i] === p.slot) { if (p.trail.length) this.capture(p); }
    else { this.trail[i] = p.slot; p.trail.push(i); }
  }

  capture(p) {
    const s = this.size, n = s * s, g = this.grid, me = p.slot;
    let gain = p.trail.length;
    for (const i of p.trail) { g[i] = me; this.trail[i] = 0; }
    p.trail = [];
    // flood fill from the border through cells not owned by p; unreached cells are enclosed
    const seen = new Uint8Array(n), q = [];
    const push = i => { if (!seen[i] && g[i] !== me) { seen[i] = 1; q.push(i); } };
    for (let k = 0; k < s; k++) { push(k); push((s - 1) * s + k); push(k * s); push(k * s + s - 1); }
    for (let h = 0; h < q.length; h++) {
      const i = q[h], x = i % s;
      if (i >= s) push(i - s); if (i < n - s) push(i + s); if (x > 0) push(i - 1); if (x < s - 1) push(i + 1);
    }
    for (let i = 0; i < n; i++) if (!seen[i] && g[i] !== me) { g[i] = me; gain++; }
    this.dirty = true;
    if (!p.bot) { p.sock.emit('cap', gain); this.reward(p, Math.ceil(gain / 8)); }
  }

  move(p, dt) { this.advance(p, SPEED * dt); }
  advance(p, d) {
    const s = this.size; let guard = 0;
    while (d > 1e-7 && p.alive && guard++ < 20) {
      let st = Math.min(.4, d), turn = false;
      if (p.want >= 0) { // turns happen at the centre of a cell (the cell the player chose, if known)
        const pos = p.dir & 1 ? p.x : p.y, sg = p.dir === 1 || p.dir === 2 ? 1 : -1; let dc;
        if (p.wantAt >= 0) dc = Math.max(0, (p.wantAt + .5 - pos) * sg); else { dc = (Math.floor(pos) + .5 - pos) * sg; if (dc < -1e-6) dc += 1; }
        if (dc <= st) { st = Math.max(0, dc); turn = true; }
      }
      d -= st;
      p.x = Math.min(s - .5, Math.max(.5, p.x + DX[p.dir] * st));
      p.y = Math.min(s - .5, Math.max(.5, p.y + DY[p.dir] * st));
      if (turn) { p.dir = p.want; p.want = -1; p.wantAt = -1; }
      const cx = p.x | 0, cy = p.y | 0;
      if (cx !== p.cx || cy !== p.cy) { p.cx = cx; p.cy = cy; this.enter(p, cy * s + cx); }
    }
  }
  // Player input: turn to d at cell tc (along the current heading h). Network delay can make the server pass that
  // cell first, so we step back to it and continue in the new direction. This keeps client and server identical.
  steer(p, d, tc, h) {
    if (!p.alive || !(d >= 0 && d <= 3) || d === (p.dir + 2) % 4) return;
    if (d === p.dir) { p.want = -1; p.wantAt = -1; return; }
    p.want = d; p.wantAt = -1;
    if (h !== p.dir || !Number.isInteger(tc) || tc < 0 || tc >= this.size) return; // fallback: next cell centre
    const horiz = p.dir & 1, sg = p.dir === 1 || p.dir === 2 ? 1 : -1, s = this.size, g = this.grid;
    const dc = (tc + .5 - (horiz ? p.x : p.y)) * sg;
    if (dc > 6) return;
    if (dc >= -1e-6) { p.wantAt = tc; return; }   // not reached yet: turn exactly there
    if (-dc > 3) return;                           // too late to rewind
    const cur = horiz ? p.cx : p.cy, cells = [];
    for (let k = cur; k !== tc && cells.length < 8; k -= sg) cells.push(horiz ? p.cy * s + k : k * s + p.cx);
    let k = p.trail.length;
    for (const idx of cells) { if (k > 0 && p.trail[k - 1] === idx) k--; else if (g[idx] !== p.slot) return; }
    for (let j = p.trail.length - 1; j >= k; j--) this.trail[p.trail[j]] = 0;
    p.trail.length = k;
    if (horiz) { p.x = tc + .5; p.cx = tc; } else { p.y = tc + .5; p.cy = tc; }
    p.dir = d; p.want = -1; p.wantAt = -1;
    this.advance(p, -dc);
  }

  safe(p, d) {
    const s = this.size;
    for (let k = 1; k <= 3; k++) {
      const x = p.cx + DX[d] * k, y = p.cy + DY[d] * k;
      if (x < 0 || y < 0 || x >= s || y >= s) return false;
      if (this.trail[y * s + x] === p.slot) return false;
    }
    return true;
  }
  think(p, dt) { // simple bot AI: wander out, then head home
    p.ai -= dt; if (p.ai > 0) return; p.ai = .12 + Math.random() * .15; if (p.want >= 0) return;
    const s = this.size;
    if (this.grid[p.cy * s + p.cx] === p.slot && !p.trail.length) p.run = 5 + ((Math.random() * 16) | 0);
    const dirs = [0, 1, 2, 3].filter(d => d !== (p.dir + 2) % 4 && this.safe(p, d));
    if (!dirs.length) return;
    let pick = p.dir;
    if (p.trail.length > p.run) {
      let best = 1e9;
      for (const d of dirs) {
        const dist = Math.abs(p.cx + DX[d] - p.hx) + Math.abs(p.cy + DY[d] - p.hy);
        if (dist < best) { best = dist; pick = d; }
      }
    } else if (!dirs.includes(p.dir) || Math.random() < .15) pick = dirs[(Math.random() * dirs.length) | 0];
    p.want = pick !== p.dir ? pick : -1;
  }

  stats() {
    const c = new Array(40).fill(0), g = this.grid;
    for (let i = 0; i < g.length; i++) if (g[i]) c[g[i]]++;
    const tot = g.length;
    for (const p of this.all()) p.pct = Math.round(c[p.slot] / tot * 1000) / 10;
    return this.all().sort((a, b) => b.pct - a.pct);
  }
  finish() {
    const rank = this.stats().map(p => [p.slot, p.name, p.pct]);
    this.ended = true; this.endAt = Date.now() + 9000;
    const w = this.bySlot[rank[0][0]]; if (w && !w.bot) this.reward(w, 100);
    this.io.to(this.key).emit('end', { rank });
  }
  reset() {
    this.grid.fill(0); this.trail.fill(0); this.start = Date.now(); this.ended = false;
    for (const p of this.all()) { p.trail = []; p.kills = 0; this.spawn(p); }
    this.io.to(this.key).emit('round');
  }

  tick() {
    const now = Date.now(), dt = Math.min(.1, (now - this.last) / 1000); this.last = now;
    if (this.ended) { if (now > this.endAt) this.reset(); }
    else if (this.limit && now - this.start >= this.limit) this.finish();
    else for (const p of this.all()) {
      if (!p.alive) { if (p.bot && now - p.deadAt > 3000) this.spawn(p); continue; }
      if (p.frozen) continue;
      if (p.bot) this.think(p, dt);
      this.move(p, dt);
    }
    const t = this.limit ? (Math.max(0, this.limit - (now - this.start)) / 1000) | 0 : -1;
    this.io.to(this.key).volatile.emit('s', { t, p: this.all().map(p => [p.slot, +p.x.toFixed(2), +p.y.toFixed(2), p.dir, p.alive ? 1 : 0, p.trail]) });
    if (this.dirty && now - this.gridAt > 100) { this.dirty = false; this.gridAt = now; this.io.to(this.key).emit('g', Buffer.from(this.grid)); }
    if (now - this.lbAt > 500) { this.lbAt = now; this.io.to(this.key).emit('lb', this.stats().map(p => [p.slot, p.pct, p.kills])); }
  }
}
module.exports = { Room, MAPS, MODES, PAL, SPEED };
