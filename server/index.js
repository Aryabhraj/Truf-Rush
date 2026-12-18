const path = require('path'), http = require('http'), express = require('express');
const { Server } = require('socket.io');
const { Room, MAPS, MODES, PAL, SPEED } = require('./game');

const app = express();
app.use('/three', express.static(path.join(__dirname, '../node_modules/three/build')));
app.use(express.static(path.join(__dirname, '../public')));
app.get('/health', (q, s) => s.send('ok')); // for uptime pings
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 1e4 });
const rooms = new Map(); // one shared room per map+mode

io.on('connection', sock => {
  let room = null, pl = null, pt;
  const leave = () => { if (room && pl) { sock.leave(room.key); room.remove(pl); } room = pl = null; clearTimeout(pt); };

  sock.on('join', o => {
    leave(); o = o || {};
    const map = MAPS[o.map] ? o.map : 'meadow', mode = o.mode in MODES ? o.mode : 'classic', key = map + ':' + mode;
    room = rooms.get(key);
    if (!room) { room = new Room(io, map, mode, k => rooms.delete(k)); rooms.set(key, room); }
    const a = o.av || {}, cl = (v, n) => Math.min(n - 1, Math.max(0, v | 0));
    pl = { sock, bot: false, name: String(o.name || 'Player').replace(/[<>]/g, '').slice(0, 12) || 'Player', color: PAL[cl(a.c, PAL.length)], av: { s: cl(a.s, 4), f: cl(a.f, 4), h: cl(a.h, 5) } };
    sock.join(key); room.add(pl);
    sock.emit('init', { slot: pl.slot, size: room.size, map, mode, speed: SPEED });
    sock.emit('g', Buffer.from(room.grid));
  });
  let rn = 0, rw = Date.now();
  sock.on('dir', (d, tc, h) => {
    const now = Date.now(); if (now - rw > 1000) { rw = now; rn = 0; } if (++rn > 30) return; // rate limit
    if (!pl || !pl.alive || !(d >= 0 && d <= 3) || d === (pl.dir + 2) % 4) return;
    room.steer(pl, d | 0, tc, h);
  });
  sock.on('respawn', () => { if (pl && !pl.alive && !room.ended) room.spawn(pl); });
  sock.on('pause', v => { // auto-kick if left paused/backgrounded for 90s
    if (!pl) return; pl.frozen = !!v; clearTimeout(pt);
    if (v) pt = setTimeout(() => { sock.emit('kicked'); leave(); }, 90000);
  });
  sock.on('p', cb => typeof cb === 'function' && cb());
  sock.on('leave', leave);
  sock.on('disconnect', leave);
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => console.log('Turf Rush running on http://localhost:' + PORT));
