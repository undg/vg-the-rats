# Cat & Rats

A first multiplayer prototype: join a shared 3D room as a placeholder rat. Move with ESDF (default), WASD (selectable), arrow keys, or drag on the game area. The keyboard preference is saved in the browser. Up to 10 players can join a room. The name is saved in the browser; refreshing starts a new rat.

## Run locally

Requires Node.js 22 or newer.

```sh
npm install
npm run dev
```

Open the Vite network address printed in the terminal on each device on the same LAN. Allow ports 5173 and 2567 through the host firewall if needed. The development server is intended for a trusted local network, not public deployment.

The AI cat, capture, puzzles, scoring, and animations are not implemented yet.
