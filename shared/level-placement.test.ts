import { test } from "node:test";
import { strict as assert } from "node:assert";
import { CAT_ITEMS, LAYOUT_BOUNDS, LAYOUT_PLACEMENTS, OBSTACLES } from "./level";
import { validatePlacements } from "./placement";

test("the room layout respects directional furniture clearances", () => {
  assert.deepEqual(validatePlacements(LAYOUT_BOUNDS, LAYOUT_PLACEMENTS), []);
  for (const id of ["milk-bowl", "sofa", "fireplace"]) {
    assert.deepEqual(LAYOUT_PLACEMENTS.find((item) => item.id === id)?.clearance, { minX: 2, maxX: 2, minZ: 0, maxZ: 2 });
  }
  assert.deepEqual(LAYOUT_PLACEMENTS.find((item) => item.id === "cat-bed")?.clearance, { minX: 0, maxX: 0, minZ: 0, maxZ: 0 });
  const fireplace = LAYOUT_PLACEMENTS.find((item) => item.id === "fireplace")!;
  assert.ok(Math.abs(fireplace.footprint.minZ - LAYOUT_BOUNDS.minZ) < 1e-9);
});

test("the sofa has a collision footprint at its layout position", () => {
  const sofa = CAT_ITEMS.find((item) => item.type === "sofa")!;
  assert.ok(OBSTACLES.some((box) => box.minX === sofa.x - sofa.width / 2 && box.maxX === sofa.x + sofa.width / 2 && box.minZ === sofa.z - sofa.depth / 2 && box.maxZ === sofa.z + sofa.depth / 2));
});
