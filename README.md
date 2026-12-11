# Cat & Rats

A first multiplayer prototype: connect automatically to watch the shared 3D room, then tap or click the room to spawn a rat at that position. Names are optional. Hold the mouse button or a finger on the game area to move toward that point. Up to 10 players can join a room. The name is saved in the browser. Currently, refreshing starts a new rat; restoring progress after reconnecting is planned.

## Run locally

Requires Node.js 22 or newer.

```sh
npm install
npm run dev
```

Open the Vite network address printed in the terminal on each device on the same LAN. Allow ports 5173 and 2567 through the host firewall if needed. The development server is intended for a trusted local network, not public deployment.

## Plan

- [x] Set up the browser project with TypeScript, Vite, Three.js, and Colyseus.
- [x] Create a basic 3D room with placeholder rats and a top-down camera.
- [x] Add LAN multiplayer rooms for up to 10 players, with browser-saved names.
- [x] Add mouse and touch steering toward the pointer, with acceleration and deceleration.
- [x] Playtest multiplayer with two players on desktop and mobile over a local network.
- [x] Add a placeholder cage and an AI cat that chases free rats, carries them, and returns them to the cage.
- [ ] Improve the carrying animation so the cat visibly holds the rat in its mouth.
- [ ] Add cage escape puzzles: solve three simple addition or subtraction questions to escape, with an animation after each answer. Until then, captured rats remain in the cage.
- [ ] Add player scores that increase while free and decrease while caged, never below zero.
- [ ] Restore a disconnected player's position and progress if they return within two minutes; otherwise start them fresh.
- [ ] Make the cat relax when all rats are caged and resume chasing when a rat escapes.
- [ ] Improve the room and placeholder characters with a cartoon style and animations.
- [ ] Playtest and adjust movement, scoring, puzzle difficulty, and the player cap.
