import { test } from "node:test";
import { strict as assert } from "node:assert";
import { defaultLevelDesign } from "../shared/level-design";
import { createLevelRuntime } from "./level-runtime";
import { ratScoreEffect, type Rat } from "./game";

test("score indicators follow authoritative bonus, penalty, and paused states", () => {
  const design = defaultLevelDesign();
  design.objects.push({ id: "extra-bowl", type: "milk-bowl", x: -15, z: 12, rotation: 0 });
  const level = createLevelRuntime(design);
  const rat: Rat = { id: "rat", name: "Rat", x: -13.7, z: 12, dx: 0, dz: 0, vx: 0, vz: 0, score: 100, state: "free" };
  assert.equal(ratScoreEffect(rat, level), "bonus");
  rat.x = -10;
  assert.equal(ratScoreEffect(rat, level), undefined);
  rat.state = "roof"; rat.surface = "sofa";
  assert.equal(ratScoreEffect(rat, level), "bonus");
  rat.surface = "fireplace";
  assert.equal(ratScoreEffect(rat, level), "loss");
  rat.state = "caged";
  assert.equal(ratScoreEffect(rat, level), "loss");
  rat.score = 0;
  assert.equal(ratScoreEffect(rat, level), undefined);
  rat.score = 100; rat.state = "carried";
  assert.equal(ratScoreEffect(rat, level), undefined);
  rat.state = "jumping";
  assert.equal(ratScoreEffect(rat, level), undefined);
});
