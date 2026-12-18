# The Rats

A multiplayer prototype: connect automatically and start as a rat on the cage roof. Names are optional. Hold the mouse button on the game area to move toward that point. On touch devices, drag the floating joystick from wherever you touch; release it to stop. The menu also offers touch-to-steer controls, and two-finger pinching adjusts zoom. Up to 10 players can join a room. Choose one of twelve rat colors in the menu; changes appear to all players. The camera follows your rat, and the menu offers ten zoom levels (1 is closest, 10 is farthest). The name, color, zoom, touch-control choice, and reconnection token are saved in the browser. Reconnect within two minutes to restore your rat, score, and puzzle progress; after that, start a new rat. Progress pauses while disconnected, and a rat being carried is released where it was. Restarting the game server clears saved sessions.

Milk bowls have a ceramic rim and paw-print decoration. The room's sofas have rounded upholstery, padded cushions, and a small accent pillow. Fireplaces have red brickwork, logs, glowing embers, and flickering flames. Tables and chairs have decorative woodwork and brass accents, with upholstered chair seats and backs. Low shelves have wood trim and books on top. Cardboard boxes have taped seams, shipping labels, and reinforced rat entrances; rat tunnels have off-white rounded roofs and reinforcing ribs.

Fireplaces cast flickering light from burning logs onto the hearth and nearby floor. Furniture uses wood grain and woven upholstery, and the kitchen has brushed-steel appliances and a recessed sink.

After solving the cage puzzle, use the mouse or touch controls to walk across the cage roof. The rat automatically jumps off at the edge and keeps following the pointer after landing. Walk toward the cage, fireplace, sofa, cat bed, fridge, sink, dishwasher, or washing machine to jump onto it; walk off an accessible edge to jump down. Rats climb the fridge instead of jumping up it, and jump directly between nearby raised objects when walking toward them. The cat ignores rats on the cage roof, fireplace, kitchen appliances, or in midair, but can jump onto sofas and cat beds to catch rats there.

Two children walk around without chasing anyone. They cradle carried rats in both hands. The rat tucks its paws, looks around, and lets its tail hang down. Run into either child to be carried without losing your score to a randomly selected reachable safe spot: the cage roof or a fireplace. Floating hearts appear while a child carries a rat. If the cat runs into the child, the child carries it around for eight seconds. The delighted child shows floating hearts while the cat twists its whole body, kicks, and meows; it cannot move on its own or chase during that time. The child then gives the cat a short break before playing again.

Use **Restart** in the ☰ menu to start a fresh rat on the cage roof. This clears your score and escape progress without affecting other players or your saved name. Your score gains 1139 points per second while free, or 11390 per second near a milk bowl or on a sofa or cat bed. The cat prioritizes rats near a bowl or on a sofa or cat bed and moves at double speed when chasing a bowl rat or while any rat is on a sofa or cat bed. When carrying a rat, the cat raises its head and swings its catch from side to side. The ginger tabby walks with a four-beat gait, blinks, and flicks its ears. It closes its eyes and dreams with floating Zs while sleeping on a sofa or cat bed. A happy, heart-filled “YUM!” appears while it drinks milk. It finishes sleeping or drinking before chasing rats. It skips rats it cannot reach and can pursue them again if a route opens. Your score loses 119 points per second in the cage and 51 per second on the cage roof, fireplace, or kitchen appliances, down to zero. It pauses while being carried or jumping. Animated bursts above rats show when they earn a bonus or lose points; a masked ninja badge marks rats hidden under furniture.

Sound effects play when the corresponding files are supplied; see [sound effects](docs/sound-effects.md) for filenames and specifications. Use **Sound effects** in the ☰ menu to turn them off or on; the choice is saved in the browser. Browser playback may require interaction first.

## Run locally

Requires Node.js 22 or newer.

```sh
npm install
npm run dev
```

Open the Vite network address printed in the terminal on each device on the same LAN. Allow ports 5173 and 2567 through the host firewall if needed. The development server is intended for a trusted local network, not public deployment.

