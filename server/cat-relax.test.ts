import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isBlocked } from "../shared/collision";
import { CAT_ITEMS, CAT_RADIUS, OBSTACLES } from "../shared/level";
import { relaxCat } from "./cat-relax";
import { CAT_START_SPEED, updateGame, type Cat, type Rat } from "./game";

for (const [activity, roll, type] of [["drink", 0, "milk-bowl"], ["sleep", .26, "cat-bed"], ["warm", .51, "fireplace"]] as const) {
  test(`cat reaches the ${type} and rests briefly to ${activity}`, () => {
    const item = CAT_ITEMS.find((candidate) => candidate.type === type)!;
    const cat: Cat = { x: 6, z: 4, carrying: null, speed: CAT_START_SPEED };
    for (let i = 0; i < 1500 && cat.relax?.phase !== "rest"; i++) {
      relaxCat(cat, .05, () => roll);
      assert.equal(isBlocked(cat, OBSTACLES, CAT_RADIUS), false);
    }
    assert.equal(cat.relax?.activity, activity);
    assert.equal(cat.relax?.phase, "rest");
    assert.ok(Math.abs(cat.x - item.x) < .05);
    assert.ok(Math.abs(cat.z - (item.z + item.depth / 2 + CAT_RADIUS + .25)) < .05);
    assert.ok(cat.relax!.remaining >= 4 && cat.relax!.remaining <= 8);
    relaxCat(cat, 9, () => 0);
    assert.notEqual(cat.relax?.activity, activity);
    assert.equal(cat.relax?.phase, "travel");
  });
}

test("cat sometimes chooses a walk and moves to an open point", () => {
  const cat: Cat = { x: 6, z: 4, carrying: null, speed: CAT_START_SPEED };
  for (let i = 0; i < 1500 && cat.relax?.phase !== "rest"; i++) relaxCat(cat, .05, () => .8);
  assert.equal(cat.relax?.activity, "walk");
  assert.equal(cat.relax?.phase, "rest");
  assert.equal(cat.relax?.remaining, 1);
  assert.equal(isBlocked(cat, OBSTACLES, CAT_RADIUS), false);
});

test("cat relaxes when nobody is playing or all rats are caged", () => {
  const cat: Cat = { x: 6, z: 4, carrying: null, speed: CAT_START_SPEED };
  updateGame(new Map(), cat, .1);
  assert.ok(cat.relax);

  const rat: Rat = { id: "a", name: "Rat", x: 0, z: 0, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "caged" };
  delete cat.relax;
  updateGame(new Map([[rat.id, rat]]), cat, .1);
  assert.ok(cat.relax);
});

test("a free rat interrupts relaxation and the cat resumes chasing", () => {
  const cat: Cat = { x: 6, z: 4, carrying: null, speed: CAT_START_SPEED, relax: { activity: "sleep", phase: "rest", destination: { x: 6, z: 4 }, remaining: 5 } };
  const rat: Rat = { id: "a", name: "Rat", x: 8, z: 4, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "free" };
  updateGame(new Map([[rat.id, rat]]), cat, .1);
  assert.equal(cat.relax, undefined);
  assert.ok(cat.x > 6);
});
