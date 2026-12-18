// UI, input, networking and game loop glue.
import { Renderer } from './renderer.js';
import { Sound } from './audio.js';
const $ = id => document.getElementById(id);
const PAL = ['#ff4d6d','#4dabff','#ffd24d','#4dff9e','#b84dff','#ff8f4d','#4dfff0','#ff4de1','#a6ff4d','#ffffff'];
const PRICE = [0, 0, 40, 40, 80, 80, 150, 150, 250, 400];
const S = Object.assign({ coins: 0, owned: [0, 1], skin: 0, name: '', sound: true, music: false, low: /Android|iPhone|iPad/i.test(navigator.userAgent) }, JSON.parse(localStorage.getItem('turf') || '{}'));
const save = () => { try { localStorage.setItem('turf', JSON.stringify(S)); } catch (e) {} };
const snd = new Sound(), sock = io(), r = new Renderer($('c'), S.low);
let map = 'meadow', mode = 'classic', me = 0, playing = false, paused = false, curDir = -1, meta = {};

// ---------- menu ----------
$('name').value = S.name;
$('optSound').checked = S.sound; $('optMusic').checked = S.music; $('optLow').checked = S.low;
function group(id, fn) { $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; [...$(id).children].forEach(x => x.classList.remove('on')); b.classList.add('on'); fn(b.dataset.v); }; }
group('maps', v => { map = v; r.init(r.size, v); }); group('modes', v => mode = v);
function skins() {
  $('skins').innerHTML = '';
  PAL.forEach((c, i) => {
    const b = document.createElement('button'), own = S.owned.includes(i);
    b.className = 'skin' + (S.skin === i ? ' on' : ''); b.style.setProperty('--c', c); b.textContent = own ? '' : PRICE[i]; b.title = own ? 'Use skin' : 'Buy for ' + PRICE[i] + ' coins';
    b.onclick = () => { if (!own) { if (S.coins < PRICE[i]) return snd.play('no'); S.coins -= PRICE[i]; S.owned.push(i); snd.play('coin'); } S.skin = i; save(); skins(); };
    $('skins').append(b);
  });
  $('coinsMenu').textContent = 'Coins: ' + S.coins; $('coinsHud').textContent = S.coins;
}
skins();
const apply = () => { S.sound = snd.sfx = $('optSound').checked; S.music = $('optMusic').checked; S.low = $('optLow').checked; r.setLow(S.low); if (playing) snd.music(S.music); save(); };
['optSound', 'optMusic', 'optLow'].forEach(i => $(i).onchange = apply); snd.sfx = S.sound;

function play() {
  S.name = $('name').value.trim() || 'Player'; save(); snd.ensure();
  sock.emit('join', { name: S.name, map, mode, color: PAL[S.skin] });
}
function show(id, on) { $(id).classList.toggle('hidden', !on); }
function toMenu() { sock.emit('leave'); playing = paused = false; ['hud', 'pause', 'over', 'victory'].forEach(i => show(i, false)); show('menu', true); snd.music(false); skins(); }
$('playBtn').onclick = play; $('restartBtn').onclick = play; $('retryBtn').onclick = () => { sock.emit('respawn'); show('over', false); };
['quitBtn', 'overQuit', 'vicQuit'].forEach(i => $(i).onclick = toMenu);

// ---------- pause / mute ----------
function pause(v) { if (!playing) return; paused = v; sock.emit('pause', v); show('pause', v); }
$('pauseBtn').onclick = () => pause(true); $('resumeBtn').onclick = () => pause(false);
$('muteBtn').onclick = () => { const m = snd.sfx; snd.sfx = !m; snd.music(!m && S.music); $('muteBtn').textContent = m ? 'Unmute' : 'Mute'; };

// ---------- input ----------
const KEYS = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
function steer(d) { if (playing && !paused && d !== curDir) { curDir = d; sock.emit('dir', d); } }
addEventListener('keydown', e => {
  if (e.code in KEYS && document.activeElement.id !== 'name') { steer(KEYS[e.code]); e.preventDefault(); }
  if (e.code === 'Escape' || e.code === 'KeyP') pause(!paused);
});
let t0 = null; const joy = $('joy'), cv = $('c');
cv.addEventListener('touchstart', e => { const t = e.touches[0]; t0 = { x: t.clientX, y: t.clientY }; joy.style.left = t0.x + 'px'; joy.style.top = t0.y + 'px'; if (playing) show('joy', true); }, { passive: true });
cv.addEventListener('touchmove', e => {
  if (!t0) return; const t = e.touches[0], dx = t.clientX - t0.x, dy = t.clientY - t0.y;
  if (Math.hypot(dx, dy) > 22) { steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0)); t0 = { x: t.clientX, y: t.clientY }; joy.style.left = t0.x + 'px'; joy.style.top = t0.y + 'px'; }
}, { passive: true });
cv.addEventListener('touchend', () => { t0 = null; show('joy', false); });

// ---------- network ----------
const fmt = t => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
sock.on('init', o => {
  me = o.slot; r.init(o.size, o.map); curDir = -1; playing = true; paused = false;
  ['menu', 'pause', 'over', 'victory'].forEach(i => show(i, false)); show('hud', true); snd.music(S.music);
});
sock.on('meta', m => { meta = {}; m.forEach(([s, n, c]) => meta[s] = { n, c }); r.setMeta(meta); });
sock.on('g', b => r.setGrid(new Uint8Array(b)));
sock.on('s', s => { r.setState(s, me); $('timer').textContent = s.t < 0 ? 'Endless' : fmt(s.t); });
sock.on('lb', l => {
  const mine = l.find(x => x[0] === me); if (mine) { $('pct').textContent = mine[1].toFixed(1) + '%'; $('kills').textContent = mine[2]; }
  $('lb').innerHTML = l.slice(0, 6).map(([s, p], i) => { const m = meta[s] || { n: '?', c: '#fff' };
    return `<div class="${s === me ? 'me' : ''}"><i style="background:${m.c}"></i><span>${i + 1}. ${m.n}</span><b>${p.toFixed(1)}%</b></div>`; }).join('');
});
sock.on('fx', f => { if (f.k === 'die') { r.burst(f.x, f.y, f.c); snd.play('pop'); } });
sock.on('cap', () => snd.play('cap'));
sock.on('coins', n => { S.coins += n; save(); $('coinsHud').textContent = S.coins; });
sock.on('dead', o => {
  curDir = -1; snd.play('lose');
  $('overMsg').textContent = (o.by ? 'Cut by ' + o.by + '. ' : 'You hit your own trail. ') + 'Territory: ' + o.pct.toFixed(1) + '%, kills: ' + o.kills;
  setTimeout(() => { if (playing) show('over', true); }, 700);
});
sock.on('end', o => {
  const win = o.rank[0][0] === me; snd.play(win ? 'win' : 'lose'); show('over', false);
  $('vicTitle').textContent = win ? 'Victory! You own the arena' : 'Round over';
  $('vicList').innerHTML = o.rank.slice(0, 6).map(([s, n, p]) => `<li style="${s === me ? 'color:#ffd24d;font-weight:700' : ''}">${n}<b>${p.toFixed(1)}%</b></li>`).join('');
  show('victory', true);
});
sock.on('round', () => { curDir = -1; show('victory', false); show('over', false); });

// ---------- loop ----------
let last = performance.now();
(function loop(n) { const dt = Math.min(.05, (n - last) / 1000); last = n; r.frame(dt); requestAnimationFrame(loop); })(last);
