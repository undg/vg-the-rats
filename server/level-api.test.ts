import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import express from "express";
import { levelApi } from "./level-api";
import { LevelStore } from "./level-store";
import { LevelEdits } from "./level-edits";

test("level API lists slots, persists designs and rejects stale or invalid saves", async () => {
  const directory = await mkdtemp(join(tmpdir(), "cat-level-api-"));
  const app = express();
  app.use("/api/levels", levelApi(new LevelStore(directory), new LevelEdits()));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/api/levels`;
    const list = await (await fetch(url)).json() as { levels: number[] };
    assert.deepEqual(list.levels, Array.from({ length: 20 }, (_, i) => i + 1));
    const original = await (await fetch(`${url}/3`)).json() as Awaited<ReturnType<LevelStore["read"]>>;
    original.design.objects.find((item) => item.type === "cat")!.x = 12;
    const begin = await fetch(`${url}/3/edit`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Bartek" }) });
    assert.equal(begin.status, 201);
    const { token } = await begin.json() as { token: string };
    assert.equal((await fetch(`${url}/3/edit`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })).status, 409);
    assert.equal((await fetch(`${url}/3`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...original, token: "wrong" }) })).status, 409);
    assert.equal((await fetch(`${url}/3/edit`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: "wrong" }) })).status, 409);
    const save = () => fetch(`${url}/3`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...original, token }) });
    assert.equal((await save()).status, 200);
    assert.equal((await save()).status, 409);
    assert.equal((await (await fetch(`${url}/3`)).json() as typeof original).design.objects.find((item) => item.type === "cat")?.x, 12);
    assert.equal((await fetch(`${url}/21`)).status, 404);
    assert.equal((await fetch(`${url}/3`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ revision: 1, design: {}, token }) })).status, 400);
    assert.equal((await fetch(`${url}/3/edit`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) })).status, 204);
  } finally {
    server.close();
    await once(server, "close");
    await rm(directory, { recursive: true, force: true });
  }
});
