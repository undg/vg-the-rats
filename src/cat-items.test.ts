import { test } from "node:test";
import { strict as assert } from "node:assert";
import { Box3, Vector3 } from "three";
import { CAT_ITEMS, INTERIOR_WALLS, OBSTACLES } from "../shared/level";
import { isBlocked } from "../shared/collision";
import { createCatItems } from "./cat-items";

test("cat items are placed inside their shared collision boxes", () => {
  const models = createCatItems();
  assert.equal(models.children.length, CAT_ITEMS.length + INTERIOR_WALLS.length);
  for (const [index, item] of CAT_ITEMS.entries()) {
    const bounds = new Box3().setFromObject(models.children[index]);
    const center = bounds.getCenter(new Vector3());
    assert.equal(isBlocked({ x: item.x, z: item.z }, OBSTACLES, 0), true);
    assert.ok(Math.abs(center.x - item.x) < .1);
    assert.ok(Math.abs(center.z - item.z) < .1);
    assert.ok(bounds.min.x >= item.x - item.width / 2 - .001 && bounds.max.x <= item.x + item.width / 2 + .001);
    assert.ok(bounds.min.z >= item.z - item.depth / 2 - .001 && bounds.max.z <= item.z + item.depth / 2 + .001);
  }
});

test("interior wall models match their collision footprints", () => {
  const models = createCatItems();
  for (const [index, wall] of INTERIOR_WALLS.entries()) {
    const bounds = new Box3().setFromObject(models.children[CAT_ITEMS.length + index]);
    assert.ok(Math.abs(bounds.min.x - (wall.x - wall.width / 2)) < 1e-6);
    assert.ok(Math.abs(bounds.max.x - (wall.x + wall.width / 2)) < 1e-6);
    assert.ok(Math.abs(bounds.min.z - (wall.z - wall.depth / 2)) < 1e-6);
    assert.ok(Math.abs(bounds.max.z - (wall.z + wall.depth / 2)) < 1e-6);
    assert.ok(isBlocked({ x: wall.x, z: wall.z }, OBSTACLES, 0));
  }
});
