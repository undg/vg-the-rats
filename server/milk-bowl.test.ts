import { test } from "node:test";
import { strict as assert } from "node:assert";
import { CAT_ITEMS, RAT_RADIUS } from "../shared/level";
import { CAT_START_SPEED, MILK_BOWL_PROXIMITY, updateGame, type Cat, type Rat } from "./game";

const bowl = CAT_ITEMS.find((item) => item.type === "milk-bowl")!;
const bowlEdgeX = bowl.x + bowl.width / 2;

function ratAt(x: number, z: number): Rat {
  return { id: "a", name: "Rat", x, z, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "free" };
}

function distantCat(): Cat {
  return { x: 20, z: 15, carrying: null, speed: CAT_START_SPEED };
}

test("bowl scoring uses the rat disc and includes the exact proximity boundary", () => {
  for (const [gap, expected] of [[0, 11390], [MILK_BOWL_PROXIMITY, 11390], [MILK_BOWL_PROXIMITY + .000001, 1139]]) {
    const rat = ratAt(bowlEdgeX + RAT_RADIUS + gap, bowl.z);
    updateGame(new Map([[rat.id, rat]]), distantCat(), 1);
    assert.equal(rat.score, expected);
  }
});

test("bowl proximity measures Euclidean distance around box corners", () => {
  for (const [offset, expected] of [[.5, 11390], [.6, 1139]]) {
    const rat = ratAt(bowlEdgeX + offset, bowl.z + bowl.depth / 2 + offset);
    updateGame(new Map([[rat.id, rat]]), distantCat(), 1);
    assert.equal(rat.score, expected);
  }
});

test("leaving the bowl restores the ordinary score rate", () => {
  const rat = ratAt(bowlEdgeX + RAT_RADIUS + .2, bowl.z);
  const rats = new Map([[rat.id, rat]]);
  updateGame(rats, distantCat(), .5);
  assert.equal(rat.score, 5695);
  rat.x += 2;
  updateGame(rats, distantCat(), .5);
  assert.equal(rat.score, 6264.5);
});

test("nonfloor rats do not earn bowl points and caged scores remain clamped", () => {
  for (const state of ["carried", "caged", "jumping", "roof"] as const) {
    const rat = ratAt(bowlEdgeX + RAT_RADIUS + .2, bowl.z);
    rat.state = state;
    rat.score = 200;
    if (state === "roof") { rat.x = 0; rat.z = 0; }
    const rats = new Map([[rat.id, rat]]);
    updateGame(rats, distantCat(), .5);
    assert.equal(rat.score, state === "caged" ? 140.5 : state === "roof" ? 174.5 : 200);
    if (state === "caged") {
      updateGame(rats, distantCat(), 2);
      assert.equal(rat.score, 0);
    }
  }
});

test("cat prioritizes a farther bowl rat and doubles movement without boosting base growth", () => {
  const bowlRat = ratAt(bowlEdgeX + RAT_RADIUS + .2, bowl.z);
  const cat: Cat = { x: bowl.x + 4, z: bowl.z, carrying: null, speed: CAT_START_SPEED };
  const ordinary = { ...ratAt(cat.x + 1, cat.z), id: "ordinary" };
  const rats = new Map([[ordinary.id, ordinary], [bowlRat.id, bowlRat]]);
  const startX = cat.x;
  updateGame(rats, cat, .1);
  assert.equal(cat.speed, CAT_START_SPEED + .015);
  assert.ok(Math.abs(cat.x - (startX - cat.speed * 2 * .1)) < 1e-9);
  assert.equal(cat.carrying, null);
  assert.equal(ordinary.state, "free");

  // Once the bowl rat leaves, ordinary nearest-rat pursuit resumes at normal speed.
  bowlRat.x = bowl.x - 4;
  const previousX = cat.x;
  updateGame(rats, cat, .1);
  assert.ok(Math.abs(cat.x - (previousX + cat.speed * .1)) < 1e-9);
  assert.ok(Math.abs(cat.speed - (CAT_START_SPEED + .03)) < 1e-9);
});

test("cat chooses the nearest rat among multiple bowl rats", () => {
  const nearest = ratAt(bowlEdgeX + RAT_RADIUS + .2, bowl.z);
  const farther = { ...ratAt(bowlEdgeX + RAT_RADIUS + .1, bowl.z), id: "farther" };
  const cat: Cat = { x: nearest.x + .72, z: bowl.z, carrying: null, speed: CAT_START_SPEED };
  updateGame(new Map([[farther.id, farther], [nearest.id, nearest]]), cat, 0);
  assert.equal(cat.carrying, nearest.id);
  assert.equal(farther.state, "free");
});

test("cat ignores an airborne bowl rat and does not double delivery movement", () => {
  const airborne = ratAt(bowlEdgeX + RAT_RADIUS + .2, bowl.z);
  airborne.state = "jumping";
  const cat: Cat = { x: bowl.x + 4, z: bowl.z, carrying: null, speed: CAT_START_SPEED };
  const ordinary = { ...ratAt(cat.x + 2, cat.z), id: "ordinary" };
  updateGame(new Map([[airborne.id, airborne], [ordinary.id, ordinary]]), cat, .1);
  assert.ok(Math.abs(cat.x - (bowl.x + 4 + cat.speed * .1)) < 1e-9);
  assert.equal(cat.carrying, null);

  const carried = ratAt(bowlEdgeX + RAT_RADIUS + .2, bowl.z);
  carried.state = "carried";
  cat.x = carried.x;
  cat.z = carried.z;
  cat.carrying = carried.id;
  const start = { x: cat.x, z: cat.z };
  updateGame(new Map([[carried.id, carried]]), cat, .1);
  assert.ok(Math.abs(Math.hypot(cat.x - start.x, cat.z - start.z) - cat.speed * .1) < 1e-9);
});
