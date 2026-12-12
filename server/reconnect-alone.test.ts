import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createServer } from "node:http";
import { Server, type Client as ServerClient } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { Client, type Room } from "@colyseus/sdk";
import { FloorStartRoom } from "./room-test-fixture";
import { joinOrReconnect } from "../src/reconnection";

test("the last player can reconnect to the same position in an empty room", { timeout: 10000 }, async () => {
  let dropped!: () => void;
  const drop = new Promise<void>((resolve) => { dropped = resolve; });
  class TestRoom extends FloorStartRoom {
    override onDrop(client: ServerClient) { super.onDrop(client); dropped(); }
  }
  const http = createServer();
  const server = new Server({ transport: new WebSocketTransport({ server: http }) });
  server.define("game", TestRoom);
  await server.listen(0, "127.0.0.1");
  const address = http.address();
  assert.ok(address && typeof address !== "string");
  const client = new Client(`http://127.0.0.1:${address.port}`);
  let returned: Room | undefined;
  try {
    const room = await client.joinOrCreate("game", { name: "Test", testX: -18, testZ: 14 });
    const token = room.reconnectionToken;
    const sessionId = room.sessionId;
    const spawned = new Promise<void>((resolve) => room.onMessage("world", (world) => {
      if (world.rats.some((rat: { id: string }) => rat.id === sessionId)) resolve();
    }));
    await spawned;
    room.reconnection.enabled = false;
    room.connection.close(1000);
    await drop;
    returned = await joinOrReconnect(client, token);
    assert.equal(returned.sessionId, sessionId);
    const resumed = new Promise<{ state: string }>((resolve) => returned!.onMessage("resume", resolve));
    const restored = new Promise<{ x: number; z: number }>((resolve) => returned!.onMessage("world", (world) => {
      const rat = world.rats.find((item: { id: string }) => item.id === sessionId);
      if (rat) resolve(rat);
    }));
    returned.send("resume");
    assert.equal((await resumed).state, "free");
    const rat = await restored;
    assert.deepEqual([rat.x, rat.z], [-18, 14]);
  } finally {
    await returned?.leave();
    await server.gracefullyShutdown(false);
  }
});
