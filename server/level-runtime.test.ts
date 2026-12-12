import { test } from "node:test";
import { strict as assert } from "node:assert";
import { defaultLevelDesign } from "../shared/level-design";
import { createLevelRuntime } from "./level-runtime";
import { CAT_START_SPEED, placeRatOnRoof, updateGame, type Rat } from "./game";

test("per-level cage and bowl positions control roof spawn and scoring", () => {
  const design = defaultLevelDesign();
  Object.assign(design.objects.find((item) => item.type === "cage")!, { x: 5, z: 8 });
  Object.assign(design.objects.find((item) => item.type === "milk-bowl")!, { x: -3, z: -3 });
  const level = createLevelRuntime(design);
  const rat: Rat = { id: "rat", name: "Rat", x: 0, z: 0, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "roof" };
  placeRatOnRoof(rat, [], level.cage);
  assert.equal(rat.x, 5 - 1.5 * .85);
  assert.equal(rat.z, 8 - 1.1);
  Object.assign(rat, { x: -3, z: -3, state: "free" });
  updateGame(new Map([[rat.id, rat]]), { x: 20, z: 15, speed: CAT_START_SPEED, carrying: null }, .1, level);
  assert.equal(rat.score, 1139);
});
