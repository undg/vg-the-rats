import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createRatTail, dragRatTail, RAT_TAIL_LENGTH, RAT_TAIL_SEGMENTS } from "./rat-tail";

test("the longer tail starts behind the rat", () => {
  const points = createRatTail({ x: 2, z: 3 }, Math.PI / 2);
  assert.ok(Math.abs(points.at(-1)!.x - (2 - RAT_TAIL_LENGTH)) < 1e-9);
  assert.ok(Math.abs(points.at(-1)!.z - 3) < 1e-9);
});

test("the tail follows a turn without rotating its tip with the body", () => {
  const points = createRatTail({ x: 0, z: 0 }, 0);
  const tip = { ...points.at(-1)! };
  dragRatTail(points, { x: .1, z: 0 });
  assert.deepEqual(points[0], { x: .1, z: 0 });
  assert.ok(Math.abs(points.at(-1)!.x - tip.x) < .01);
  assert.ok(Math.hypot(points.at(-1)!.x - tip.x, points.at(-1)!.z - tip.z) < .05);
  for (let index = 1; index < points.length; index++) {
    assert.ok(Math.hypot(points[index].x - points[index - 1].x, points[index].z - points[index - 1].z) <= RAT_TAIL_LENGTH / RAT_TAIL_SEGMENTS + 1e-9);
  }
});

test("a resting tail does not drift", () => {
  const points = createRatTail({ x: 0, z: 0 }, 0);
  dragRatTail(points, { x: .1, z: .2 });
  const resting = structuredClone(points);
  for (let frame = 0; frame < 100; frame++) dragRatTail(points, { x: .1, z: .2 });
  for (let index = 0; index < points.length; index++) {
    assert.ok(Math.hypot(points[index].x - resting[index].x, points[index].z - resting[index].z) < 1e-9);
  }
});
