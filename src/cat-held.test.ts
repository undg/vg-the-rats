import { test } from "node:test";
import { strict as assert } from "node:assert";
import { heldCatPose } from "./cat-held";

test("held cat kicks its legs while the meow bobs and pulses", () => {
  const first = heldCatPose(0, 0);
  const later = heldCatPose(.1, 0);
  assert.notEqual(first.leg, later.leg);
  assert.notEqual(first.leg, heldCatPose(0, 1).leg);
  assert.notEqual(first.meowHeight, later.meowHeight);
  assert.notEqual(first.meowScale, later.meowScale);
  assert.notEqual(first.meowTilt, later.meowTilt);
});
