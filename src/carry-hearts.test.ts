import { test } from "node:test";
import { strict as assert } from "node:assert";
import { heartPose } from "./carry-hearts";

test("hearts rise, fade, and repeat at staggered phases", () => {
  const start = heartPose(0, 0);
  const middle = heartPose(.9, 0);
  const end = heartPose(1.8, 0);
  assert.ok(start.y < middle.y && middle.y < end.y);
  assert.equal(start.opacity, 0);
  assert.ok(middle.opacity > end.opacity);
  assert.notEqual(heartPose(0, 1).y, start.y);
  assert.ok(Math.abs(heartPose(1 / .55, 0).y - start.y) < 1e-9);
});
