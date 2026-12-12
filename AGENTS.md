# Agent guide

## Project

Cat & Rats is a LAN multiplayer browser game built with TypeScript, Three.js, Vite, and Colyseus. Requires Node.js 22 or newer. The development servers are for trusted local networks, not public deployment.

Read `README.md` for current gameplay, controls, and outstanding playtests. Read `docs/adr/README.md` and relevant ADRs before changing architectural behavior. Check ADR status: proposed decisions are not accepted requirements.

## Code map

- `src/`: browser rendering, input, UI, reconnection, and level designer.
- `server/room.ts`: Colyseus room and multiplayer lifecycle.
- `server/game.ts`: authoritative game simulation.
- `server/level-*.ts`, `server/levels.ts`: level storage, API, editing leases, and runtime.
- `shared/`: level definitions, geometry, collision, placement, and other code shared by client and server.
- Tests live beside implementation files as `*.test.ts` and use `node:test` with `node:assert`.
- `data/levels/`: persistent level designs. Treat these as user data; do not overwrite or delete them for development or tests. Tests needing storage should use temporary directories. `LEVEL_DATA_DIR` overrides the server storage location.

## Commands

Run from the repository root:

- Install dependencies: `npm install`.
- Start client and game server: `npm run dev` (Vite port 5173; game server defaults to 2567, configurable with `GAME_SERVER_PORT`).
- Run all tests: `npx tsx --test server/*.test.ts shared/*.test.ts src/*.test.ts`.
- Run a focused test: `npx tsx --test server/game.test.ts` (substitute the relevant test file).
- Type-check and build: `npm run build`.

There is no `npm test` script. Run focused tests for changed behavior and the build; run the full suite for changes to shared geometry or game behavior. Browser and LAN playtests remain separate from automated checks; never claim they happened unless performed.

## Change boundaries

- Keep gameplay authoritative on the server. Keep geometry and rules needed by both sides in `shared/` rather than duplicating them in rendering code.
- Preserve mouse and touch controls, reconnection behavior, and isolation between levels when changing gameplay or the designer.
- Test behavior changes and credible regressions using existing test patterns. Avoid unrelated refactors, dependencies, or formatting churn.
- Do not edit generated `dist/` output or dependencies in `node_modules/`.
- Update the README when user-visible behavior or run instructions change. Keep unfinished playtests marked unfinished.
