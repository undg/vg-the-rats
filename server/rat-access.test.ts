import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isBlocked, moveWithCollisions, nextWaypoint } from "../shared/collision";
import { CAT_BOUNDS, CAT_RADIUS, RAT_RADIUS } from "../shared/level";
import { defaultLevelDesign, parseLevelDesign, type LevelObject } from "../shared/level-design";
import { createLevelRuntime } from "./level-runtime";
import { CAT_START_SPEED, ratIsHidden, updateGame, type Cat, type Rat } from "./game";

const accessTypes = ["table", "chair", "cardboard-box", "low-shelf", "rat-tunnel"] as const;

for (const type of accessTypes) {
  test(`${type} lets a rat pass through while the cat must go around`, () => {
    const design = defaultLevelDesign();
    const object: LevelObject = { id: "access", type, x: -16, z: 12, rotation: 0 };
    design.objects.push(object);
    const level = createLevelRuntime(parseLevelDesign(design));
    const alongX = type === "rat-tunnel";
    const rat: Rat = { id: "rat", name: "Rat", x: alongX ? -19 : -16, z: alongX ? 12 : 9, dx: alongX ? 1 : 0, dz: alongX ? 0 : 1, vx: 0, vz: 0, score: 0, state: "free" };
    const cat = { x: 20, z: 15, speed: CAT_START_SPEED, carrying: null };
    const rats = new Map([[rat.id, rat]]);
    for (let i = 0; i < 30; i++) updateGame(rats, cat, .05, level);
    assert.equal(rat.state, "free");
    assert.ok(alongX ? rat.x > -13.5 : rat.z > 14.5, `rat stopped at ${rat.x}, ${rat.z}`);
    const from = alongX ? { x: -19, z: 12 } : { x: -16, z: 9 };
    const to = alongX ? { x: -13, z: 12 } : { x: -16, z: 15 };
    assert.notEqual(nextWaypoint(from, to, level.obstacles, CAT_RADIUS, CAT_BOUNDS), to);
    assert.equal(isBlocked({ x: -16, z: 12 }, level.obstacles, CAT_RADIUS), true);
  });
}

test("rotating the objects rotates their rat passages as well", () => {
  for (const type of accessTypes) {
    const design = defaultLevelDesign();
    design.objects.push({ id: "access", type, x: -16, z: 12, rotation: 90 });
    const level = createLevelRuntime(design);
    const alongZ = type === "rat-tunnel";
    const start = alongZ ? { x: -16, z: 9 } : { x: -19, z: 12 };
    const result = moveWithCollisions(start, alongZ ? 0 : 6, alongZ ? 6 : 0, level.ratObstacles, RAT_RADIUS);
    assert.deepEqual(result, alongZ ? { x: -16, z: 15 } : { x: -13, z: 12 }, type);
    const catResult = moveWithCollisions(start, alongZ ? 0 : 6, alongZ ? 6 : 0, level.obstacles, CAT_RADIUS);
    assert.ok(alongZ ? catResult.z < 12 : catResult.x < -16, type);
  }
});

test("a cat cannot capture a rat just inside a rat-only entrance", () => {
  for (const type of accessTypes) {
    const design = defaultLevelDesign();
    design.objects.push({ id: "access", type, x: -16, z: 12, rotation: 0 });
    const level = createLevelRuntime(design);
    const footprint = level.obstacles.find((box) => box.id === "access")!;
    const alongX = type === "rat-tunnel" || type === "table" || type === "chair";
    const rat: Rat = { id: "rat", name: "Rat", x: alongX ? footprint.minX + .05 : -16, z: alongX ? 12 : footprint.minZ + .05, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "free" };
    const cat = { x: alongX ? footprint.minX - .61 : -16, z: alongX ? 12 : footprint.minZ - .61, speed: CAT_START_SPEED, carrying: null };
    assert.equal(isBlocked(rat, level.ratObstacles, RAT_RADIUS), false, type);
    updateGame(new Map([[rat.id, rat]]), cat, 0, level);
    assert.equal(rat.state, "free", type);
    assert.equal(cat.carrying, null, type);
  }
});

