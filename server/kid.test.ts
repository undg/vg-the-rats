import { test } from "node:test";
import { strict as assert } from "node:assert";
import { defaultLevelDesign } from "../shared/level-design";
import { CAT_START_SPEED, updateGame, type Cat, type Rat } from "./game";
import { createLevelRuntime } from "./level-runtime";
import { contactPositions, createKid, releaseKidRat, updateKid } from "./kid";

function openLevel() {
  const design = defaultLevelDesign();
  design.objects = design.objects.filter((object) => object.type !== "wall" && object.type !== "cat-bed");
  return createLevelRuntime(design);
}
function ratAt(x: number, z: number): Rat {
  return { id: "rat", name: "Rat", x, z, dx: 0, dz: 0, vx: 0, vz: 0, state: "free", score: 123 };
}

for (const [random, expectedSurface] of [[0, "cage"], [.999, "fireplace"]] as const) test(`a child carries a rat to the chosen ${expectedSurface} without losing score`, () => {
  const level = openLevel();
  const kid = { ...createKid(level), x: -10, z: 10 };
  const rat = ratAt(-11.5, 10);
  const rats = new Map([[rat.id, rat]]);
  const cat: Cat = { x: 20, z: -15, speed: CAT_START_SPEED, carrying: null };
  const previous = contactPositions(rats, cat);
  rat.x = -11.2;
  updateKid(kid, rats, cat, previous, .05, level);
  assert.equal(kid.carrying, rat.id);
  assert.equal(rat.state, "carried");
  const originalRandom = Math.random;
  try {
    Math.random = () => random;
    for (let i = 0; i < 1000 && rat.state === "carried"; i++) {
      const before = contactPositions(rats, cat);
      updateGame(rats, cat, .05, level);
      updateKid(kid, rats, cat, before, .05, level);
    }
  } finally { Math.random = originalRandom; }
  assert.equal(kid.carrying, null);
  assert.equal(rat.state, "roof");
  assert.equal(rat.surface, expectedSurface);
  assert.equal(rat.score, 123);
  const surface = expectedSurface === "cage" ? level.cage : level.fireplace;
  assert.ok(Math.abs(rat.x - surface.x) < surface.width / 2 && Math.abs(rat.z - surface.z) < surface.depth / 2);
  if (expectedSurface === "fireplace") assert.equal(rat.surfaceId, surface.id);
});

test("the child does not collect a stationary rat or a rat on a raised surface", () => {
  const level = openLevel();
  const kid = { ...createKid(level), x: -10, z: 10 };
  const rat = ratAt(-10.5, 10);
  const cat: Cat = { x: 20, z: -15, speed: CAT_START_SPEED, carrying: null };
  const rats = new Map([[rat.id, rat]]);
  updateKid(kid, rats, cat, contactPositions(rats, cat), 0, level);
  assert.equal(rat.state, "free");
  const before = contactPositions(rats, cat);
  rat.x = -10.2; rat.state = "roof"; rat.surface = "cage";
  updateKid(kid, rats, cat, before, .05, level);
  assert.equal(rat.state, "roof");
});

test("the child carries a held cat while wandering, then releases it with a cooldown", () => {
  const level = openLevel();
  const kid = { ...createKid(level), x: -10, z: 10 };
  const cat: Cat = { x: -11.8, z: 10, speed: CAT_START_SPEED, carrying: null };
  const rat = ratAt(-17, 10);
  const rats = new Map([[rat.id, rat]]);
  const before = contactPositions(rats, cat);
  cat.x = -11.35;
  updateKid(kid, rats, cat, before, .05, level);
  assert.equal(cat.heldByKid, true);
  assert.ok(kid.playRemaining > 0);
  const position = { x: cat.x, z: cat.z };
  updateGame(rats, cat, .1, level);
  assert.deepEqual({ x: cat.x, z: cat.z }, position);
  kid.destination = { x: -6, z: 10 };
  updateKid(kid, rats, cat, contactPositions(rats, cat), .1, level);
  assert.notDeepEqual({ x: cat.x, z: cat.z }, position);
  assert.deepEqual({ x: cat.x, z: cat.z }, { x: kid.x, z: kid.z });
  updateKid(kid, rats, cat, contactPositions(rats, cat), 8, level);
  assert.equal(cat.heldByKid, false);
  assert.ok(kid.cooldown > 0);
  const released = { x: cat.x, z: cat.z };
  updateGame(rats, cat, .1, level);
  assert.notDeepEqual({ x: cat.x, z: cat.z }, released);
});

