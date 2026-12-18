import { test } from "node:test";
import { strict as assert } from "node:assert";
import { Box3, Group, PointLight } from "three";
import { defaultLevelDesign } from "../shared/level-design";
import { createLevelObjects } from "./cat-items";
import { Fireplace } from "./fireplace";

test("each level fireplace has flickering flames within its footprint", () => {
  const design = defaultLevelDesign();
  const original = design.objects.find((object) => object.type === "fireplace")!;
  design.objects.push({ ...original, id: "second-fireplace", x: 0, z: 0, rotation: 90 });
  const fireplaces = createLevelObjects(design).children.filter((object): object is Fireplace => object instanceof Fireplace);
  assert.equal(fireplaces.length, 2);
  for (const [index, fireplace] of fireplaces.entries()) {
    const flames = fireplace.children.filter((child): child is Group => child instanceof Group);
    assert.equal(flames.length, 3);
    const before = flames.map((flame) => flame.scale.y);
    const glow = fireplace.children.find((child) => child instanceof PointLight);
    assert.ok(glow);
    const brightness = glow.intensity;
    fireplace.updateFlames(1);
    assert.notEqual(glow.intensity, brightness);
    assert.ok(flames.every((flame, index) => flame.scale.y !== before[index]));
    const bounds = new Box3().setFromObject(fireplace);
    assert.ok(Math.abs(bounds.max.y - 3.25) < .001);
    const [halfWidth, halfDepth] = index === 0 ? [2, .8] : [.8, 2];
    assert.ok(bounds.min.x >= fireplace.position.x - halfWidth - .001 && bounds.max.x <= fireplace.position.x + halfWidth + .001);
    assert.ok(bounds.min.z >= fireplace.position.z - halfDepth - .001 && bounds.max.z <= fireplace.position.z + halfDepth + .001);
  }
});
