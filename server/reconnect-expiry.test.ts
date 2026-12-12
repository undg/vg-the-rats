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
    room.onMessage("puzzle", () => {});
    const initial = new Promise<{ state: string | null }>((resolve) => room.onMessage("resume", resolve));
    room.send("resume");
    assert.equal((await initial).state, "roof");
    room.connection.close(1000);
    await expiry;
    await assert.rejects(client.reconnect(token));
    fresh = await joinOrReconnect(client, token, { name: "Saved name", color: "#ad7fd4" });
    fresh.onMessage("world", () => {});
    fresh.onMessage("puzzle", () => {});
    const resumed = new Promise<{ state: string | null }>((resolve) => fresh!.onMessage("resume", resolve));
    const profile = new Promise<{ name: string; color: string }>((resolve) => fresh!.onMessage("world", (world) => {
      const rat = world.rats.find((item: { id: string }) => item.id === fresh!.sessionId);
      if (rat) resolve(rat);
    }));
    fresh.send("resume");
    assert.equal((await resumed).state, "roof");
    assert.notEqual(fresh.sessionId, room.sessionId);
    const { name, color } = await profile;
    assert.deepEqual({ name, color }, { name: "Saved name", color: "#ad7fd4" });
  } finally {
    await fresh?.leave();
    await observer?.leave();
    await server.gracefullyShutdown(false);
  }
});
