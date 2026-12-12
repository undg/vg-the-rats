import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createServer } from "node:http";
import { Server, type Client as ServerClient } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { Client, type Room } from "@colyseus/sdk";
import { CAT_ITEMS, RAT_RADIUS } from "../shared/level";
import { FIREPLACE_HEIGHT, type Rat } from "./game";
import { FloorStartRoom } from "./room-test-fixture";

type Snapshot = Pick<Rat, "id" | "x" | "z" | "state" | "surface" | "score"> & { y: number };
type World = { rats: Snapshot[] };

test("fireplace height and safety survive multiplayer broadcasts and reconnect", { timeout: 15000 }, async () => {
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
  const fireplace = CAT_ITEMS.find((item) => item.type === "fireplace")!;
  const front = fireplace.z + fireplace.depth / 2;
  let room: Room | undefined, observer: Room | undefined, returned: Room | undefined;
  try {
    room = await client.joinOrCreate("game", { testX: fireplace.x, testZ: front + RAT_RADIUS + .15 });
    observer = await client.joinById(room.roomId);
    const sessionId = room.sessionId;
    const token = room.reconnectionToken;
    let sawAscent = false;
    const onRoof = new Promise<Snapshot>((resolve) => room!.onMessage("world", ({ rats }: World) => {
      const rat = rats.find((item) => item.id === sessionId);
      if (rat?.state === "free" && !sawAscent) room!.send("move", { x: 0, z: -1 });
      if (rat?.state === "jumping") {
        sawAscent ||= rat.y > 0 && rat.y < FIREPLACE_HEIGHT;
        room!.send("move", { x: 0, z: 0 });
      }
      if (rat?.state === "roof") resolve(rat);
    }));
    const observerSeesRoof = new Promise<Snapshot>((resolve) => observer!.onMessage("world", ({ rats }: World) => {
      const rat = rats.find((item) => item.id === sessionId);
      if (rat?.state === "roof") resolve(rat);
    }));
    const before = await onRoof;
    const observed = await observerSeesRoof;
    assert.equal(sawAscent, true);
    assert.equal(before.surface, "fireplace");
    assert.equal(before.y, FIREPLACE_HEIGHT);
    assert.equal(observed.surface, before.surface);
    assert.equal(observed.y, before.y);

    room.reconnection.enabled = false;
    room.connection.close(1000);
    await drop;
    returned = await client.reconnect(token);
    let puzzleMessages = 0;
    returned.onMessage("puzzle", () => { puzzleMessages++; });
    const resumed = new Promise<{ state: string; surface: string; y: number }>((resolve) => returned!.onMessage("resume", resolve));
    const restored = new Promise<Snapshot>((resolve) => returned!.onMessage("world", ({ rats }: World) => {
      const rat = rats.find((item) => item.id === sessionId);
      if (rat) resolve(rat);
    }));
    returned.send("resume");
    assert.deepEqual(await resumed, { state: "roof", y: FIREPLACE_HEIGHT, surface: "fireplace" });
    const after = await restored;
    assert.equal(after.surface, "fireplace");
    assert.equal(after.y, FIREPLACE_HEIGHT);
    assert.ok(after.score >= 0 && after.score <= before.score);
    assert.equal(puzzleMessages, 0, "resuming on the mantel must not replay cage puzzles");

    let sawDescent = false;
    const landed = new Promise<Snapshot>((resolve) => returned!.onMessage("world", ({ rats }: World) => {
      const rat = rats.find((item) => item.id === sessionId);
      if (rat?.state === "jumping") sawDescent ||= rat.y > 0 && rat.y < FIREPLACE_HEIGHT;
      if (rat?.state === "free") resolve(rat);
    }));
    const observerSeesLanding = new Promise<Snapshot>((resolve) => observer!.onMessage("world", ({ rats }: World) => {
      const rat = rats.find((item) => item.id === sessionId);
      if (rat?.state === "free" && rat.z > front) resolve(rat);
    }));
    returned.send("move", { x: 0, z: 1 });
    const landing = await landed;
    const observedLanding = await observerSeesLanding;
    assert.equal(sawDescent, true);
    assert.equal(landing.y, 0);
    assert.equal(landing.surface, undefined);
    assert.equal(observedLanding.y, 0);
    assert.ok(landing.z > front + RAT_RADIUS);
  } finally {
    await returned?.leave();
    await observer?.leave();
    await server.gracefullyShutdown(false);
  }
});
