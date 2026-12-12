import { test } from "node:test";
import { isBlocked } from "../shared/collision";
import { OBSTACLES, RAT_RADIUS } from "../shared/level";
import { strict as assert } from "node:assert";
import { CAGE, CAT_START_SPEED, isRatOnFloor, placeRatOnRoof, removeRat, updateGame, type Rat, type Cat } from "./game";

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
  const rat: Rat = { id: "a", name: "Rat", x: 7, z: 0, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "free" };
  const rats = new Map([[rat.id, rat]]);
  const cat: Cat = { x: 6, z: 0, carrying: null, speed: CAT_START_SPEED };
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
  updateGame(rats, cat, .1);
  assert.equal(cat.speed, CAT_START_SPEED);
  assert.ok(cat.relax);
});

test("cat delivers a rat without entering the cage", () => {
  const rat: Rat = { id: "a", name: "Rat", x: 6, z: 0, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "carried" };
  const cat: Cat = { x: 6, z: 0, carrying: rat.id, speed: CAT_START_SPEED };
  const rats = new Map([[rat.id, rat]]);
  while (rat.state === "carried") {
    updateGame(rats, cat, .05);
    assert.ok(Math.max(Math.abs(cat.x - CAGE.x), Math.abs(cat.z - CAGE.z)) >= 3.1);
  }
  assert.equal(rat.state, "caged");
  assert.deepEqual([rat.x, rat.z], [CAGE.x, CAGE.z]);
});

test("roof positions stay distinct and roof walking uses floor acceleration", () => {
  const rats = new Map<string, Rat>();
  for (let i = 0; i < 10; i++) {
    const rat: Rat = { id: String(i), name: "Rat", x: CAGE.x, z: CAGE.z, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "caged" };
    rats.set(rat.id, rat);
    placeRatOnRoof(rat, rats.values());
  }
  assert.equal(new Set([...rats.values()].map(({ x, z }) => `${x},${z}`)).size, 10);
  const rat = rats.get("0")!;
  const startX = rat.x, startZ = rat.z;
  rat.dx = 1;
  const floor: Rat = { ...rat, id: "floor", x: -10, z: -8, state: "free" };
  rats.set(floor.id, floor);
  const cat: Cat = { x: 18, z: 12, carrying: null, speed: CAT_START_SPEED };
  updateGame(rats, cat, .1);
  assert.equal(rat.state, "roof");
  assert.equal(rat.vx, floor.vx);
  assert.ok(Math.abs(rat.x - startX - (floor.x + 10)) < 1e-10);
  assert.equal(rat.z, startZ);
  rat.dx = 0;
  updateGame(rats, cat, .1);
  const stoppedX = rat.x;
  updateGame(rats, cat, .1);
  assert.equal(rat.x, stoppedX);
});

for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [Math.SQRT1_2, Math.SQRT1_2], [.99, .1]]) {
  test(`walking to the roof edge jumps outward in direction ${dx},${dz}`, () => {
    const rat: Rat = { id: "a", name: "Rat", x: CAGE.x, z: CAGE.z + (dz === .1 ? 2.15 : 0), dx, dz, vx: 0, vz: 0, score: 10, state: "roof" };
    const rats = new Map([[rat.id, rat]]);
    const cat: Cat = { x: 18, z: 12, carrying: null, speed: CAT_START_SPEED };
    for (let i = 0; i < 30 && rat.state === "roof"; i++) updateGame(rats, cat, .05);
    assert.equal(rat.state, "jumping");
    const launchScore = rat.score;
    assert.ok(Math.abs(Math.max(Math.abs(rat.x), Math.abs(rat.z)) - 2.2) < 1e-10);
    const start = { ...rat.jumpStart! }, end = { ...rat.jumpEnd! };
    updateGame(rats, cat, .4);
    assert.ok(Math.abs(rat.x - (start.x + end.x) / 2) < 1e-10);
    assert.ok(Math.abs(rat.z - (start.z + end.z) / 2) < 1e-10);
    // Releasing input in flight must stop walking after landing, not cancel the jump.
    rat.dx = rat.dz = 0;
    updateGame(rats, cat, .4);
    assert.equal(rat.state, "free");
    assert.equal(rat.score, launchScore);
    assert.deepEqual({ x: rat.x, z: rat.z }, end);
    assert.equal(isBlocked(rat, OBSTACLES, RAT_RADIUS), false);
    assert.equal(rat.jumpStart, undefined);
    rat.dx = dx; rat.dz = dz;
    updateGame(rats, cat, .1);
    assert.ok((rat.x - end.x) * dx + (rat.z - end.z) * dz > 0);
    assert.ok(rat.score > 10);
  });
}

for (const state of ["free", "carried", "caged", "roof", "jumping"] as const) {
  test(`cat only pursues floor rats: ${state}`, () => {
    const rat: Rat = { id: "a", name: "Rat", x: state === "roof" ? 0 : 7, z: 0, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state };
    const cat: Cat = { x: 6, z: 0, carrying: null, speed: CAT_START_SPEED };
    assert.equal(isRatOnFloor(rat), state === "free");
    updateGame(new Map([[rat.id, rat]]), cat, .1);
    assert.equal(cat.carrying, state === "free" ? rat.id : null);
    assert.equal(Boolean(cat.relax), state !== "free");
  });
}

test("cat ignores a nearer roof rat and resumes pursuit as soon as it lands", () => {
  const roof: Rat = { id: "roof", name: "Rat", x: 2, z: 0, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "roof" };
  const floor: Rat = { ...roof, id: "floor", x: 8, state: "free" };
  const cat: Cat = { x: 3.2, z: 0, carrying: null, speed: CAT_START_SPEED };
  const rats = new Map([[roof.id, roof], [floor.id, floor]]);
  updateGame(rats, cat, .1);
  assert.equal(cat.carrying, null);
  assert.ok(cat.x > 3.2);
  rats.delete(floor.id);
  roof.state = "jumping";
  roof.jumpProgress = .5;
  roof.jumpStart = { x: 2.2, z: 0 };
  roof.jumpEnd = { x: 2.75, z: 0 };
  updateGame(rats, cat, .1);
  assert.equal(cat.carrying, null);
  assert.ok(cat.relax);
  updateGame(rats, cat, .3);
  assert.equal(cat.carrying, roof.id);
  assert.equal(roof.state, "carried");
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
  const rat: Rat = { id: "b", name: "Rat", x: 7, z: 0, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "free" };
  const cat: Cat = { x: 5, z: 0, carrying: "gone", speed: CAT_START_SPEED };
  updateGame(new Map([[rat.id, rat]]), cat, .1);
  assert.equal(cat.carrying, null);
  assert.ok(cat.x > 5);
});
