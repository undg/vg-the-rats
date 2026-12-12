import { test } from "node:test";
import { strict as assert } from "node:assert";
import { defaultLevelDesign } from "../shared/level-design";
import { createLevelObjects } from "./cat-items";

test("level rendering uses object positions and rotations without rendering the cat marker", () => {
  const design = defaultLevelDesign();
  const sofa = design.objects.find((item) => item.type === "sofa")!;
  sofa.x = 3; sofa.z = -4; sofa.rotation = 90;
  const group = createLevelObjects(design);
  assert.equal(group.children.length, design.objects.length - 1);
  const index = design.objects.filter((item) => item.type !== "cat").indexOf(sofa);
  assert.equal(group.children[index].position.x, 3);
  assert.equal(group.children[index].position.z, -4);
  assert.equal(group.children[index].rotation.y, Math.PI / 2);
});
