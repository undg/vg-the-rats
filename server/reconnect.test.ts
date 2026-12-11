import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createServer } from "node:http";
import { Server } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { Client, type Room } from "@colyseus/sdk";
import { GameRoom } from "./room";

test("a dropped player can return to their position, score, and cage puzzle", { timeout: 20000 }, async () => {
  const http = createServer();
  const server = new Server({ transport: new WebSocketTransport({ server: http }) });
  server.define("game", GameRoom);
  await server.listen(0, "127.0.0.1");
  const address = http.address();
  assert.ok(address && typeof address !== "string");
  const client = new Client(`http://127.0.0.1:${address.port}`);
  let observer: Room | undefined;
  let returned: Room | undefined;
  const random = Math.random;
  try {
    const room = await client.joinOrCreate("game");
    observer = await client.joinById(room.roomId);
    observer.onMessage("world", () => {});
    const token = room.reconnectionToken;
    const sessionId = room.sessionId;
    room.reconnection.enabled = false;
    const worldWithRat = new Promise<any>((resolve) => room.onMessage("world", (world) => {
      const rat = world.rats.find((item: { id: string }) => item.id === sessionId);
      if (rat && rat.score > 0) resolve(rat);
    }));
    const observerSeesBlue = new Promise<void>((resolve) => observer!.onMessage("world", (world) => {
      if (world.rats.some((rat: { id: string; color: string }) => rat.id === sessionId && rat.color === "#6a9fdf")) resolve();
    }));
    room.send("start", { name: "Test", color: "#6a9fdf", x: -8, z: -6 });
    const before = await worldWithRat;
    assert.equal(before.color, "#6a9fdf");
    await observerSeesBlue;
    const observerSeesPurple = new Promise<void>((resolve) => observer!.onMessage("world", (world) => {
      if (world.rats.some((rat: { id: string; color: string }) => rat.id === sessionId && rat.color === "#ad7fd4")) resolve();
    }));
    room.send("color", "#ad7fd4");
    await observerSeesPurple;
    room.send("color", "#000000");
    const worldWithoutRat = new Promise<void>((resolve) => observer!.onMessage("world", (world) => {
      if (!world.rats.some((item: { id: string }) => item.id === sessionId)) resolve();
    }));
    room.connection.close(1000);
    await worldWithoutRat;
    returned = await client.reconnect(token);
    const resumed = new Promise<{ state: string }>((resolve) => returned!.onMessage("resume", resolve));
    const caged = new Promise<any>((resolve) => returned!.onMessage("puzzle", (message) => {
      if (message.result === "start") resolve(message.question);
    }));
    const restored = new Promise<any>((resolve) => returned!.onMessage("world", (world) => {
      const rat = world.rats.find((item: { id: string }) => item.id === sessionId);
      if (rat) resolve(rat);
    }));
    returned.send("resume");
    assert.equal((await resumed).state, "free");
    const after = await restored;
    assert.equal(after.x, before.x);
    assert.equal(after.z, before.z);
    assert.equal(after.color, "#ad7fd4");
    assert.ok(after.score >= before.score);

    Math.random = () => .999999;
    const question = await caged;
    Math.random = random;
    assert.equal(question.prompt, "Which shape is like a ball?");
    const response = new Promise<any>((resolve) => returned!.onMessage("puzzle", resolve));
    const observerSeesProgress = new Promise<void>((resolve) => observer!.onMessage("world", (world) => {
      const rat = world.rats.find((item: { id: string }) => item.id === sessionId);
      if (rat?.escapeProgress?.solved === 0 && rat.escapeProgress.total === 4) resolve();
    }));
    returned.send("answer", { id: question.id, choice: 0 });
    const result = await response;
    assert.equal(result.result, "wrong");
    const current = result.question;
    assert.equal(current.total, 4);
    await observerSeesProgress;
    const cagedToken = returned.reconnectionToken;
    returned.reconnection.enabled = false;
    const cagedGone = new Promise<void>((resolve) => observer!.onMessage("world", (world) => {
      if (!world.rats.some((item: { id: string }) => item.id === sessionId)) resolve();
    }));
    returned.connection.close(1000);
    await cagedGone;
    returned = await client.reconnect(cagedToken);
    returned.onMessage("resume", () => {});
    const puzzleAfterReturn = new Promise<any>((resolve) => returned!.onMessage("puzzle", (message) => resolve(message.question)));
    returned.send("resume");
    assert.deepEqual(await puzzleAfterReturn, current);
  } finally {
    Math.random = random;
    await returned?.leave();
    await observer?.leave();
    await server.gracefullyShutdown(false);
  }
});
