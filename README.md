# Cat & Rats

A first multiplayer prototype: connect automatically to watch the shared 3D room, then tap or click the room to spawn a rat at that position. Names are optional. Hold the mouse button or a finger on the game area to move toward that point. Up to 10 players can join a room. Choose one of ten rat colors in the menu; changes appear to all players. The camera follows your rat, and the menu offers ten zoom levels (1 is closest, 10 is farthest). The name, color, zoom, and reconnection token are saved in the browser. Reconnect within two minutes to restore your rat, score, and puzzle progress; after that, start a new rat. Progress pauses while disconnected, and a rat being carried is released where it was. Restarting the game server clears saved sessions.

After solving the cage puzzle, hold the mouse button or touch the room to walk across the cage roof toward the pointer. The rat automatically jumps off at the edge and keeps following the pointer after landing. The cat only chases rats on the floor, not on the roof or in midair.

Use **Restart** in the ☰ menu to remove your rat and return to watching. Tap or click the room to start again. This clears your score and escape progress without affecting other players or your saved name. Your score gains 1139 points per second while free and loses 119 per second in the cage, down to zero. It pauses while being carried, on the cage, or jumping.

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
- [x] Show carried rats at the cat's mouth as it turns toward the cage.
- [x] Add cage escape puzzles: solve three questions to escape; each wrong answer adds one, up to ten. Then choose when to jump from the cage.
- [x] Add player scores that increase while free and decrease while caged, never below zero.
- [x] Restore a disconnected player's position and progress if they return within two minutes; otherwise start them fresh.
- [x] Add short relaxing activities for the cat when no rats are free: drink milk, sleep, warm by the fire, or wander. Resume chasing when a rat escapes.
- [ ] Improve the room and placeholder characters with a cartoon style and animations.
- [ ] Playtest and adjust movement, scoring, puzzle difficulty, and the player cap.
- [x] Reuse normal steering on the cage roof, automatically jump off its edge toward the pointer, and keep rats safe from the cat until they land.
