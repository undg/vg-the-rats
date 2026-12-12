import { test } from "node:test";
import { strict as assert } from "node:assert";
import { DEFAULT_WALL_LENGTH, LEVEL } from "../shared/level";
import { INTERIOR_WALL } from "./interior-wall";
import { defaultLevelDesign, parseLevelDesign } from "../shared/level-design";
import { canRemoveDesignerObject, DESIGNER_PALETTE } from "./designer";
import { levelFootprints } from "../shared/level-geometry";
import { DESIGN_GRID_SIZE, snapToGrid } from "./designer-grid";

test("designer grid snaps positions on both sides of the origin", () => {
  assert.equal(DESIGN_GRID_SIZE, INTERIOR_WALL.thickness);
  assert.equal(snapToGrid(1.04, LEVEL.width / 2), .9);
  assert.equal(snapToGrid(1.06, LEVEL.width / 2), 1.2);
  assert.equal(snapToGrid(-1.04, LEVEL.width / 2), -.9);
  assert.equal(snapToGrid(-1.06, LEVEL.width / 2), -1.2);
  assert.equal(snapToGrid(.02, LEVEL.width / 2), 0);
});

test("default and newly added walls have dimensions that are whole numbers of grid cells", () => {
  const design = defaultLevelDesign();
  design.objects.push({ id: "new-wall", type: "wall", x: 0, z: 0, rotation: 90, length: DEFAULT_WALL_LENGTH });
  for (const { id, minX, maxX, minZ, maxZ } of levelFootprints(design).filter((item) => item.type === "wall")) {
    for (const size of [maxX - minX, maxZ - minZ]) {
      const cells = size / DESIGN_GRID_SIZE;
      assert.ok(Math.abs(cells - Math.round(cells)) < 1e-8, `${id} size ${size} is not grid-aligned`);
    }
  }
});

test("the long-wall palette item saves as a rotatable wall twice the normal length", () => {
  const item = DESIGNER_PALETTE.find((entry) => entry.label === "long wall");
  assert.ok(item);
  assert.equal(item.type, "wall");
  assert.equal(item.length, DEFAULT_WALL_LENGTH * 2);
  const design = defaultLevelDesign();
  design.objects.push({ id: "long-wall", type: item.type, x: 0, z: 0, rotation: 90, length: item.length });
  const saved = parseLevelDesign(JSON.parse(JSON.stringify(design)));
  const footprint = levelFootprints(saved).find((object) => object.id === "long-wall");
  assert.ok(footprint);
  assert.equal(footprint.maxZ - footprint.minZ, 8.4);
  assert.equal(footprint.maxX - footprint.minX, DESIGN_GRID_SIZE);
  assert.ok(Math.abs((footprint.maxZ - footprint.minZ) / DESIGN_GRID_SIZE - 28) < 1e-8);
});

test("the designer can add and remove extra furniture but keeps the last of each", () => {
  const design = defaultLevelDesign();
  for (const type of ["sofa", "fireplace", "milk-bowl"] as const) {
    const original = design.objects.find((object) => object.type === type)!;
    assert.ok(DESIGNER_PALETTE.some((item) => item.type === type));
    assert.equal(canRemoveDesignerObject(original, design.objects), false);
    const extra = { ...original, id: `extra-${type}` };
    design.objects.push(extra);
    assert.equal(canRemoveDesignerObject(original, design.objects), true);
    assert.equal(canRemoveDesignerObject(extra, design.objects), true);
    design.objects.pop();
    assert.equal(canRemoveDesignerObject(original, design.objects), false);
  }
  for (const type of ["cat", "cage"] as const) {
    assert.equal(canRemoveDesignerObject(design.objects.find((object) => object.type === type)!, design.objects), false);
  }
});

test("snapped positions stay inside the level and on the grid", () => {
  assert.equal(snapToGrid(100, LEVEL.width / 2), 24);
  assert.equal(snapToGrid(-100, LEVEL.depth / 2), -19.2);
  assert.equal(snapToGrid(100, 1.05), .9);
});
