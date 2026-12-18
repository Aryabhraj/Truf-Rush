// Full-body avatar (head, torso, arms, legs) shared by the game and the menu preview. a = {s: body, f: face, h: hat}
import * as THREE from 'three';
const mat = (c, e = 0) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: e });
const W = new THREE.MeshBasicMaterial({ color: 0xffffff }), K = new THREE.MeshBasicMaterial({ color: 0x111111 });
const P = [[.3, .17, .4, .4, 0], [.28, .19, .42, .4, 1], [.25, .15, .46, .58, 0], [.36, .24, .4, .26, 0]]; // headR, torsoHalfW, torsoH, legLen, boxy
export function buildAvatar(a, color) {
  a = a || {}; const [r, w, T, L, bx] = P[a.s | 0] || P[0], g = new THREE.Group();
  const shirt = mat(color, .25), pants = mat('#2d2a5a'), skin = mat('#ffd9b3');
  const M = (geo, m, x, y, z, p = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; };
  const limb = (len, wd) => bx ? new THREE.BoxGeometry(wd * 2, len, wd * 2) : new THREE.CapsuleGeometry(wd, Math.max(.02, len - wd * 2), 4, 8);
  M(bx ? new THREE.BoxGeometry(w * 2, T, w * 1.4) : new THREE.CapsuleGeometry(w * .85, Math.max(.02, T - w * 1.7), 4, 10), shirt, 0, L + T / 2, 0);
  const legs = [], arms = [];
  for (const sx of [-1, 1]) {
    const lp = new THREE.Group(); lp.position.set(sx * w * .5, L, 0); g.add(lp);
    M(limb(L, .075), pants, 0, -L / 2, 0, lp); M(new THREE.SphereGeometry(.09, 8, 6), K, 0, -L + .03, .04, lp); legs.push(lp);
    const ap = new THREE.Group(); ap.position.set(sx * (w + .07), L + T - .07, 0); g.add(ap); const al = T * .85;
    M(limb(al, .06), shirt, 0, -al / 2, 0, ap); M(new THREE.SphereGeometry(.075, 8, 6), skin, 0, -al, 0, ap); arms.push(ap);
  }
  g.userData.limbs = [arms[0], arms[1], legs[0], legs[1]];
  const hy = L + T + r * .9;
  M(bx ? new THREE.BoxGeometry(r * 2, r * 2, r * 2) : new THREE.SphereGeometry(r, 16, 12), skin, 0, hy, 0);
  const fz = bx ? r : r * .88, f = a.f | 0;
  const eye = (x, rr) => { M(new THREE.SphereGeometry(rr, 8, 8), W, x, hy + r * .1, fz); M(new THREE.SphereGeometry(rr * .55, 8, 8), K, x, hy + r * .1, fz + rr * .7); };
  if (f === 1) M(new THREE.BoxGeometry(r * 1.5, r * .38, .1), K, 0, hy + r * .12, fz + .03);
  else if (f === 3) { eye(-r * .42, r * .3); eye(r * .42, r * .3); } else { eye(-r * .4, r * .22); eye(r * .4, r * .22); }
  if (f === 2) for (const sx of [-1, 1]) M(new THREE.BoxGeometry(r * .5, .05, .05), K, sx * r * .4, hy + r * .5, fz + .04).rotation.z = sx * .5;
  const h = a.h | 0, hat = new THREE.Group(); hat.position.y = hy + r - .03; hat.scale.setScalar(r / .35); g.add(hat);
  if (h === 1) { hat.add(new THREE.Mesh(new THREE.SphereGeometry(.34, 12, 8, 0, 6.283, 0, 1.571), mat('#ff3b3b', .2))); M(new THREE.BoxGeometry(.4, .04, .3), mat('#ff3b3b', .2), 0, .01, .3, hat); }
  if (h === 2) M(new THREE.CylinderGeometry(.3, .22, .26, 5), mat('#ffd24d', .5), 0, .12, 0, hat);
  if (h === 3) for (const x of [-1, 1]) { const c = M(new THREE.ConeGeometry(.09, .35, 8), mat('#eeeeee', .2), x * .26, .12, 0, hat); c.rotation.z = -x * .4; }
  if (h === 4) { M(new THREE.CylinderGeometry(.02, .02, .4, 6), mat('#cccccc'), 0, .2, 0, hat); M(new THREE.SphereGeometry(.07, 8, 8), mat('#ff3b3b', .6), 0, .42, 0, hat); }
  return g;
}
export function animate(g, t) { // running swing for arms and legs
  const l = g.userData.limbs; if (!l) return; const s = Math.sin(t * 13) * .9;
  l[0].rotation.x = s; l[1].rotation.x = -s; l[2].rotation.x = -s; l[3].rotation.x = s;
}
export class AvatarPreview {
  constructor(cv) {
    this.r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true }); this.r.setPixelRatio(Math.min(devicePixelRatio, 2)); this.r.setSize(220, 220, false);
    this.s = new THREE.Scene(); this.c = new THREE.PerspectiveCamera(35, 1, .1, 20); this.c.position.set(0, .85, 4.4); this.c.lookAt(0, .68, 0);
    this.s.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 2.4)); const d = new THREE.DirectionalLight(0xffffff, 1.5); d.position.set(2, 4, 3); this.s.add(d);
    this.on = false; this.m = null;
  }
  set(a, color) { if (this.m) this.s.remove(this.m); this.m = buildAvatar(a, color); this.s.add(this.m); }
  start() { if (this.on) return; this.on = true; const l = t => { if (!this.on) return; if (this.m) { this.m.rotation.y = Math.sin(t / 900) * .9; animate(this.m, t / 1000 * .5); } this.r.render(this.s, this.c); requestAnimationFrame(l); }; requestAnimationFrame(l); }
  stop() { this.on = false; }
}
