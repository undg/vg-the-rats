import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isCatDrinking } from "./cat-drink";
import type { CatRelaxation } from "../shared/cat-activity";

test("the happy milk indicator appears only while the cat is drinking", () => {
  const drink: CatRelaxation = { activity: "drink", phase: "rest", destination: { x: 0, z: 0 }, remaining: 2 };
  assert.equal(isCatDrinking(drink, false, false), true);
  assert.equal(isCatDrinking({ ...drink, phase: "travel" }, false, false), false);
  assert.equal(isCatDrinking({ ...drink, activity: "sleep" }, false, false), false);
  assert.equal(isCatDrinking(drink, true, false), false);
  assert.equal(isCatDrinking(drink, false, true), false);
  assert.equal(isCatDrinking(undefined, false, false), false);
});
