import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isBlocked, moveWithCollisions } from "../shared/collision";
import { CAT_RADIUS, OBSTACLES, RAT_RADIUS } from "../shared/level";
import { CAT_START_SPEED, updateGame, type Cat, type Rat } from "./game";

test("collision boxes stop fast movement and allow sliding along their edges", () => {
  const boxes = [{ minX: 0, maxX: 2, minZ: 0, maxZ: 2 }, { minX: 5, maxX: 7, minZ: 0, maxZ: 2 }];
  assert.deepEqual(moveWithCollisions({ x: -3, z: 1 }, 10, .5, boxes, .5), { x: -.5, z: 1.5 });
  assert.deepEqual(moveWithCollisions({ x: 4, z: 1 }, 10, 0, boxes, .5), { x: 4.5, z: 1 });
  assert.equal(isBlocked({ x: 6, z: 1 }, boxes, .5), true);
});

test("steering a free rat into the cage climbs onto its roof instead of walking through it", () => {
  const rat: Rat = { id: "a", name: "Rat", x: -4, z: 0, dx: 1, dz: 0, vx: 0, vz: 0, score: 0, state: "free" };
  const cat: Cat = { x: -15, z: -15, carrying: null, speed: CAT_START_SPEED };
  const rats = new Map([[rat.id, rat]]);
  for (let i = 0; i < 20 && rat.state === "free"; i++) updateGame(rats, cat, .05);
  assert.equal(rat.state, "jumping");
  assert.ok(Math.abs(rat.x + 2.65) < 1e-9);
  updateGame(rats, cat, .2);
  assert.equal(rat.state, "jumping");
  updateGame(rats, cat, .2);
  assert.equal(rat.state, "roof");
  assert.equal(rat.surface, "cage");
  assert.ok(rat.x > -2.2);
  assert.equal(rat.z, 0);
  assert.equal(cat.carrying, null);
});

test("cat walks around the cage to catch a rat on the other side", () => {
  const rat: Rat = { id: "a", name: "Rat", x: 6, z: 0, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "free" };
  const cat: Cat = { x: -6, z: 0, carrying: null, speed: CAT_START_SPEED };
  const rats = new Map([[rat.id, rat]]);
  for (let i = 0; i < 300 && rat.state === "free"; i++) {
    updateGame(rats, cat, .05);
    assert.equal(isBlocked(cat, OBSTACLES, CAT_RADIUS), false);
    assert.equal(isBlocked(rat, OBSTACLES, RAT_RADIUS), false);
  }
  assert.equal(rat.state, "carried");
});

test("cat can reach a rat pressed against the cage", () => {
  const rat: Rat = { id: "a", name: "Rat", x: 2.65, z: 0, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "free" };
  const cat: Cat = { x: 6, z: 0, carrying: null, speed: CAT_START_SPEED };
  const rats = new Map([[rat.id, rat]]);
  for (let i = 0; i < 100 && rat.state === "free"; i++) updateGame(rats, cat, .05);
  assert.equal(rat.state, "carried");
});
