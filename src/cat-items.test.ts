import { test } from "node:test";
import { strict as assert } from "node:assert";
import { Box3, Vector3 } from "three";
import { CAT_ITEMS, OBSTACLES } from "../shared/level";
import { isBlocked } from "../shared/collision";
import { createCatItems } from "./cat-items";

test("cat items are placed inside their shared collision boxes", () => {
  const models = createCatItems();
  assert.equal(models.children.length, CAT_ITEMS.length);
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
