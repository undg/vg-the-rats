import { test } from "node:test";
import { strict as assert } from "node:assert";
import { CAGE, CAT_START_SPEED, updateGame, type Cat, type Rat } from "./game";
import { CAT_ITEMS, LEVEL } from "../shared/level";

test("the cage is in the center of the expanded room", () => {
  assert.deepEqual(CAGE, { x: 0, z: 0 });
  assert.equal(LEVEL.width, 48);
  assert.equal(LEVEL.depth, 38.4);
});

test("the fireplace backs onto the room wall", () => {
  const fireplace = CAT_ITEMS.find((item) => item.type === "fireplace")!;
  assert.ok(Math.abs(fireplace.z - fireplace.depth / 2 - (-LEVEL.depth / 2 + .15)) < 1e-9);
});

test("rats can explore the larger room but cannot cross its walls", () => {
  for (const direction of [-1, 1]) {
    const rat: Rat = { id: "a", name: "Rat", x: 22.9 * direction, z: 18.1 * direction, dx: direction, dz: direction, vx: 0, vz: 0, score: 0, state: "free" };
    const cat: Cat = { x: -10 * direction, z: -10 * direction, carrying: null, speed: CAT_START_SPEED };
    updateGame(new Map([[rat.id, rat]]), cat, .1);
    assert.equal(rat.x, 23 * direction);
    assert.equal(rat.z, 18.2 * direction);
  }
});
