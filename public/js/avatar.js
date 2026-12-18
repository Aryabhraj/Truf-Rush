// Avatar builder (shared by the game and the menu preview). a = {s: body, f: face, h: hat}
import * as THREE from 'three';
const mat = (c, e = 0) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: e });
const W = new THREE.MeshBasicMaterial({ color: 0xffffff }), K = new THREE.MeshBasicMaterial({ color: 0x111111 });
const TOP = [.45, .4, .47, .53];
export function buildAvatar(a, color) {
  a = a || {}; const s = a.s | 0, g = new THREE.Group(), body = mat(color, .25);
  const geo = [new THREE.SphereGeometry(.45, 16, 12), new THREE.BoxGeometry(.8, .8, .8), new THREE.ConeGeometry(.55, .95, 4).rotateY(Math.PI / 4), new THREE.CapsuleGeometry(.36, .35, 4, 10)][s] || new THREE.SphereGeometry(.45, 16, 12);
  g.add(new THREE.Mesh(geo, body));
  const fz = s === 2 ? .27 : .38, fy = s === 2 ? -.12 : .1, add = (m, x, y, z, rz = 0) => { m.position.set(x, y, z); m.rotation.z = rz; g.add(m); return m; };
  const eye = (x, r) => { add(new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), W), x, fy, fz); add(new THREE.Mesh(new THREE.SphereGeometry(r * .55, 8, 8), K), x, fy, fz + r * .75); };
  const f = a.f | 0;
  if (f === 1) add(new THREE.Mesh(new THREE.BoxGeometry(.56, .15, .1), K), 0, fy, fz + .05);
  else if (f === 3) { eye(-.17, .15); eye(.17, .15); }
  else { eye(-.16, .1); eye(.16, .1); }
  if (f === 2) { const b = () => new THREE.Mesh(new THREE.BoxGeometry(.22, .05, .05), K); add(b(), -.16, fy + .16, fz + .08, -.5); add(b(), .16, fy + .16, fz + .08, .5); }
  const h = a.h | 0, t = (TOP[s] || .45) - .03, hat = new THREE.Group(); hat.position.y = t; g.add(hat);
  if (h === 1) { const c = new THREE.Mesh(new THREE.SphereGeometry(.34, 12, 8, 0, 6.283, 0, 1.571), mat('#ff3b3b', .2)); const br = new THREE.Mesh(new THREE.BoxGeometry(.4, .04, .3), mat('#ff3b3b', .2)); br.position.set(0, .01, .3); hat.add(c, br); }
  if (h === 2) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.3, .22, .26, 5), mat('#ffd24d', .5)); c.position.y = .12; hat.add(c); }
  if (h === 3) for (const x of [-1, 1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(.09, .35, 8), mat('#eeeeee', .2)); c.position.set(x * .26, .12, 0); c.rotation.z = -x * .4; hat.add(c); }
  if (h === 4) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .4, 6), mat('#cccccc')); p.position.y = .2; const o = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 8), mat('#ff3b3b', .6)); o.position.y = .42; hat.add(p, o); }
  return g;
}
export class AvatarPreview {
  constructor(cv) {
    this.r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true }); this.r.setPixelRatio(Math.min(devicePixelRatio, 2)); this.r.setSize(220, 220, false);
    this.s = new THREE.Scene(); this.c = new THREE.PerspectiveCamera(35, 1, .1, 20); this.c.position.set(0, .9, 3.6); this.c.lookAt(0, .35, 0);
    this.s.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 2.4)); const d = new THREE.DirectionalLight(0xffffff, 1.5); d.position.set(2, 4, 3); this.s.add(d);
    this.on = false; this.m = null;
  }
  set(a, color) { if (this.m) this.s.remove(this.m); this.m = buildAvatar(a, color); this.s.add(this.m); }
  start() { if (this.on) return; this.on = true; const l = t => { if (!this.on) return; if (this.m) this.m.rotation.y = Math.sin(t / 900) * .9; this.r.render(this.s, this.c); requestAnimationFrame(l); }; requestAnimationFrame(l); }
  stop() { this.on = false; }
}
