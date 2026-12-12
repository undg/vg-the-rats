import { test } from "node:test";
import { strict as assert } from "node:assert";
import { CAT_ITEMS, RAT_RADIUS } from "../shared/level";
import { CAT_START_SPEED, updateGame, type Rat, type Cat } from "./game";

for (const activity of ["sleep", "drink"] as const) {
  for (const bonus of ["none", "milk-bowl", "sofa"] as const) {
    test(`${activity} finishes before pursuing ${bonus === "none" ? "ordinary rats" : `${bonus} rats ahead of ordinary rats`}`, () => {
      const floor: Rat = { id: "floor", name: "Rat", x: 7, z: 0, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "free" };
      const rats = new Map([[floor.id, floor]]);
      if (bonus !== "none") {
        const item = CAT_ITEMS.find((candidate) => candidate.type === bonus)!;
        const rat: Rat = { ...floor, id: "bonus", x: item.x, z: item.z + (bonus === "milk-bowl" ? item.depth / 2 + RAT_RADIUS : 0), state: bonus === "sofa" ? "roof" : "free" };
        if (bonus === "sofa") rat.surface = "sofa";
        rats.set(rat.id, rat);
      }
      const cat: Cat = { x: 6, z: 0, speed: CAT_START_SPEED, carrying: null,
        relax: { activity, phase: "rest", destination: { x: 6, z: 0 }, remaining: .4 } };
      updateGame(rats, cat, .2);
      assert.deepEqual({ x: cat.x, z: cat.z }, { x: 6, z: 0 });
      assert.equal(cat.relax?.remaining, .2);
      assert.equal(cat.carrying, null);
      assert.equal(cat.speed, CAT_START_SPEED);
      updateGame(rats, cat, .2);
      assert.deepEqual({ x: cat.x, z: cat.z }, { x: 6, z: 0 });
      assert.equal(cat.relax?.phase, "travel");
      updateGame(rats, cat, .05);
      assert.equal(cat.relax, undefined);
      assert.ok(cat.speed > CAT_START_SPEED);
      if (bonus === "milk-bowl") assert.ok(cat.x < 6);
      else if (bonus === "sofa") assert.ok(cat.z > 0);
      else assert.ok(cat.x > 6 && cat.z === 0);
    });
  }
}

for (const phase of ["travel", "rest"] as const) {
  test(`ordinary rats still interrupt fireplace warming during ${phase}`, () => {
    const rat: Rat = { id: "rat", name: "Rat", x: 7, z: 0, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "free" };
    const cat: Cat = { x: 6, z: 0, speed: CAT_START_SPEED, carrying: null,
      relax: { activity: "warm", phase, destination: { x: -8, z: -15 }, remaining: 5 } };
    updateGame(new Map([[rat.id, rat]]), cat, .05);
    assert.equal(cat.relax, undefined);
    assert.ok(cat.x > 6);
  });
}
