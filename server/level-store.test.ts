import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LevelConflictError, LevelStore } from "./level-store";

test("twenty slots persist independently and reject stale concurrent saves", async () => {
  const directory = await mkdtemp(join(tmpdir(), "cat-levels-"));
  try {
    const first = new LevelStore(directory);
    const second = new LevelStore(directory);
    const original = await first.read(1);
    assert.equal(original.revision, 0);
    original.design.objects.find((object) => object.type === "cat")!.x = 9;
    const results = await Promise.allSettled([first.save(1, 0, original.design), second.save(1, 0, original.design)]);
    assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
    const rejected = results.find((result) => result.status === "rejected");
    assert.ok(rejected && rejected.status === "rejected" && rejected.reason instanceof LevelConflictError);
    assert.equal((await new LevelStore(directory).read(1)).design.objects.find((object) => object.type === "cat")!.x, 9);
    assert.equal((await first.read(20)).revision, 0);
    await assert.rejects(first.read(21), /Invalid level slot/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("new furniture survives saving and reloading a level", async () => {
  const directory = await mkdtemp(join(tmpdir(), "cat-levels-"));
  try {
    const store = new LevelStore(directory);
    const { design } = await store.read(1);
    for (const type of ["table", "chair", "cardboard-box", "low-shelf", "rat-tunnel"] as const) {
      design.objects.push({ id: type, type, x: -16, z: 12, rotation: 90 });
    }
    await store.save(1, 0, design);
    assert.deepEqual((await new LevelStore(directory).read(1)).design, design);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("corrupt stored levels fail explicitly instead of being overwritten with defaults", async () => {
  const directory = await mkdtemp(join(tmpdir(), "cat-levels-"));
  try {
    await writeFile(join(directory, "1.json"), "not json");
    const store = new LevelStore(directory);
    await assert.rejects(store.read(1));
    await assert.rejects(store.save(1, 0, (await store.read(2)).design));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