test("the cat ignores rats inside rat-only furniture and resumes pursuit when they leave", () => {
  for (const type of accessTypes) {
    const design = defaultLevelDesign();
    design.objects.push({ id: "access", type, x: -16, z: 12, rotation: 90 });
    const level = createLevelRuntime(design);
    const rat: Rat = { id: "rat", name: "Rat", x: -16, z: 12, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "free" };
    const cat: Cat = { x: -20, z: 12, speed: CAT_START_SPEED, carrying: null, relax: { activity: "walk", phase: "travel", destination: { x: -20, z: 15 }, remaining: 0 } };
    const rats = new Map([[rat.id, rat]]);
    assert.equal(ratIsHidden(rat, level), true, type);
    updateGame(rats, cat, .05, level);
    assert.ok(cat.relax, `${type}: cat should relax while rat is hidden`);
    rat.x = -19;
    assert.equal(ratIsHidden(rat, level), false, type);
    updateGame(rats, cat, .05, level);
    assert.equal(cat.relax, undefined, `${type}: cat should chase after rat leaves`);
  }
});

test("the cat pursues an exposed rat instead of a closer hidden rat", () => {
  const design = defaultLevelDesign();
  design.objects.push({ id: "access", type: "table", x: -16, z: 12, rotation: 0 });
  const level = createLevelRuntime(design);
  const hidden: Rat = { id: "hidden", name: "Hidden", x: -16, z: 12, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "free" };
  const exposed: Rat = { ...hidden, id: "exposed", x: -20, z: 16 };
  const cat: Cat = { x: -20, z: 12, speed: CAT_START_SPEED, carrying: null };
  updateGame(new Map([[hidden.id, hidden], [exposed.id, exposed]]), cat, .1, level);
  assert.ok(cat.z > 12);
  assert.equal(cat.carrying, null);
});

test("kitchen appliances block both rats and cats in rotated levels", () => {
  for (const type of ["fridge", "sink", "dishwasher", "washing-machine"] as const) {
    const design = defaultLevelDesign();
    design.objects.push({ id: "appliance", type, x: -16, z: 12, rotation: 90 });
    const level = createLevelRuntime(parseLevelDesign(design));
    assert.equal(isBlocked({ x: -16, z: 12 }, level.obstacles, CAT_RADIUS), true, type);
    assert.equal(isBlocked({ x: -16, z: 12 }, level.ratObstacles, RAT_RADIUS), true, type);
  }
});

test("a rotated tunnel opens a wall for rats but leaves it solid for cats", () => {
  const design = defaultLevelDesign();
  design.objects.push({ id: "divider", type: "wall", x: -16, z: 12, rotation: 0, length: 6 });
  design.objects.push({ id: "tunnel", type: "rat-tunnel", x: -16, z: 12, rotation: 90 });
  const level = createLevelRuntime(parseLevelDesign(design));
  assert.equal(isBlocked({ x: -16, z: 12 }, level.ratObstacles, RAT_RADIUS), false);
  assert.equal(isBlocked({ x: -14, z: 12 }, level.ratObstacles, RAT_RADIUS), true);
  assert.equal(isBlocked({ x: -16, z: 12 }, level.obstacles, CAT_RADIUS), true);
  const rat: Rat = { id: "rat", name: "Rat", x: -16, z: 9, dx: 0, dz: 1, vx: 0, vz: 0, score: 0, state: "free" };
  const cat = { x: 20, z: 15, speed: CAT_START_SPEED, carrying: null };
  for (let i = 0; i < 30; i++) updateGame(new Map([[rat.id, rat]]), cat, .05, level);
  assert.ok(rat.z > 14.5, `rat stopped at ${rat.z}`);
});
