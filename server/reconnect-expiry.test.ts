import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createServer } from "node:http";
import { Server, type Client as ServerClient } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { Client, type Room } from "@colyseus/sdk";
import { GameRoom } from "./room";
import { joinOrReconnect } from "../src/reconnection";

test("an expired reservation starts a fresh player", { timeout: 10000 }, async () => {
  let expired!: () => void;
  const expiry = new Promise<void>((resolve) => { expired = resolve; });
  class ShortReservationRoom extends GameRoom {
    override allowReconnection(client: ServerClient, _seconds: number | "manual") {
      return super.allowReconnection(client, .05);
    }
    override onLeave(client: ServerClient) { super.onLeave(client); expired(); }
  }
  const http = createServer();
  const server = new Server({ transport: new WebSocketTransport({ server: http }) });
  server.define("game", ShortReservationRoom);
  await server.listen(0, "127.0.0.1");
  const address = http.address();
  assert.ok(address && typeof address !== "string");
  const client = new Client(`http://127.0.0.1:${address.port}`);
  let observer: Room | undefined;
  let fresh: Room | undefined;
  try {
    const room = await client.joinOrCreate("game");
    observer = await client.joinById(room.roomId);
    observer.onMessage("world", () => {});
    const token = room.reconnectionToken;
    room.reconnection.enabled = false;
    const rejectedSpawn = new Promise<{ state: string | null }>((resolve) => room.onMessage("resume", resolve));
    room.send("start", { name: "Test", x: 0, z: 0 });
    room.send("resume");
    assert.equal((await rejectedSpawn).state, null);
    const playing = new Promise<void>((resolve) => room.onMessage("world", (world) => {
      if (world.rats.some((rat: { id: string }) => rat.id === room.sessionId)) resolve();
    }));
    room.send("start", { name: "Test", x: 18, z: 14 });
    await playing;
    room.connection.close(1000);
    await expiry;
    await assert.rejects(client.reconnect(token));
    fresh = await joinOrReconnect(client, token);
    fresh.onMessage("world", () => {});
    const resumed = new Promise<{ state: string | null }>((resolve) => fresh!.onMessage("resume", resolve));
    fresh.send("resume");
    assert.equal((await resumed).state, null);
  } finally {
    await fresh?.leave();
    await observer?.leave();
    await server.gracefullyShutdown(false);
  }
});
