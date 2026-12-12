import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createServer } from "node:http";
import { Server, type Client as ServerClient } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { Client, type Room } from "@colyseus/sdk";
import { CAT_ITEMS, RAT_RADIUS } from "../shared/level";
import { SOFA_HEIGHT, type Rat, type Cat } from "./game";
import { FloorStartRoom } from "./room-test-fixture";

type Snapshot = Rat & { y: number };
type World = { rats: Snapshot[]; cat: Cat & { y: number } };

for (const phase of ["roof", "carried-jump"] as const) {
  test(`sofa ${phase} reconnect preserves authoritative height and observer continuity`, { timeout: 15000 }, async () => {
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
    const sofa = CAT_ITEMS.find((item) => item.type === "sofa")!;
    let room: Room | undefined, observer: Room | undefined, returned: Room | undefined;
    try {
      room = await client.joinOrCreate("game", { testX: sofa.x, testZ: sofa.z + sofa.depth / 2 + RAT_RADIUS + .15 });
      room.onMessage("world", () => {});
      observer = await client.joinById(room.roomId);
      room.onMessage("puzzle", () => {});
      const sessionId = room.sessionId, token = room.reconnectionToken;
      let reachedRoof = false, observerSawRoof = false, observerSawCatJump = false;
      const matches = (rat: Snapshot, cat: World["cat"]) => phase === "roof" ? rat.state === "roof"
        : rat.state === "carried" && cat.carrying === sessionId && cat.surface === "sofa" && cat.jumpProgress !== undefined;
      const ready = new Promise<Snapshot>((resolve) => room!.onMessage("world", ({ rats, cat }: World) => {
        const rat = rats.find((item) => item.id === sessionId);
        if (!rat) return;
        if (rat.state === "free" && !reachedRoof) room!.send("move", { x: 0, z: -1 });
        if (rat.state === "jumping") room!.send("move", { x: 0, z: 0 });
        if (rat.state === "roof") reachedRoof = true;
        if (matches(rat, cat)) resolve(rat);
      }));
      const observedReady = new Promise<void>((resolve) => observer!.onMessage("world", ({ rats, cat }: World) => {
        const rat = rats.find((item) => item.id === sessionId);
        if (rat?.state === "roof") {
          observerSawRoof = true;
          assert.equal(rat.y, SOFA_HEIGHT);
          assert.equal(rat.surface, "sofa");
        }
        observerSawCatJump ||= cat.jumpProgress !== undefined && cat.y > 0;
        if (rat && matches(rat, cat)) resolve();
      }));
      await ready;
      await observedReady;
      assert.equal(observerSawRoof, true);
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
      const resume = await resumed;
      assert.equal(resume.state, phase === "roof" ? "roof" : "jumping");
      assert.equal(resume.surface, "sofa");
      assert.ok(resume.y > 0);
      if (phase === "roof") assert.equal(resume.y, SOFA_HEIGHT);
      const after = await restored;
      assert.ok(Number.isFinite(after.y));
      assert.equal(puzzleMessages, 0, "sofa resume must not replay cage escape UI");
      let airborne = phase === "carried-jump";
      const delivered = new Promise<Snapshot>((resolve) => returned!.onMessage("world", ({ rats, cat }: World) => {
        const rat = rats.find((item) => item.id === sessionId);
        if (!rat) return;
        if (rat.state === "jumping") {
          airborne = true;
          assert.notEqual(cat.carrying, sessionId);
        }
        if (rat.state === "free") returned!.send("move", { x: 0, z: 0 });
        if (rat.state === "caged") resolve(rat);
      }));
      const observerSeesDelivery = new Promise<Snapshot>((resolve) => observer!.onMessage("world", ({ rats }: World) => {
        const rat = rats.find((item) => item.id === sessionId);
        if (rat?.state === "caged") resolve(rat);
      }));
      if (phase === "roof") returned.send("move", { x: 0, z: 1 });
      const [caged, observed] = await Promise.all([delivered, observerSeesDelivery]);
      assert.equal(airborne, true);
      assert.equal(caged.y, 0);
      assert.equal(observed.y, 0);
      assert.equal(caged.surface, undefined);
      if (phase === "carried-jump") assert.equal(observerSawCatJump, true);
    } finally {
      await returned?.leave();
      await observer?.leave();
      await server.gracefullyShutdown(false);
    }
  });
}
