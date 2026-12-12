import { test } from "node:test";
import { strict as assert } from "node:assert";
import { CAT_BOUNDS, CAT_RADIUS, LAYOUT_PLACEMENTS, OBSTACLES } from "./level";
import { unreachableLayoutPoints } from "./layout-connectivity";
import type { Placement } from "./placement";

const anchor = { x: 5, z: 8 };
const areas = [{ x: -20, z: -15 }, { x: 20, z: -15 }, { x: -20, z: 15 }, { x: 20, z: 15 }];

test("the fixed layout connects representative room areas and protected sides", () => {
  assert.deepEqual(unreachableLayoutPoints(CAT_BOUNDS, OBSTACLES, CAT_RADIUS, LAYOUT_PLACEMENTS, anchor, areas), []);
});

test("a wall dividing the room disconnects representative areas", () => {
  const wall = { minX: -.2, maxX: .2, minZ: -20, maxZ: 20 };
  const unreachable = unreachableLayoutPoints(CAT_BOUNDS, [...OBSTACLES, wall], CAT_RADIUS, LAYOUT_PLACEMENTS, anchor, areas);
  assert.ok(unreachable.includes("area:0"));
  assert.ok(unreachable.includes("area:2"));
});

test("a wall blocking a protected side is rejected without requiring the back", () => {
  const bounds = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
  const furniture: Placement = { id: "fireplace", footprint: { minX: -1, maxX: 1, minZ: -5, maxZ: -4 }, clearance: { minX: 0, maxX: 0, minZ: 0, maxZ: 2 } };
  const wall = { minX: -2, maxX: 2, minZ: -3.5, maxZ: -3 };
  const unreachable = unreachableLayoutPoints(bounds, [furniture.footprint, wall], .6, [furniture], { x: 0, z: 0 }, []);
  assert.deepEqual(unreachable, ["fireplace:maxZ"]);
  assert.deepEqual(unreachableLayoutPoints(bounds, [furniture.footprint], .6, [furniture], { x: 0, z: 0 }, []), []);
});
