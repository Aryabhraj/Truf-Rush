// Three.js scene: instanced tiles (territory), instanced trails, player blobs, particles.
import * as THREE from 'three';
import { buildAvatar, animate } from './avatar.js';
const THEMES = { meadow: { bg: 0x9fe3ff, a: '#bfe3a6', b: '#b3da98' }, arena: { bg: 0x15122e, a: '#2b2756', b: '#332e63' }, mega: { bg: 0xffc9e3, a: '#fff3f8', b: '#ffe2ef' } };
const MAXT = 4000, D = new THREE.Object3D(), WHITE = new THREE.Color('#fff');

export class Renderer {
  constructor(cv, low) {
    this.gl = new THREE.WebGLRenderer({ canvas: cv, antialias: !low, powerPreference: 'high-performance' });
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(50, 1, .5, 400);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 2.2));
    const d = new THREE.DirectionalLight(0xffffff, 1.5); d.position.set(10, 20, 8); this.scene.add(d);
    this.players = new Map(); this.parts = []; this.meta = {}; this.cols = {}; this.me = 0;
    this.cp = new THREE.Vector3(30, 0, 30); this.tc = new THREE.Color(); this.low = low;
    this.sph = new THREE.SphereGeometry(.42, 16, 12);
    this.ring = new THREE.RingGeometry(.55, .75, 24).rotateX(-Math.PI / 2);
    this.pgeo = new THREE.SphereGeometry(.12, 6, 6);
    addEventListener('resize', () => this.resize()); this.setLow(low); this.init(60, 'meadow');
  }
  setLow(l) { this.low = l; this.gl.setPixelRatio(l ? 1 : Math.min(devicePixelRatio, 1.75)); this.resize(); }
  resize() {
    const w = innerWidth, h = innerHeight; this.gl.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.camH = w / h < 1 ? 19 : 13;
  }
  init(size, map) {
    for (const o of [this.tiles, this.trails, this.slab]) if (o) { this.scene.remove(o); o.geometry.dispose(); }
    for (const p of this.players.values()) this.scene.remove(p.g); this.players.clear();
    this.size = size; this.grid = null; const T = this.theme = THEMES[map];
    this.scene.background = new THREE.Color(T.bg); this.scene.fog = new THREE.Fog(T.bg, 28, 60);
    this.slab = new THREE.Mesh(new THREE.BoxGeometry(size + 2, 1, size + 2), new THREE.MeshLambertMaterial({ color: new THREE.Color(T.bg).multiplyScalar(.45) }));
    this.slab.position.set(size / 2, -.9, size / 2); this.scene.add(this.slab);
    this.tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(.94, 1, .94), new THREE.MeshLambertMaterial(), size * size);
    this.trails = new THREE.InstancedMesh(new THREE.BoxGeometry(.7, .3, .7), new THREE.MeshLambertMaterial({ emissive: 0x333333 }), MAXT);
    this.trails.count = 0; this.trails.frustumCulled = this.tiles.frustumCulled = false;
    this.scene.add(this.tiles, this.trails); this.paint();
  }
  col(s) { return this.cols[s] || (this.cols[s] = new THREE.Color((this.meta[s] || {}).c || '#ffffff')); }
  setMeta(m) { this.meta = m; this.cols = {}; for (const p of this.players.values()) this.scene.remove(p.g); this.players.clear(); if (this.tiles) this.paint(); }
  cell(i) {
    const s = this.size, g = this.grid, x = i % s, y = (i / s) | 0, o = g ? g[i] : 0; let h = .3, c;
    if (o) {
      const b = (x > 0 && g[i - 1] !== o) || (x < s - 1 && g[i + 1] !== o) || (y > 0 && g[i - s] !== o) || (y < s - 1 && g[i + s] !== o);
      c = this.tc.copy(this.col(o)); if (b) { c.lerp(WHITE, .4); h = .8; } else h = .5;
    } else c = this.tc.set((x + y) & 1 ? this.theme.a : this.theme.b);
    D.position.set(x + .5, h / 2 - .3, y + .5); D.scale.set(1, h, 1); D.updateMatrix();
    this.tiles.setMatrixAt(i, D.matrix); this.tiles.setColorAt(i, c);
  }
  flush() { this.tiles.instanceMatrix.needsUpdate = true; if (this.tiles.instanceColor) this.tiles.instanceColor.needsUpdate = true; }
  paint() { for (let i = 0; i < this.size * this.size; i++) this.cell(i); this.flush(); }
  setGrid(n) {
    const o = this.grid; this.grid = n; if (!this.tiles) return;
    if (!o || o.length !== n.length) return this.paint();
    const s = this.size, set = new Set();
    for (let i = 0; i < n.length; i++) if (n[i] !== o[i]) {
      set.add(i); if (i % s) set.add(i - 1); if (i % s < s - 1) set.add(i + 1); if (i >= s) set.add(i - s); if (i < n.length - s) set.add(i + s);
    }
    if (set.size) { set.forEach(i => this.cell(i)); this.flush(); }
  }
  mk(slot) {
    const m = this.meta[slot]; if (!m) return null;
    const col = this.col(slot), g = new THREE.Group();
    const body = buildAvatar(m.a, col);
    const ring = new THREE.Mesh(this.ring, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .7 }));
    ring.position.y = .02;
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
    const x = cv.getContext('2d'); x.font = 'bold 34px sans-serif'; x.textAlign = 'center'; x.lineWidth = 6; x.strokeStyle = '#000'; x.fillStyle = '#fff';
    x.strokeText(m.n, 128, 44); x.fillText(m.n, 128, 44);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false }));
    sp.scale.set(3, .75, 1); sp.position.y = 2.1;
    g.add(body, ring, sp); this.scene.add(g);
    const p = { g, body, slot, tx: 0, ty: 0, alive: true, first: true, dir: 0, yaw: 0 }; this.players.set(slot, p); return p;
  }
  setState(st, me) {
    this.me = me; const s = this.size, seen = new Set(); let n = 0;
    for (const [slot, x, y, dir, alive, tr] of st.p) {
      seen.add(slot); const p = this.players.get(slot) || this.mk(slot); if (!p) continue;
      p.tx = x; p.ty = y; p.alive = !!alive; p.dir = dir;
      if (p.first || Math.abs(p.g.position.x - x) > 4 || Math.abs(p.g.position.z - y) > 4) { p.g.position.set(x, 0, y); p.first = false; }
      const c = this.tc.copy(this.col(slot)).lerp(WHITE, .15);
      for (const i of tr) {
        if (n >= MAXT) break;
        D.position.set((i % s) + .5, .15, ((i / s) | 0) + .5); D.scale.set(1, 1, 1); D.updateMatrix();
        this.trails.setMatrixAt(n, D.matrix); this.trails.setColorAt(n, c); n++;
      }
    }
    this.trails.count = n; this.trails.instanceMatrix.needsUpdate = true; if (this.trails.instanceColor) this.trails.instanceColor.needsUpdate = true;
    for (const [slot, p] of this.players) if (!seen.has(slot)) { this.scene.remove(p.g); this.players.delete(slot); }
  }
  burst(x, y, color) {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(this.pgeo, mat), a = Math.random() * 6.28, v = 2 + Math.random() * 4;
      m.position.set(x, .6, y); this.scene.add(m);
      this.parts.push({ m, vx: Math.cos(a) * v, vy: 4 + Math.random() * 4, vz: Math.sin(a) * v, life: .8 });
    }
  }
  frame(dt) {
    const t = performance.now() / 1000, k = Math.min(1, dt * 14);
    for (const p of this.players.values()) {
      const mine = p.slot === this.me && this.pred && this.pred.ready;
      if (mine) p.g.position.set(this.pred.x, 0, this.pred.y);
      else { p.g.position.x += (p.tx - p.g.position.x) * k; p.g.position.z += (p.ty - p.g.position.z) * k; }
      const want = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][mine ? this.pred.dir : p.dir] || 0; let df = want - p.yaw; df = Math.atan2(Math.sin(df), Math.cos(df));
      p.yaw += df * Math.min(1, dt * 16); p.body.rotation.y = p.yaw;
      p.g.visible = p.alive; p.body.position.y = Math.abs(Math.sin(t * 13 + p.slot)) * .06; animate(p.body, t + p.slot);
    }
    const m = this.players.get(this.me); if (m) this.cp.lerp(m.g.position, Math.min(1, dt * 9));
    this.cam.position.set(this.cp.x, this.camH, this.cp.z + this.camH * .72); this.cam.lookAt(this.cp.x, 0, this.cp.z);
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i]; p.life -= dt; p.vy -= 15 * dt;
      p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; p.m.scale.setScalar(Math.max(.01, p.life));
      if (p.life <= 0) { this.scene.remove(p.m); this.parts.splice(i, 1); }
    }
    this.gl.render(this.scene, this.cam);
  }
}
