import { Server, Room, Client } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { CAT_START_SPEED, updateGame, type Rat, type Cat } from "./game";
class GameRoom extends Room {
  maxClients = 10;
  private rats = new Map<string, Rat>();
  private cat: Cat = { x: 6, z: 4, carrying: null, speed: CAT_START_SPEED };

  onCreate() {
    this.onMessage("start", (client, input: unknown) => {
      if (this.rats.has(client.sessionId)) return;
      if (typeof input !== "object" || input === null) return;
      const { name, x, z } = input as Record<string, unknown>;
      if (typeof x !== "number" || typeof z !== "number" || !Number.isFinite(x) || !Number.isFinite(z) || x < -9 || x > 9 || z < -7 || z > 7) return;
      const playerName = typeof name === "string" ? name.trim().slice(0, 20) : "";
      this.rats.set(client.sessionId, { id: client.sessionId, name: playerName || "Rat", x, z, dx: 0, dz: 0, vx: 0, vz: 0, state: "free" });
    });
    this.onMessage("move", (client, input: unknown) => {
      const rat = this.rats.get(client.sessionId);
      if (!rat || rat.state !== "free" || typeof input !== "object" || input === null) return;
      const { x, z } = input as Record<string, unknown>;
      if (typeof x !== "number" || typeof z !== "number" || !Number.isFinite(x) || !Number.isFinite(z)) return;
      const length = Math.hypot(x, z);
      rat.dx = length > 1 ? x / length : x;
      rat.dz = length > 1 ? z / length : z;
    });
    this.setSimulationInterval((milliseconds) => {
      const dt = Math.min(milliseconds / 1000, 0.1);
      updateGame(this.rats, this.cat, dt);
      this.broadcast("world", { rats: [...this.rats.values()].map(({ id, name, x, z, state }) => ({ id, name, x, z, state })), cat: this.cat });
    }, 50);
  }

  onLeave(client: Client) { this.rats.delete(client.sessionId); }
}

const server = new Server({ transport: new WebSocketTransport() });
server.define("game", GameRoom);
server.listen(2567, "0.0.0.0");
console.log("Game server listening on port 2567");
