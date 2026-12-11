import { test } from "node:test";
import { strict as assert } from "node:assert";
import { CAGE, CAT_START_SPEED, updateGame, type Rat, type Cat } from "./game";

test("cat catches a rat and carries it to the cage", () => {
  const rat: Rat = { id: "a", name: "Rat", x: 1, z: 0, dx: 0, dz: 0, vx: 0, vz: 0, state: "free" };
  const rats = new Map([[rat.id, rat]]);
  const cat: Cat = { x: 0, z: 0, carrying: null, speed: CAT_START_SPEED };
  updateGame(rats, cat, .1);
  assert.equal(rat.state, "carried");
  assert.equal(cat.carrying, rat.id);
  assert.ok(cat.speed > CAT_START_SPEED);
  assert.deepEqual([rat.x, rat.z], [cat.x, cat.z]);
  for (let i = 0; i < 100; i++) updateGame(rats, cat, .1);
  assert.equal(rat.state, "caged");
  assert.deepEqual([rat.x, rat.z], [CAGE.x, CAGE.z]);
  assert.equal(cat.carrying, null);
  assert.equal(cat.speed, CAT_START_SPEED);
  const restingPosition = [cat.x, cat.z];
  updateGame(rats, cat, .1);
  assert.equal(cat.speed, CAT_START_SPEED);
  assert.deepEqual([cat.x, cat.z], restingPosition);
});

test("cat resumes chasing if a carried rat disconnects", () => {
  const rat: Rat = { id: "b", name: "Rat", x: 2, z: 0, dx: 0, dz: 0, vx: 0, vz: 0, state: "free" };
  const cat: Cat = { x: 0, z: 0, carrying: "gone", speed: CAT_START_SPEED };
  updateGame(new Map([[rat.id, rat]]), cat, .1);
  assert.equal(cat.carrying, null);
  assert.ok(cat.x > 0);
});
