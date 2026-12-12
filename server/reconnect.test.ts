import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createServer } from "node:http";
import { Server, matchMaker } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { Client, CloseCode, type Room } from "@colyseus/sdk";
import { FloorStartRoom } from "./room-test-fixture";
import { resumeAfterReconnect } from "../src/reconnection";

test("a dropped player can return to their position, score, and cage puzzle", { timeout: 20000 }, async () => {
  const http = createServer();
  const server = new Server({ transport: new WebSocketTransport({ server: http }) });
  server.define("game", FloorStartRoom);
  await server.listen(0, "127.0.0.1");
  const address = http.address();
  assert.ok(address && typeof address !== "string");
  const client = new Client(`http://127.0.0.1:${address.port}`);
  let observer: Room | undefined;
  let returned: Room | undefined;
  const random = Math.random;
  try {
    const room = await client.joinOrCreate("game", { name: "Test", color: "#6a9fdf", colors: ["#6a9fdf", "#ffffff", "#9b6b49"], testX: 1, testZ: 4 });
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
    const before = await worldWithRat;
    assert.equal(before.color, "#6a9fdf");
    assert.deepEqual(before.colors, ["#6a9fdf", "#ffffff", "#9b6b49"]);
    await observerSeesBlue;
    for (const color of ["#000000", "#ffffff"]) {
      const observerSeesColor = new Promise<void>((resolve) => observer!.onMessage("world", (world) => {
        if (world.rats.some((rat: { id: string; color: string }) => rat.id === sessionId && rat.color === color)) resolve();
      }));
      room.send("color", color);
      await observerSeesColor;
    }
    const observerSeesPurple = new Promise<void>((resolve) => observer!.onMessage("world", (world) => {
      if (world.rats.some((rat: { id: string; color: string }) => rat.id === sessionId && rat.color === "#ad7fd4")) resolve();
    }));
    room.send("color", "#ad7fd4");
    await observerSeesPurple;
    const coat = ["#ad7fd4", "#000000", "#ffffff"];
    const observerSeesCoat = new Promise<void>((resolve) => observer!.onMessage("world", (world) => {
      const rat = world.rats.find((item: { id: string }) => item.id === sessionId);
      if (rat?.colors?.join(",") === coat.join(",")) resolve();
    }));
    room.send("profile", { colors: coat });
    await observerSeesCoat;
    const invalidCoatRejected = new Promise<void>((resolve, reject) => observer!.onMessage("world", (world) => {
      const rat = world.rats.find((item: { id: string }) => item.id === sessionId);
      if (rat?.name !== "Coat validation") return;
      try { assert.deepEqual(rat.colors, coat); resolve(); } catch (error) { reject(error); }
    }));
    room.send("profile", { name: "Coat validation", colors: ["#ffffff", "#123456", "#000000"] });
    room.send("color", "#123456");
    await invalidCoatRejected;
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
    assert.deepEqual(after.colors, coat);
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
    assert.equal(result.question.total, 4);
    await observerSeesProgress;
    const correct = new Promise<any>((resolve) => returned!.onMessage("puzzle", resolve));
    returned.send("answer", { id: result.question.id, choice: result.question.choices.indexOf("sphere") });
    const current = (await correct).question;
    assert.equal(current.solved, 1);
    assert.equal(current.total, 4);

    let savedToken = returned.reconnectionToken;
    const oldToken = savedToken;
    returned.reconnection.minUptime = 0;
    returned.reconnection.delay = 1;
    returned.reconnection.minDelay = 1;
    returned.onReconnect(() => resumeAfterReconnect(returned!, (token) => { savedToken = token; }));
    const autoResumed = new Promise<{ state: string }>((resolve) => returned!.onMessage("resume", resolve));
    const autoPuzzle = new Promise<any>((resolve) => returned!.onMessage("puzzle", (message) => resolve(message.question)));
    const serverClient = matchMaker.getLocalRoomById(returned.roomId).clients.get(sessionId);
    assert.ok(serverClient);
    serverClient.leave(CloseCode.MAY_TRY_RECONNECT);
    assert.equal((await autoResumed).state, "caged");
    assert.deepEqual(await autoPuzzle, current);
    assert.notEqual(savedToken, oldToken);
    assert.equal(savedToken, returned.reconnectionToken);
    const cagedToken = savedToken;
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
    const afterAttemptedSpawn = new Promise<{ state: string }>((resolve) => returned!.onMessage("resume", resolve));
    returned.send("profile", { name: "Test", x: 18, z: 14 });
    returned.send("resume");
    assert.equal((await afterAttemptedSpawn).state, "caged");
  } finally {
    Math.random = random;
    await returned?.leave();
    await observer?.leave();
    await server.gracefullyShutdown(false);
  }
});
