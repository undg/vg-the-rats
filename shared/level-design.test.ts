import { test } from "node:test";
import { strict as assert } from "node:assert";
import { defaultLevelDesign, parseLevelDesign } from "./level-design";

test("default design contains one of each required object and supports rotated repeatable walls", () => {
  const level = defaultLevelDesign();
  assert.deepEqual(parseLevelDesign(level), level);
  level.objects.push({ id: "new-wall", type: "wall", x: 1, z: 2, rotation: 270, length: 4 });
  assert.equal(parseLevelDesign(level).objects.at(-1)?.rotation, 270);
});

test("a human may place objects together without protected clearances", () => {
  const level = defaultLevelDesign();
  level.objects.find((item) => item.type === "sofa")!.x = 0;
  level.objects.find((item) => item.type === "sofa")!.z = 0;
  assert.doesNotThrow(() => parseLevelDesign(level));
});

test("multiple sofas, fireplaces and bowls are valid, but at least one of each is required", () => {
  const level = defaultLevelDesign();
  for (const type of ["sofa", "fireplace", "milk-bowl"] as const) {
    const original = level.objects.find((item) => item.type === type)!;
    level.objects.push({ ...original, id: `second-${type}`, x: 15, z: 12 });
    assert.doesNotThrow(() => parseLevelDesign(level));
    assert.throws(() => parseLevelDesign({ ...level, objects: level.objects.filter((item) => item.type !== type) }), /at least one/);
  }
  assert.throws(() => parseLevelDesign({ ...level, objects: [...level.objects, { ...level.objects.find((item) => item.type === "cat")!, id: "second-cat" }] }), /exactly one cat/);
});

test("rejects missing or duplicate required objects and duplicate ids", () => {
  const level = defaultLevelDesign();
  assert.throws(() => parseLevelDesign({ ...level, objects: level.objects.filter((item) => item.type !== "cat") }), /exactly one cat/);
  assert.throws(() => parseLevelDesign({ ...level, objects: [...level.objects, { ...level.objects[0], id: "another-cage" }] }), /exactly one cage/);
  assert.throws(() => parseLevelDesign({ ...level, objects: [...level.objects, level.objects[0]] }), /duplicate/);
});

test("rejects malformed coordinates, rotations and wall dimensions", () => {
  const level = defaultLevelDesign();
  for (const patch of [{ x: Infinity }, { z: 100 }, { rotation: 45 }, { type: "wall", length: -1 }, { type: "unknown" }]) {
    assert.throws(() => parseLevelDesign({ ...level, objects: [{ ...level.objects[0], ...patch }, ...level.objects.slice(1)] }));
  }
});
