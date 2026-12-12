import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import express from "express";
import { Server } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { Client, type Room } from "@colyseus/sdk";
import { GameRoom } from "./room";
import { levelSaved } from "./levels";
import { levelApi } from "./level-api";
import { LevelStore } from "./level-store";
import { defaultLevelDesign } from "../shared/level-design";

test("a saved level resets its own players at the new cage without resetting other levels", { timeout: 10000 }, async () => {
  const directory = await mkdtemp(join(tmpdir(), "cat-level-room-"));
  const app = express();
  app.use("/api/levels", levelApi(new LevelStore(directory), levelSaved));
  const http = createServer(app);
  const server = new Server({ transport: new WebSocketTransport({ server: http }) });
  server.define("game", GameRoom).filterBy(["level"]);
  await server.listen(0, "127.0.0.1");
  const address = http.address();
  assert.ok(address && typeof address !== "string");
  const client = new Client(`http://127.0.0.1:${address.port}`);
  const rooms: Room[] = [];
  try {
    const first = await client.joinOrCreate("game", { level: 7 });
    const second = await client.joinOrCreate("game", { level: 8 });
    rooms.push(first, second);
    assert.notEqual(first.roomId, second.roomId);
    let otherReset = false;
    second.onMessage("reset", () => { otherReset = true; });
    second.onMessage("world", () => {});
    const design = defaultLevelDesign();
    Object.assign(design.objects.find((object) => object.type === "cage")!, { x: 8, z: 6 });
    const updated = new Promise<void>((resolve) => first.onMessage("level", ({ revision }: { revision: number }) => { if (revision === 1) resolve(); }));
    const reset = new Promise<void>((resolve) => first.onMessage("reset", resolve));
    const world = new Promise<void>((resolve) => first.onMessage("world", ({ rats }: { rats: { id: string; x: number; z: number; score: number; state: string }[] }) => {
      const rat = rats.find((item) => item.id === first.sessionId);
      if (rat?.state === "roof" && Math.abs(rat.x - (8 - 1.275)) < .001 && Math.abs(rat.z - 4.9) < .001 && rat.score === 0) resolve();
    }));
    const response = await fetch(`http://127.0.0.1:${address.port}/api/levels/7`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ revision: 0, design }) });
    assert.equal(response.status, 200);
    await Promise.all([updated, reset, world]);
    assert.equal(otherReset, false);
  } finally {
    await Promise.all(rooms.map((room) => room.leave()));
    await server.gracefullyShutdown(false);
    await rm(directory, { recursive: true, force: true });
  }
});
