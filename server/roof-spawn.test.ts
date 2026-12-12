import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createServer } from "node:http";
import { Server, type Client as ServerClient } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { Client, type Room } from "@colyseus/sdk";
import { type Rat } from "./game";
import { GameRoom } from "./room";
import { joinOrReconnect } from "../src/reconnection";

type Snapshot = Rat & { y: number; color: string; escapeProgress?: unknown };
type World = { rats: Snapshot[]; cat: { carrying: string | null } };
function nextRat(room: Room, id: string, predicate: (rat: Snapshot) => boolean = () => true) {
  return new Promise<Snapshot>((resolve) => room.onMessage("world", ({ rats }: World) => {
    const rat = rats.find((item) => item.id === id);
    if (rat && predicate(rat)) resolve(rat);
  }));
}
async function host(roomType: typeof GameRoom) {
  const http = createServer();
  const server = new Server({ transport: new WebSocketTransport({ server: http }) });
  server.define("game", roomType);
  await server.listen(0, "127.0.0.1");
  const address = http.address();
  assert.ok(address && typeof address !== "string");
  return { server, client: new Client(`http://127.0.0.1:${address.port}`) };
}

test("all ten fresh players immediately occupy distinct escape slots without a start message", { timeout: 10000 }, async () => {
  const { server, client } = await host(GameRoom);
  const rooms: Room[] = [];
  const puzzles: { question?: unknown }[] = [];
  try {
    for (let i = 0; i < 10; i++) {
      const options = { name: ` Player ${i} `, color: "#6a9fdf", x: 18, z: 14, state: "free", score: 999 };
      const room = i === 0 ? await client.joinOrCreate("game", options) : await client.joinById(rooms[0].roomId, options);
      rooms.push(room);
      room.onMessage("world", () => {});
      room.onMessage("puzzle", (message) => puzzles.push(message));
    }
    const world = await new Promise<World>((resolve) => rooms[0].onMessage("world", (world: World) => {
      if (world.rats.length === 10) resolve(world);
    }));
    assert.equal(new Set(world.rats.map(({ x, z }) => `${x},${z}`)).size, 10);
    for (let i = 0; i < 10; i++) {
      const rat = world.rats.find((item) => item.id === rooms[i].sessionId)!;
      assert.equal(rat.state, "roof");
      assert.equal(rat.surface, "cage");
      assert.equal(rat.y, 2);
      assert.equal(rat.score, 0);
      assert.equal(rat.name, `Player ${i}`);
      assert.equal(rat.color, "#6a9fdf");
      assert.equal(rat.x, (i % 4 - 1.5) * .85);
      assert.equal(rat.z, (Math.floor(i / 4) - 1) * 1.1);
      assert.equal(rat.escapeProgress, undefined);
      assert.equal(rat.jumpProgress, undefined);
    }
    assert.equal(world.cat.carrying, null);
    assert.equal(puzzles.length, 0);
    const resume = new Promise<unknown>((resolve) => rooms[0].onMessage("resume", resolve));
    rooms[0].send("resume");
    assert.deepEqual(await resume, { state: "roof", surface: "cage", y: 2 });
  } finally {
    await Promise.all(rooms.map((room) => room.leave()));
    await server.gracefullyShutdown(false);
  }
});

test("roof reconnect reserves its slot, profile changes cannot teleport, and resets restart on the roof", { timeout: 15000 }, async () => {
  let dropped!: () => void;
  const drop = new Promise<void>((resolve) => { dropped = resolve; });
  class TestRoom extends GameRoom {
    override onDrop(client: ServerClient) { super.onDrop(client); dropped(); }
  }
  const { server, client } = await host(TestRoom);
  let room: Room | undefined, second: Room | undefined, third: Room | undefined, returned: Room | undefined;
  try {
    room = await client.joinOrCreate("game", { name: " Saved name ", color: "#ad7fd4" });
    room.onMessage("world", () => {});
    second = await client.joinById(room.roomId, { name: 123, color: "#123456" });
    second.onMessage("world", () => {});
    const id = room.sessionId, token = room.reconnectionToken;
    const before = await nextRat(room, id);
    const defaultProfile = await nextRat(second, second.sessionId);
    assert.equal(defaultProfile.name, "Rat");
    assert.notEqual(defaultProfile.color, "#123456");
    assert.equal(before.name, "Saved name");
    assert.equal(before.color, "#ad7fd4");
    room.reconnection.enabled = false;
    room.connection.close(1000);
    await drop;
    third = await client.joinById(second.roomId);
    third.onMessage("world", () => {});
    const newcomer = await nextRat(third, third.sessionId);
    assert.notDeepEqual([newcomer.x, newcomer.z], [before.x, before.z]);
    returned = await joinOrReconnect(client, token, { name: "Stale browser name", color: "#6a9fdf" });
    returned.onMessage("puzzle", () => {});
    const resumed = new Promise<unknown>((resolve) => returned!.onMessage("resume", resolve));
    const restored = nextRat(returned, id);
    returned.send("resume");
    assert.deepEqual(await resumed, { state: "roof", surface: "cage", y: 2 });
    const after = await restored;
    assert.deepEqual([after.x, after.z, after.score, after.name, after.color], [before.x, before.z, before.score, before.name, before.color]);
    const name = "A very long optional saved player name";
    const changed = nextRat(returned, id, (rat) => rat.name === name.slice(0, 20));
    returned.send("profile", { name, color: "#123456", x: 18, z: 14, state: "free", score: 999 });
    const profile = await changed;
    assert.equal(profile.state, "roof");
    assert.equal(profile.color, before.color);
    assert.deepEqual([profile.x, profile.z, profile.score], [before.x, before.z, 0]);
    const floor = nextRat(returned, id, (rat) => rat.state === "free" && rat.score > 0);
    returned.send("move", { x: -1, z: 0 });
    await floor;
    const reset = new Promise<void>((resolve) => returned!.onMessage("reset", resolve));
    const restarted = nextRat(returned, id, (rat) => rat.state === "roof" && rat.score === 0);
    returned.send("reset");
    await reset;
    const fresh = await restarted;
    assert.deepEqual([fresh.x, fresh.z, fresh.y], [before.x, before.z, 2]);
    assert.equal(fresh.surface, "cage");
    assert.equal(fresh.name, name.slice(0, 20));
    assert.equal(fresh.color, before.color);
    assert.equal(fresh.jumpProgress, undefined);
    assert.equal(fresh.escapeProgress, undefined);
    const airborne = nextRat(returned, id, (rat) => rat.state === "jumping");
    returned.send("move", { x: -1, z: 0 });
    await airborne;
    const resetInFlight = nextRat(returned, id, (rat) => rat.state === "roof" && rat.jumpProgress === undefined);
    returned.send("reset");
    const backOnRoof = await resetInFlight;
    assert.equal(backOnRoof.score, 0);
    assert.deepEqual([backOnRoof.x, backOnRoof.z], [before.x, before.z]);
    const all = await new Promise<World>((resolve) => second!.onMessage("world", (world: World) => {
      if (world.rats.length === 3 && world.rats.every((rat) => rat.state === "roof")) resolve(world);
    }));
    assert.equal(new Set(all.rats.map(({ x, z }) => `${x},${z}`)).size, 3);
    assert.equal(all.cat.carrying, null);
  } finally {
    await returned?.leave();
    await third?.leave();
    await second?.leave();
    await server.gracefullyShutdown(false);
  }
});
