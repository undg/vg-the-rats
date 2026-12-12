import { defineConfig } from "vite";

export default defineConfig({
  server: {
    proxy: {
      "/matchmake": "http://localhost:2567",
      "/api/levels": "http://localhost:2567",
      "/colyseus": { target: "http://localhost:2567", ws: true, rewrite: (path) => path.replace(/^\/colyseus/, "") },
    },
  },
});