test("when the child stops a cat carrying a rat, the rat is released instead of being trapped", () => {
  const level = openLevel();
  const kid = { ...createKid(level), x: -10, z: 10 };
  const cat: Cat = { x: -11.5, z: 10, speed: CAT_START_SPEED, carrying: "rat" };
  const rat = ratAt(-11.5, 10);
  rat.state = "carried";
  const rats = new Map([[rat.id, rat]]);
  const before = contactPositions(rats, cat);
  cat.x = -11;
  rat.x = cat.x;
  updateKid(kid, rats, cat, before, .05, level);
  assert.equal(cat.heldByKid, true);
  assert.equal(cat.carrying, null);
  assert.equal(rat.state, "free");
});

test("two children spawn apart", () => {
  const level = openLevel();
  const boy = createKid(level);
  const girl = createKid(level, boy);
  assert.ok(Math.hypot(girl.x - boy.x, girl.z - boy.z) > 2);
});

test("a second child cannot take a cat held by the first child", () => {
  const level = openLevel();
  const boy = { ...createKid(level), x: -10, z: 10 };
  const girl = { ...createKid(level), x: -10, z: 10 };
  const cat: Cat = { x: -11.8, z: 10, speed: CAT_START_SPEED, carrying: null };
  const rats = new Map<string, Rat>();
  const previous = contactPositions(rats, cat);
  cat.x = -11.35;
  updateKid(boy, rats, cat, previous, .05, level);
  updateKid(girl, rats, cat, previous, .05, level);
  assert.ok(boy.playRemaining > 0);
  assert.equal(girl.playRemaining, 0);
  assert.equal(cat.heldByKid, true);
});

test("releasing the cat prevents the other child immediately picking it up", () => {
  const level = openLevel();
  const boy = { ...createKid(level), x: -10, z: 10, playRemaining: .05 };
  const girl = { ...createKid(level), x: -10, z: 10 };
  const cat: Cat = { x: -10, z: 10, speed: CAT_START_SPEED, carrying: null, heldByKid: true };
  const rats = new Map<string, Rat>();
  const previous = { cat: { x: -11.8, z: 10 }, rats: new Map<string, { x: number; z: number }>() };
  updateKid(boy, rats, cat, previous, .05, level, [], [girl]);
  updateKid(girl, rats, cat, previous, .05, level, [], [boy]);
  assert.equal(cat.heldByKid, false);
  assert.equal(girl.playRemaining, 0);
  assert.ok(boy.cooldown > 0 && girl.cooldown > 0);
});

test("two children cannot carry the same rat", () => {
  const level = openLevel();
  const boy = { ...createKid(level), x: -10, z: 10 };
  const girl = { ...createKid(level), x: -10, z: 10 };
  const rat = ratAt(-11.5, 10);
  const rats = new Map([[rat.id, rat]]);
  const cat: Cat = { x: 20, z: -15, speed: CAT_START_SPEED, carrying: null };
  const previous = contactPositions(rats, cat);
  rat.x = -11.2;
  updateKid(boy, rats, cat, previous, .05, level);
  updateKid(girl, rats, cat, previous, .05, level);
  assert.equal(boy.carrying, rat.id);
  assert.equal(girl.carrying, null);
});

test("a disconnected rat is released safely from the child", () => {
  const kid = { ...createKid(openLevel()), x: -10, z: 10, carrying: "rat" };
  const rat = ratAt(-10, 10);
  rat.state = "carried";
  assert.equal(releaseKidRat(kid, rat), true);
  assert.equal(kid.carrying, null);
  assert.equal(rat.state, "free");
  assert.deepEqual({ x: rat.x, z: rat.z }, { x: -10, z: 10 });
});