The ☰ menu lists 20 shared levels. Select a level to play it, or choose **Design** to edit it. One person can edit a level at a time; its game pauses and shows the editor's name. In the designer, select and drag objects directly on the grid (with cells as wide as a wall is thick), rotate them by 90°, and add or remove walls, cat beds, tables, chairs, cardboard boxes, low shelves, and rat tunnels. Rats can squeeze through the tables, chairs, boxes, shelves, and tunnels while the cat must go around. The cat ignores rats inside these hiding places and resumes pursuit when they emerge. To make a passage through a wall, place a tunnel across it with both ends clear; the double arrow shows the tunnel direction. The cage and cat cannot be removed. You can add fridges, sinks, dishwashers, and washing machines as solid kitchen furniture. You can also add or remove sofas, fireplaces, and milk bowls, provided at least one of each remains. Changes save automatically after one second of inactivity. **Finish editing** saves pending changes and restarts the level once, resetting scores and puzzle progress. If nothing was changed, play resumes without a reset. An abandoned editing session expires after 90 seconds without contact and applies its last successful save. Saved levels persist in `data/levels`; set `LEVEL_DATA_DIR` on the server to use another directory.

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
- [x] Add a table that rats can run under while the cat must go around.
- [x] Add chairs with narrow gaps for rats; the cat must go around.
- [x] Add a cardboard box with small rat entrances that the cat cannot use.
- [x] Add a low shelf that rats can run under while the cat is blocked.
- [x] Add a rat-only tunnel connecting two sides of a wall.
- [x] Add a wandering child who carries rats to the cage roof and temporarily plays with the cat.
- [ ] Playtest object placement, wall navigation, jumping, sofa pursuit, scoring, and reconnection on desktop and mobile.
- [x] Place walls in the room to create a more interesting layout, while preserving access to protected object sides and navigable paths.

Verify each step with focused automated tests and a build. Playtest the completed interactions over the local network.

### Level designer plan

Goal: replace the agent-designed layout with 20 server-saved level slots that anyone on the LAN can edit. The hamburger menu lists the levels, with a designer button for each. Editing pauses the affected game; finishing an edited level reloads its players once. Humans decide object placement; mandatory placement padding can be removed.

The cage and cat are always present exactly once and can be moved and rotated. Sofas, fireplaces, and milk bowls can be added and removed, but at least one of each must remain. Other available objects can be added, removed, moved, and rotated. Support desktop and touch input.

Changes auto-save while the level is frozen. Finishing an edited level restarts its active game: players return to the cage roof with scores and puzzle progress reset. A server-enforced, expiring editing lease prevents concurrent editors; revision checks still reject stale saves.

- [x] Inspect the existing game, room, object, and rendering architecture; agree on level storage, session boundaries, and editor interaction. Start with 90° rotation and revision-checked saves.
- [x] Define and validate a shared level format with 20 stable slots, required objects, movable and rotatable objects, and no enforced placement padding. Test malformed data and object constraints.
- [x] Persist levels on the server across restarts; load defaults for new slots without overwriting existing designs. The server exposes revision-checked level storage; `LEVEL_DATA_DIR` overrides the default `data/levels` directory.
- [x] Load the selected level in its own multiplayer game, applying object positions and rotations consistently to rendering, collisions, navigation, spawning, scoring, and cat behavior. Automated geometry and room tests pass.
- [x] Add the level list and selection to the hamburger menu, with a designer button beside each level.
- [x] Build the designer: object palette, selection, placement, movement, rotation, removal, and required-object protection for mouse and touch.
- [x] Add the table, chairs, cardboard box, low shelf, and rat-only tunnel to the designer palette.
- [x] Auto-save designs under an exclusive editing lease; freeze the affected game and restart it once on exit without disrupting other levels. Automated room isolation, lock, and reset tests pass.
- [!] Playtest editing, saving, switching levels, and live reload on desktop and mobile; adjust usability. Browser playtesting has not yet been performed.
