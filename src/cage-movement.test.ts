import { test } from "node:test";
import { strict as assert } from "node:assert";
import { moveCagedRat } from "./cage-movement";

test("a caged rat crosses the cage and bounces back without leaving it", () => {
  const rat = { x: -1.3, z: 0, angle: Math.PI / 2, curve: 0 };
  for (let i = 0; i < 30; i++) moveCagedRat(rat, .1);
  assert.ok(rat.x > 1, `expected rat to cross the cage, got ${rat.x}`);
  for (let i = 0; i < 10; i++) moveCagedRat(rat, .1);
  assert.ok(rat.x < 1.4, `expected rat to bounce back, got ${rat.x}`);
  for (let i = 0; i < 1000; i++) {
    moveCagedRat(rat, .05);
    assert.ok(Math.abs(rat.x) <= 1.4 && Math.abs(rat.z) <= 1.4);
  }
});
