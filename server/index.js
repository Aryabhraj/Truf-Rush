const path = require('path'), http = require('http'), express = require('express');
const { Server } = require('socket.io');
const { Room, MAPS, MODES, PAL } = require('./game');

const app = express();
app.use('/three', express.static(path.join(__dirname, '../node_modules/three/build')));
app.use(express.static(path.join(__dirname, '../public')));
const server = http.createServer(app);
const io = new Server(server);
const rooms = new Map(); // one shared room per map+mode

io.on('connection', sock => {
  let room = null, pl = null;
  const leave = () => { if (room && pl) { sock.leave(room.key); room.remove(pl); } room = pl = null; };

  sock.on('join', o => {
    leave(); o = o || {};
    const map = MAPS[o.map] ? o.map : 'meadow', mode = o.mode in MODES ? o.mode : 'classic', key = map + ':' + mode;
    room = rooms.get(key);
    if (!room) { room = new Room(io, map, mode, k => rooms.delete(k)); rooms.set(key, room); }
    pl = { sock, bot: false, name: String(o.name || 'Player').replace(/[<>]/g, '').slice(0, 12) || 'Player', color: PAL.includes(o.color) ? o.color : PAL[0] };
    sock.join(key); room.add(pl);
    sock.emit('init', { slot: pl.slot, size: room.size, map, mode });
    sock.emit('g', Buffer.from(room.grid));
  });
  sock.on('dir', d => {
    if (!pl || !pl.alive || !(d >= 0 && d <= 3) || d === (pl.dir + 2) % 4) return;
    pl.dir = d | 0;
  });
  sock.on('respawn', () => { if (pl && !pl.alive && !room.ended) room.spawn(pl); });
  sock.on('pause', v => { if (pl) pl.frozen = !!v; });
  sock.on('leave', leave);
  sock.on('disconnect', leave);
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => console.log('Turf Rush running on http://localhost:' + PORT));
