import type { Client } from "colyseus";
import { GameRoom } from "./room";

// Authoritative floor setup for gameplay/reconnection tests, not a production message.
export class FloorStartRoom extends GameRoom {
  override onJoin(client: Client, input: unknown = {}) {
    super.onJoin(client, input);
    if (typeof input !== "object" || input === null) return;
    const { testX, testZ } = input as Record<string, unknown>;
    const rat = this.rats.get(client.sessionId);
    if (!rat || typeof testX !== "number" || typeof testZ !== "number") return;
    rat.x = testX; rat.z = testZ;
    rat.state = "free";
    delete rat.surface;
  }
}
