import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultLevelDesign } from "../shared/level-design";
import { createLevelRuntime } from "./level-runtime";
import { CAT_START_SPEED, updateGame, type Cat, type Rat } from "./game";

for (const type of ["milk-bowl", "sofa", "cat-bed"] as const) {
  test(`cat alerts once when it begins pursuing a rat at the ${type}`, () => {
    const design = defaultLevelDesign();
    design.objects = design.objects.filter((object) => object.type !== "wall");
    const item = design.objects.find((object) => object.type === type)!;
    item.x = -14; item.z = 12;
    const level = createLevelRuntime(design);
    const rat: Rat = { id: "rat", name: "Rat", x: -14, z: 12, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: type === "milk-bowl" ? "free" : "roof", surface: type === "milk-bowl" ? undefined : "sofa", surfaceId: item.id };
    const cat: Cat = { x: -19, z: 12, speed: CAT_START_SPEED, carrying: null };
    const rats = new Map([[rat.id, rat]]);
    let alerts = 0;
    const tick = () => updateGame(rats, cat, 0, level, () => alerts++);
    tick(); tick();
    assert.equal(alerts, 1);
    rats.clear(); tick();
    rats.set(rat.id, rat); tick();
    assert.equal(alerts, 2);
  });
}
