import { test } from "node:test";
import { strict as assert } from "node:assert";
import { CAT_ITEMS, CAT_RADIUS, OBSTACLES } from "../shared/level";
import { isBlocked } from "../shared/collision";
import { CAT_START_SPEED, SOFA_HEIGHT, catHeight, updateGame, type Cat, type Rat } from "./game";

const sofa = CAT_ITEMS.find((item) => item.type === "sofa")!;

test("idle cat jumps onto the sofa to finish sleeping before pursuing newly arrived rats", () => {
  const z = sofa.z + sofa.depth / 2 + CAT_RADIUS + .25;
  const cat: Cat = { x: sofa.x, z, speed: CAT_START_SPEED, carrying: null,
    relax: { activity: "sleep", phase: "travel", destination: { x: sofa.x, z }, remaining: 0 } };
  const rats = new Map<string, Rat>();
  updateGame(rats, cat, .05);
  assert.equal(cat.jumpEndSurface, "sofa");
  assert.equal(cat.relax?.phase, "rest");
  const duration = cat.relax!.remaining;
  updateGame(rats, cat, .2);
  assert.ok(catHeight(cat) > SOFA_HEIGHT);
  updateGame(rats, cat, .2);
  assert.equal(cat.surface, "sofa");
  assert.equal(catHeight(cat), SOFA_HEIGHT);
  assert.equal(cat.relax?.remaining, duration, "sleep timer starts after landing");
  const bonus: Rat = { id: "sofa", name: "Rat", x: sofa.x + .8, z: sofa.z, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "roof", surface: "sofa" };
  const floor: Rat = { ...bonus, id: "floor", x: sofa.x, z: sofa.z + 3, state: "free" };
  delete floor.surface;
  rats.set(bonus.id, bonus); rats.set(floor.id, floor);
  for (let i = 0; i < 180 && cat.relax?.phase === "rest"; i++) {
    updateGame(rats, cat, .05);
    assert.equal(cat.x, sofa.x);
    assert.equal(cat.z, sofa.z);
    assert.equal(cat.carrying, null);
    assert.equal(bonus.state, "roof");
    assert.equal(floor.state, "free");
  }
  assert.equal(cat.relax?.phase, "travel");
  updateGame(rats, cat, .05);
  assert.equal(cat.carrying, bonus.id);
  assert.equal(floor.state, "free");
});

test("waking without targets descends safely and keeps the next relaxation activity", () => {
  const cat: Cat = { x: sofa.x, z: sofa.z, surface: "sofa", speed: CAT_START_SPEED, carrying: null,
    relax: { activity: "sleep", phase: "rest", destination: { x: sofa.x, z: sofa.z }, remaining: .05 } };
  const rats = new Map<string, Rat>();
  updateGame(rats, cat, .05);
  const nextActivity = cat.relax;
  assert.notEqual(nextActivity?.activity, "sleep");
  assert.equal(nextActivity?.phase, "travel");
  updateGame(rats, cat, .05);
  assert.equal(cat.jumpStartY, SOFA_HEIGHT);
  assert.equal(cat.jumpEndY, 0);
  assert.equal(cat.relax, nextActivity);
  updateGame(rats, cat, .2);
  updateGame(rats, cat, .2);
  assert.equal(cat.surface, undefined);
  assert.equal(cat.jumpProgress, undefined);
  assert.equal(catHeight(cat), 0);
  assert.equal(isBlocked(cat, OBSTACLES, CAT_RADIUS), false);
  assert.equal(cat.relax, nextActivity);
});
