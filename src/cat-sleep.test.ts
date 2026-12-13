import { test } from "node:test";
import { strict as assert } from "node:assert";
import { sleepLetterPose } from "./cat-sleep";

test("sleep letters drift upward, fade, and repeat at staggered intervals", () => {
  const start = sleepLetterPose(0, 0);
  const middle = sleepLetterPose(1.25, 0);
  const end = sleepLetterPose(2.45, 0);
  assert.ok(start.y < middle.y && middle.y < end.y);
  assert.equal(start.opacity, 0);
  assert.ok(middle.opacity > end.opacity);
  assert.ok(middle.scale > start.scale);
  assert.notEqual(sleepLetterPose(0, 1).y, start.y);
  assert.ok(Math.abs(sleepLetterPose(2.5, 0).y - start.y) < 1e-9);
});
