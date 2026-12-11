import { test } from "node:test";
import { strict as assert } from "node:assert";
import { CAGE, CAT_START_SPEED, removeRat, updateGame, type Rat, type Cat } from "./game";

test("score rises while free, falls in the cage, and never goes below zero", () => {
  const rat: Rat = { id: "a", name: "Rat", x: -8, z: -6, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "free" };
  const rats = new Map([[rat.id, rat]]);
  const cat: Cat = { x: 8, z: 6, carrying: null, speed: CAT_START_SPEED };
  updateGame(rats, cat, 2);
  assert.equal(rat.score, 2278);
  rat.state = "carried";
  updateGame(rats, cat, .5);
  assert.equal(rat.score, 2278);
  rat.state = "caged";
  updateGame(rats, cat, .5);
  assert.equal(rat.score, 2218.5);
  updateGame(rats, cat, 19);
  assert.equal(rat.score, 0);
  rat.state = "roof";
  updateGame(rats, cat, .5);
  assert.equal(rat.score, 0);
  rat.state = "jumping";
  updateGame(rats, cat, .5);
  assert.equal(rat.score, 0);
});

test("cat catches a rat and carries it to the cage", () => {
  const rat: Rat = { id: "a", name: "Rat", x: 1, z: 0, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "free" };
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

test("cat leaves the cage while a rat waits on the roof, then the rat can jump", () => {
  const rat: Rat = { id: "a", name: "Rat", x: CAGE.x, z: CAGE.z, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "roof" };
  const cat: Cat = { x: CAGE.x, z: CAGE.z, carrying: null, speed: CAT_START_SPEED };
  const rats = new Map([[rat.id, rat]]);
  updateGame(rats, cat, .1);
  assert.equal(rat.state, "roof");
  assert.ok(cat.x > CAGE.x);
  rat.state = "jumping";
  rat.jumpProgress = 0;
  for (let i = 0; i < 9; i++) updateGame(rats, cat, .1);
  assert.equal(rat.state, "free");
  assert.equal(rat.x, CAGE.x + 3);
});

for (const state of ["free", "carried", "caged", "roof", "jumping"] as const) {
  test(`removing a ${state} rat leaves the other player and cat intact`, () => {
    const rat: Rat = { id: "a", name: "Rat", x: 1, z: 0, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state };
    const other: Rat = { ...rat, id: "b", state: "free" };
    const rats = new Map([[rat.id, rat], [other.id, other]]);
    const cat: Cat = { x: 0, z: 0, carrying: state === "carried" ? rat.id : other.id, speed: 5 };
    removeRat(rats, cat, rat.id);
    assert.deepEqual([...rats.values()], [other]);
    assert.deepEqual(cat, { x: 0, z: 0, carrying: state === "carried" ? null : other.id, speed: 5 });
    removeRat(rats, cat, rat.id);
    assert.equal(rats.size, 1);
  });
}

test("cat resumes chasing if a carried rat disconnects", () => {
  const rat: Rat = { id: "b", name: "Rat", x: 2, z: 0, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "free" };
  const cat: Cat = { x: 0, z: 0, carrying: "gone", speed: CAT_START_SPEED };
  updateGame(new Map([[rat.id, rat]]), cat, .1);
  assert.equal(cat.carrying, null);
  assert.ok(cat.x > 0);
});
