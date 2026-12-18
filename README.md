# Turf Rush 3D

Multiplayer territory-conquest game. Node.js + Socket.IO server (authoritative), Three.js client.

## Run
```bash
npm install
npm start          # http://localhost:3000
```
Phones on the same Wi-Fi: open `http://<your-computer-ip>:3000`. Host on Render/Railway/Fly (any Node host with WebSockets); it reads `PORT`.

## Controls
- PC: WASD / arrow keys, Esc or P to pause.
- Mobile: swipe anywhere (a floating joystick ring follows your thumb).

## How it plays
Leave your land to draw a trail, return to your land to claim everything enclosed. Touching any exposed trail (yours included) eliminates its owner. Highest territory % wins. Rooms are shared per map + mode and are filled with bots up to 6 players, so it is playable solo.

## Structure
- `server/game.js` – Room: movement, collisions, flood-fill capture, bots, rounds, leaderboard
- `server/index.js` – Express + Socket.IO, room matchmaking
- `public/js/renderer.js` – Three.js scene (instanced tiles/trails for mobile performance)
- `public/js/main.js` – UI, input, network; `public/js/audio.js` – synthesized SFX and music
- Maps: Meadow 60², Neon Arena 80², Candy Mega 100². Modes: Classic 3:00, Endless.

## Notes
- Coins and unlocked skins are stored in the browser (localStorage), so they are not cheat-proof; move them to a database for real competition.
- Pausing freezes only your character; the room keeps running.
- Tuning: `SPEED`, `MIN_PLAYERS`, `MAPS`, `MODES` at the top of `server/game.js`.
