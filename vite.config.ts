import { defineConfig } from "vite";

const backend = `http://localhost:${process.env.GAME_SERVER_PORT ?? 2567}`;

export default defineConfig({
  server: {
    proxy: {
      "/matchmake": backend,
      "/api/levels": backend,
      "/colyseus": { target: backend, ws: true, rewrite: (path) => path.replace(/^\/colyseus/, "") },
    },
  },
});
