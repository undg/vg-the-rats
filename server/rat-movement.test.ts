import { test } from "node:test";
import { strict as assert } from "node:assert";
import { CAT_START_SPEED, ratHeight, updateGame, type Rat, type Cat } from "./game";

for (const state of ["free", "roof"] as const) {
  test(`${state} movement accelerates to 5.5 units per second`, () => {
    const rat: Rat = { id: "a", name: "Rat", x: state === "roof" ? 0 : -12, z: -8, dx: 1, dz: 0, vx: 0, vz: 0, state, score: 0 };
    if (state === "roof") rat.z = 0;
    const cat: Cat = { x: 20, z: 15, carrying: null, speed: CAT_START_SPEED };
    const rats = new Map([[rat.id, rat]]);
    for (let i = 0; i < 6; i++) updateGame(rats, cat, .05);
    assert.equal(rat.state, state);
    assert.equal(rat.vx, 5.5);
    const x = rat.x;
    updateGame(rats, cat, .05);
    assert.ok(Math.abs(rat.x - x - .275) < 1e-9);
  });
}

test("a floor rat can climb back onto the cage, then leave in a .4-second jump", () => {
  const rat: Rat = { id: "a", name: "Rat", x: 2.7, z: 0, dx: -1, dz: 0, vx: 0, vz: 0, state: "free", score: 100 };
  const cat: Cat = { x: 20, z: 15, carrying: null, speed: CAT_START_SPEED };
  const rats = new Map([[rat.id, rat]]);
  for (let i = 0; i < 10 && rat.state === "free"; i++) updateGame(rats, cat, .05);
  assert.equal(rat.state, "jumping");
  updateGame(rats, cat, .2);
  assert.ok(Math.abs(ratHeight(rat) - 1.8) < 1e-9);
  updateGame(rats, cat, .2);
  assert.equal(rat.state, "roof");
  assert.equal(ratHeight(rat), 2);
  rat.dx = 1;
  for (let i = 0; i < 20 && rat.state === "roof"; i++) updateGame(rats, cat, .05);
  assert.equal(rat.state, "jumping");
  updateGame(rats, cat, .2);
  assert.equal(rat.state, "jumping");
  updateGame(rats, cat, .2);
  assert.equal(rat.state, "free");
  assert.ok(rat.x > 2.65);
});
