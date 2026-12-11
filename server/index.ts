import { Server, Room, Client } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";

type Rat = { id: string; name: string; x: number; z: number; dx: number; dz: number; vx: number; vz: number };
class GameRoom extends Room {
  maxClients = 10;
  private rats = new Map<string, Rat>();

  onCreate() {
    this.onMessage("move", (client, input: unknown) => {
      const rat = this.rats.get(client.sessionId);
      if (!rat || typeof input !== "object" || input === null) return;
      const { x, z } = input as Record<string, unknown>;
      if (typeof x !== "number" || typeof z !== "number" || !Number.isFinite(x) || !Number.isFinite(z)) return;
      const length = Math.hypot(x, z);
      rat.dx = length > 1 ? x / length : x;
      rat.dz = length > 1 ? z / length : z;
    });
    this.setSimulationInterval((milliseconds) => {
      const dt = Math.min(milliseconds / 1000, 0.1);
      for (const rat of this.rats.values()) {
        const targetX = rat.dx * 5, targetZ = rat.dz * 5;
        const changeX = targetX - rat.vx, changeZ = targetZ - rat.vz;
        const change = Math.hypot(changeX, changeZ);
        const factor = change > 0 ? Math.min(1, 20 * dt / change) : 0;
        rat.vx += changeX * factor;
        rat.vz += changeZ * factor;
        rat.x = Math.max(-9, Math.min(9, rat.x + rat.vx * dt));
        rat.z = Math.max(-7, Math.min(7, rat.z + rat.vz * dt));
      }
      this.broadcast("rats", [...this.rats.values()].map(({ id, name, x, z }) => ({ id, name, x, z })));
    }, 50);
  }

  onJoin(client: Client, options: { name?: unknown }) {
    const name = typeof options.name === "string" ? options.name.trim().slice(0, 20) : "";
    this.rats.set(client.sessionId, { id: client.sessionId, name: name || "Rat", x: Math.random() * 4 - 2, z: Math.random() * 4 - 2, dx: 0, dz: 0, vx: 0, vz: 0 });
  }

  onLeave(client: Client) { this.rats.delete(client.sessionId); }
}

const server = new Server({ transport: new WebSocketTransport() });
server.define("game", GameRoom);
server.listen(2567, "0.0.0.0");
console.log("Game server listening on port 2567");
