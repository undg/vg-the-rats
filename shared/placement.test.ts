import { test } from "node:test";
import { strict as assert } from "node:assert";
import { validatePlacements, type Placement } from "./placement";

const bounds = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
const fireplace: Placement = {
  id: "fireplace",
  footprint: { minX: -1, maxX: 1, minZ: -5, maxZ: -4 },
  clearance: { minX: 0, maxX: 0, minZ: 0, maxZ: 2 },
};

test("an unprotected back can touch the wall but the protected front cannot", () => {
  assert.deepEqual(validatePlacements(bounds, [fireplace]), []);
  const facingWall = { ...fireplace, clearance: { ...fireplace.clearance, minZ: 1 } };
  assert.deepEqual(validatePlacements(bounds, [facingWall]), [{ object: "fireplace", with: "wall" }]);
});

test("object footprints cannot overlap a protected side, but may touch its boundary", () => {
  const chair: Placement = { id: "chair", footprint: { minX: -.5, maxX: .5, minZ: -2.5, maxZ: -1.5 }, clearance: { minX: 0, maxX: 0, minZ: 0, maxZ: 0 } };
  assert.deepEqual(validatePlacements(bounds, [fireplace, chair]), [{ object: "fireplace", with: "chair" }]);
  chair.footprint = { ...chair.footprint, minZ: -2, maxZ: -1 };
  assert.deepEqual(validatePlacements(bounds, [fireplace, chair]), []);
});

test("physical overlap is rejected even with no clearance; diagonals are not protected", () => {
  const box: Placement = { id: "box", footprint: { minX: .5, maxX: 1.5, minZ: -4.5, maxZ: -3.5 }, clearance: { minX: 0, maxX: 0, minZ: 0, maxZ: 0 } };
  assert.deepEqual(validatePlacements(bounds, [fireplace, box]), [{ object: "fireplace", with: "box" }, { object: "box", with: "fireplace" }]);
  box.footprint = { minX: 1, maxX: 2, minZ: -4, maxZ: -3 };
  assert.deepEqual(validatePlacements(bounds, [fireplace, box]), []);
});

test("invalid dimensions, clearances and ids are rejected", () => {
  assert.throws(() => validatePlacements(bounds, [{ ...fireplace, clearance: { ...fireplace.clearance, maxZ: -1 } }]));
  assert.throws(() => validatePlacements(bounds, [fireplace, fireplace]));
  assert.throws(() => validatePlacements({ ...bounds, maxX: -5 }, []));
});
