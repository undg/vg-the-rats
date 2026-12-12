import { test } from "node:test";
import { strict as assert } from "node:assert";
import { defaultLevelDesign } from "./level-design";
import { levelFootprints } from "./level-geometry";

test("collision footprints follow positions and quarter-turns; cat is not an obstacle", () => {
  const design = defaultLevelDesign();
  const sofa = design.objects.find((object) => object.type === "sofa")!;
  sofa.x = 3; sofa.z = -4; sofa.rotation = 90;
  const footprints = levelFootprints(design);
  assert.deepEqual(footprints.find((item) => item.id === sofa.id), { id: "sofa", type: "sofa", minX: 1.8, maxX: 4.2, minZ: -6, maxZ: -2 });
  assert.equal(footprints.some((item) => item.type === "cat"), false);
});
