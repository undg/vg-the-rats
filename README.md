# Cat & Rats

A multiplayer prototype: connect automatically and start as a rat on the cage roof. Names are optional. Hold the mouse button or a finger on the game area to move toward that point. Up to 10 players can join a room. Choose one of ten rat colors in the menu; changes appear to all players. The camera follows your rat, and the menu offers ten zoom levels (1 is closest, 10 is farthest). The name, color, zoom, and reconnection token are saved in the browser. Reconnect within two minutes to restore your rat, score, and puzzle progress; after that, start a new rat. Progress pauses while disconnected, and a rat being carried is released where it was. Restarting the game server clears saved sessions.

After solving the cage puzzle, hold the mouse button or touch the room to walk across the cage roof toward the pointer. The rat automatically jumps off at the edge and keeps following the pointer after landing. Walk toward the cage, fireplace, or sofa to jump onto it; walk off an accessible edge to jump down. The cat ignores rats on the cage roof, fireplace, or in midair, but can jump onto the sofa to catch rats there.

Use **Restart** in the ☰ menu to start a fresh rat on the cage roof. This clears your score and escape progress without affecting other players or your saved name. Your score gains 1139 points per second while free, or 11390 per second near the milk bowl or on the sofa. The cat prioritizes rats near the bowl or on the sofa and moves at double speed when chasing a bowl rat or while any rat is on the sofa. The cat finishes sleeping on the sofa or drinking milk before chasing rats. Your score loses 119 points per second in the cage and 51 per second on the cage roof or fireplace, down to zero. It pauses while being carried or jumping.

## Run locally

Requires Node.js 22 or newer.

```sh
npm install
npm run dev
```

Open the Vite network address printed in the terminal on each device on the same LAN. Allow ports 5173 and 2567 through the host firewall if needed. The development server is intended for a trusted local network, not public deployment.

The ☰ menu lists 20 shared levels. Select a level to play it, or choose **Design** to edit it. In the designer, select and drag objects, rotate them by 90°, and add or remove walls and cat beds. The cage, cat, sofa, fireplace, and milk bowl cannot be removed. Saving restarts that level for its players and resets their scores and puzzle progress. Saved levels persist in `data/levels`; set `LEVEL_DATA_DIR` on the server to use another directory. A conflicting save is rejected rather than silently overwriting a newer design.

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

### Object and furniture work

The room uses a fixed, manually designed layout. More fixed layouts may be added later; start with one. Protected clearances allow the cat and rats to move and chase; their dimensions remain subject to playtesting. The cat uses an A* grid sized for its collision radius, and the layout keeps intended floor areas connected. Walking toward an accessible object triggers jumping without an extra button. Sofa rats and rats touching or nearly touching the milk bowl use the same bonus multiplier; the cat runs at double speed while any rat is on the sofa and pursues rats at the bowl at double speed. Safe raised hideouts (the cage roof and fireplace) deduct three times the base rate. Reward locations (the sofa and milk bowl) increase the multiplier and expose rats to faster pursuit. Capture this reusable risk–reward distinction in the object ADR. Make separate commits for coherent steps; coordinate changes to shared files.

- [!] Review the proposed object ADR covering placement clearances, raised surfaces, cat targeting, and scoring; adjust playtestable defaults as needed.
- [x] Define object footprints and directional placement clearances; validate that objects do not block protected sides and that the fireplace is against a room wall. Placement padding must not prevent characters from walking through the clear space.
- [x] Add wall segments and a sofa to the room, using the shared object definitions for rendering and collisions. Support the agreed wall shapes without blocking required clearances.
- [x] Add server-controlled jumping and raised surfaces, allowing the agreed characters to access each object. Keep existing cage escape and pointer controls working.
- [x] Let rats use the fireplace and cage as safe raised surfaces; the cat ignores them there. Add sofa access for rats and the cat, with an alerted double-speed chase when a rat gets onto the sofa.
- [x] Apply the milk-bowl score multiplier and the cage/fireplace score penalty, preserving the zero score floor.
- [ ] Playtest object placement, wall navigation, jumping, sofa pursuit, scoring, and reconnection on desktop and mobile.
- [x] Place walls in the room to create a more interesting layout, while preserving access to protected object sides and navigable paths.

Verify each step with focused automated tests and a build. Playtest the completed interactions over the local network.

### Level designer plan

Goal: replace the agent-designed layout with 20 server-saved level slots that anyone on the LAN can edit. The hamburger menu lists the levels, with a designer button for each. Saving a level reloads the game for players in that level. Humans decide object placement; mandatory placement padding can be removed.

The cage, cat, sofa, fireplace, and milk bowl are always present exactly once: they can be moved and rotated, but not added or removed. Other available objects can be added, removed, moved, and rotated. Support desktop and touch input.

Saving a level restarts its active game: players return to the cage roof with scores and puzzle progress reset. Concurrent saves must not silently discard another designer's changes; reject a stale save and let the designer reload.

- [x] Inspect the existing game, room, object, and rendering architecture; agree on level storage, session boundaries, and editor interaction. Start with 90° rotation and revision-checked saves.
- [x] Define and validate a shared level format with 20 stable slots, required objects, movable and rotatable objects, and no enforced placement padding. Test malformed data and object constraints.
- [x] Persist levels on the server across restarts; load defaults for new slots without overwriting existing designs. The server exposes revision-checked level storage; `LEVEL_DATA_DIR` overrides the default `data/levels` directory.
- [x] Load the selected level in its own multiplayer game, applying object positions and rotations consistently to rendering, collisions, navigation, spawning, scoring, and cat behavior. Automated geometry and room tests pass.
- [x] Add the level list and selection to the hamburger menu, with a designer button beside each level.
- [x] Build the designer: object palette, selection, placement, movement, rotation, removal, and required-object protection for mouse and touch.
- [x] Save designs to the server and reload players in the affected level without disrupting other levels. Automated room isolation and reset test passes.
- [!] Playtest editing, saving, switching levels, and live reload on desktop and mobile; adjust usability. Browser playtesting has not yet been performed.
