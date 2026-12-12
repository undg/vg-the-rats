import { test } from "node:test";
import { strict as assert } from "node:assert";
import { CAT_ITEMS, RAT_LIMIT_Z, RAT_RADIUS, OBSTACLES } from "../shared/level";
import { isBlocked } from "../shared/collision";
import { CAT_START_SPEED, FIREPLACE_HEIGHT, isRatOnFloor, ratHeight, updateGame, type Cat, type Rat } from "./game";

const fireplace = CAT_ITEMS.find((item) => item.type === "fireplace")!;
const front = fireplace.z + fireplace.depth / 2;
const right = fireplace.x + fireplace.width / 2;

function ratAt(x: number, z: number): Rat {
  return { id: "a", name: "Rat", x, z, dx: 0, dz: 0, vx: 0, vz: 0, score: 200, state: "free" };
}

function distantCat(): Cat {
  return { x: 20, z: 15, carrying: null, speed: CAT_START_SPEED };
}

for (const [x, z, dx, dz] of [
  [fireplace.x, front + RAT_RADIUS + .15, 0, -1],
  [right + RAT_RADIUS + .15, front - .3, -1, 0],
  [fireplace.x - fireplace.width / 2 - RAT_RADIUS - .15, front - .3, 1, 0],
]) {
  test(`pointer steering onto the fireplace from ${dx},${dz} launches upward and lands safely`, () => {
    const rat = ratAt(x, z);
    rat.dx = dx; rat.dz = dz;
    const rats = new Map([[rat.id, rat]]), cat = distantCat();
    for (let tick = 0; tick < 30 && rat.state === "free"; tick++) updateGame(rats, cat, .05);
    assert.equal(rat.state, "jumping");
    assert.equal(isRatOnFloor(rat), false);
    assert.equal(ratHeight(rat), 0);
    assert.equal(rat.jumpEndSurface, "fireplace");
    const score = rat.score;
    updateGame(rats, cat, .2);
    assert.ok(Math.abs(ratHeight(rat) - (FIREPLACE_HEIGHT / 2 + .8)) < 1e-9);
    updateGame(rats, cat, .2);
    assert.equal(rat.state, "roof");
    assert.equal(rat.surface, "fireplace");
    assert.equal(ratHeight(rat), FIREPLACE_HEIGHT);
    assert.equal(rat.score, score);
    assert.equal(cat.carrying, null);
    assert.ok(Math.abs(rat.x - fireplace.x) < fireplace.width / 2);
    assert.ok(Math.abs(rat.z - fireplace.z) < fireplace.depth / 2);
    assert.equal(rat.jumpEndSurface, undefined);
  });
}

test("both safe surfaces lose 51 points per second without going below zero", () => {
  for (const surface of [undefined, "fireplace"] as const) {
    const rat = surface ? ratAt(fireplace.x, front - .2) : ratAt(0, 0);
    rat.state = "roof";
    rat.surface = surface;
    const rats = new Map([[rat.id, rat]]), cat = distantCat();
    updateGame(rats, cat, .5);
    assert.equal(rat.score, 174.5);
    updateGame(rats, cat, 4);
    assert.equal(rat.score, 0);
    assert.equal(rat.state, "roof");
    assert.equal(cat.carrying, null);
    assert.ok(cat.relax, "safe rats must not interrupt cat relaxation");
    assert.equal(cat.speed, CAT_START_SPEED);
  }
});

test("walking off the fireplace descends and keeps walking away without jumping back on", () => {
  const rat = ratAt(fireplace.x, front - .1);
  rat.state = "roof"; rat.surface = "fireplace"; rat.dz = 1;
  const rats = new Map([[rat.id, rat]]), cat = distantCat();
  for (let tick = 0; tick < 20 && rat.state === "roof"; tick++) updateGame(rats, cat, .05);
  assert.equal(rat.state, "jumping");
  assert.ok(Math.abs(rat.z - front) < 1e-9);
  assert.equal(ratHeight(rat), FIREPLACE_HEIGHT);
  const score = rat.score;
  updateGame(rats, cat, .2);
  assert.ok(Math.abs(ratHeight(rat) - (FIREPLACE_HEIGHT / 2 + .8)) < 1e-9);
  updateGame(rats, cat, .2);
  assert.equal(rat.state, "free");
  assert.equal(rat.surface, undefined);
  assert.equal(ratHeight(rat), 0);
  assert.equal(rat.score, score);
  assert.equal(isBlocked(rat, OBSTACLES, RAT_RADIUS), false);
  const landedZ = rat.z;
  for (let tick = 0; tick < 20; tick++) {
    updateGame(rats, cat, .05);
    assert.equal(rat.state, "free");
  }
  assert.ok(rat.z > landedZ);
  assert.ok(rat.score > score);
});

test("residual momentum cannot trigger ascent after releasing input or steering away", () => {
  for (const input of [0, 1]) {
    const rat = ratAt(fireplace.x, front + RAT_RADIUS);
    rat.dz = input; rat.vz = -4;
    const rats = new Map([[rat.id, rat]]), cat = distantCat();
    for (let tick = 0; tick < 20; tick++) {
      updateGame(rats, cat, .05);
      assert.equal(rat.state, "free");
    }
    assert.ok(rat.z >= front + RAT_RADIUS);
  }
});

test("diagonal exits beside the backing wall keep their launch and landing inside bounds", () => {
  const rat = ratAt(right - .01, -RAT_LIMIT_Z);
  rat.state = "roof"; rat.surface = "fireplace";
  rat.dx = 1; rat.dz = -.25; rat.vx = 4; rat.vz = -1;
  const rats = new Map([[rat.id, rat]]), cat = distantCat();
  updateGame(rats, cat, .05);
  assert.equal(rat.state, "jumping");
  assert.ok(rat.z >= -RAT_LIMIT_Z);
  assert.ok(rat.jumpEnd!.z >= -RAT_LIMIT_Z);
});

test("the wall-backed mantel edge stops movement instead of launching outside the room", () => {
  const rat = ratAt(fireplace.x, -RAT_LIMIT_Z + .01);
  rat.state = "roof"; rat.surface = "fireplace"; rat.dz = -1;
  const rats = new Map([[rat.id, rat]]), cat = distantCat();
  for (let tick = 0; tick < 40; tick++) {
    updateGame(rats, cat, .05);
    assert.equal(rat.state, "roof");
    assert.ok(Number.isFinite(rat.x) && Number.isFinite(rat.z));
    assert.ok(rat.z >= -RAT_LIMIT_Z);
  }
  rat.dz = 1;
  for (let tick = 0; tick < 40 && rat.state === "roof"; tick++) updateGame(rats, cat, .05);
  assert.equal(rat.state, "jumping");
});
