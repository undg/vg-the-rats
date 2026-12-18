import { test } from "node:test";
import { strict as assert } from "node:assert";
import { defaultLevelDesign, parseLevelDesign } from "../shared/level-design";
import { createLevelRuntime } from "./level-runtime";
import { CAT_START_SPEED, updateGame, type Cat, type Rat } from "./game";
import { relaxCat } from "./cat-relax";

function levelWithExtraFurniture() {
  const design = defaultLevelDesign();
  design.objects = design.objects.filter((object) => object.type !== "wall");
  design.objects.push(
    { id: "sofa-2", type: "sofa", x: -14, z: 12, rotation: 0 },
    { id: "fireplace-2", type: "fireplace", x: -12, z: -12, rotation: 0 },
    { id: "bowl-2", type: "milk-bowl", x: 17, z: -12, rotation: 0 },
  );
  return createLevelRuntime(parseLevelDesign(design));
}
function ratAt(x: number, z: number): Rat {
  return { id: "rat", name: "Rat", x, z, dx: 0, dz: 0, vx: 0, vz: 0, state: "free", score: 0 };
}

test("rats jump between nearby raised objects in their direction of travel", () => {
  const design = defaultLevelDesign();
  design.objects.push(
    { id: "first-machine", type: "washing-machine", x: -16, z: 12, rotation: 0 },
    { id: "second-machine", type: "dishwasher", x: -13.5, z: 12, rotation: 0 },
  );
  const level = createLevelRuntime(design);
  const rat = ratAt(-15.1, 12);
  rat.state = "roof"; rat.surface = "washing-machine"; rat.surfaceId = "first-machine"; rat.dx = 1;
  const cat: Cat = { x: 20, z: 15, speed: CAT_START_SPEED, carrying: null, heldByKid: true };
  const rats = new Map([[rat.id, rat]]);
  updateGame(rats, cat, .1, level);
  assert.equal(rat.state, "jumping");
  assert.equal(rat.jumpEndSurfaceId, "second-machine");
  updateGame(rats, cat, .4, level);
  assert.equal(rat.state, "roof");
  assert.equal(rat.surfaceId, "second-machine");
});

test("distant or wall-blocked objects are not jump targets", () => {
  for (const blocked of [false, true]) {
    const design = defaultLevelDesign();
    design.objects.push(
      { id: "source-machine", type: "washing-machine", x: -16, z: 12, rotation: 0 },
      { id: "target-machine", type: "dishwasher", x: blocked ? -13.5 : -12, z: 12, rotation: 0 },
    );
    if (blocked) design.objects.push({ id: "barrier", type: "wall", x: -14.7, z: 12, rotation: 90, length: 4 });
    const level = createLevelRuntime(design);
    const rat = ratAt(-15.1, 12);
    rat.state = "roof"; rat.surface = "washing-machine"; rat.surfaceId = "source-machine"; rat.dx = 1;
    const cat: Cat = { x: 20, z: 15, speed: CAT_START_SPEED, carrying: null, heldByKid: true };
    updateGame(new Map([[rat.id, rat]]), cat, .1, level);
    assert.notEqual(rat.jumpEndSurfaceId, "target-machine");
  }
});

test("a second milk bowl gives the same bonus", () => {
  const level = levelWithExtraFurniture();
  const rat = ratAt(18.4, -12);
  const cat: Cat = { x: -20, z: 15, speed: CAT_START_SPEED, carrying: null, heldByKid: true };
  updateGame(new Map([[rat.id, rat]]), cat, .1, level);
  assert.equal(rat.score, 1139);
});

test("a rat can walk on a second fireplace without being treated as on the first", () => {
  const level = levelWithExtraFurniture();
  const rat = ratAt(-12, -12);
  rat.state = "roof"; rat.surface = "fireplace"; rat.surfaceId = "fireplace-2"; rat.dx = 1;
  const cat: Cat = { x: 20, z: 15, speed: CAT_START_SPEED, carrying: null, heldByKid: true };
  updateGame(new Map([[rat.id, rat]]), cat, .1, level);
  assert.equal(rat.state, "roof");
  assert.ok(rat.x > -12 && rat.x < -10);
});

test("the cat can chase a rat on a second sofa", () => {
  const level = levelWithExtraFurniture();
  const rat = ratAt(-14, 12);
  rat.state = "roof"; rat.surface = "sofa"; rat.surfaceId = "sofa-2";
  const cat: Cat = { x: -19, z: 12, speed: CAT_START_SPEED, carrying: null };
  const rats = new Map([[rat.id, rat]]);
  for (let i = 0; i < 300 && cat.carrying !== rat.id; i++) updateGame(rats, cat, .05, level);
  assert.equal(rat.state, "carried");
  assert.equal(cat.surfaceId, "sofa-2");
});

test("a rat can climb and leave a second sofa", () => {
  const level = levelWithExtraFurniture();
  const rat = ratAt(-16.5, 12);
  rat.dx = 1;
  const cat: Cat = { x: 20, z: 15, speed: CAT_START_SPEED, carrying: null, heldByKid: true };
  const rats = new Map([[rat.id, rat]]);
  for (let i = 0; i < 30 && rat.state !== "roof"; i++) updateGame(rats, cat, .05, level);
  assert.equal(rat.state, "roof");
  assert.equal(rat.surfaceId, "sofa-2");
  for (let i = 0; i < 40; i++) updateGame(rats, cat, .05, level);
  assert.equal(rat.state, "free");
  assert.equal(rat.surfaceId, undefined);
  assert.ok(rat.x > -12);
});

test("the cat leaves one sofa to chase a rat on another", () => {
  const level = levelWithExtraFurniture();
  const rat = ratAt(10, 5);
  rat.state = "roof"; rat.surface = "sofa"; rat.surfaceId = "sofa";
  const cat: Cat = { x: -14, z: 12, surface: "sofa", surfaceId: "sofa-2", speed: CAT_START_SPEED, carrying: null };
  const rats = new Map([[rat.id, rat]]);
  for (let i = 0; i < 1000 && cat.carrying !== rat.id; i++) updateGame(rats, cat, .05, level);
  assert.equal(rat.state, "carried");
  assert.equal(cat.surfaceId, "sofa");
});

test("the cat skips a blocked sofa or cat bed and chases an accessible rat", () => {
  for (const type of ["sofa", "cat-bed"] as const) {
    const design = defaultLevelDesign();
    design.objects = design.objects.filter((object) => object.type !== "wall");
    design.objects.push({ id: "blocked-bed", type, x: -14, z: 12, rotation: 0 });
    design.objects.push({ id: "box", type: "cardboard-box", x: -14, z: 12, rotation: 0 });
    const level = createLevelRuntime(design);
    const blocked = ratAt(-14, 12);
    blocked.state = "roof"; blocked.surface = "sofa"; blocked.surfaceId = "blocked-bed";
    const free = { ...ratAt(-20, 16), id: "free" };
    const cat: Cat = { x: -20, z: 12, speed: CAT_START_SPEED, carrying: null };
    const rats = new Map([[blocked.id, blocked], [free.id, free]]);
    for (let i = 0; i < 100 && !cat.carrying; i++) updateGame(rats, cat, .05, level);
    assert.equal(cat.carrying, "free", type);
    assert.equal(blocked.state, "roof");
  }
});

test("the cat skips a floor rat trapped behind walls and chases an accessible rat", () => {
  const design = defaultLevelDesign();
  design.objects = design.objects.filter((object) => object.type !== "wall");
  for (const [id, x, z, rotation] of [["north", -14, 10, 0], ["south", -14, 14, 0], ["west", -16, 12, 90], ["east", -12, 12, 90]] as const) {
    design.objects.push({ id, type: "wall", x, z, rotation, length: 4.3 });
  }
  const level = createLevelRuntime(design);
  const trapped = ratAt(-14, 12);
  const free = { ...ratAt(-20, 16), id: "free" };
  const cat: Cat = { x: -20, z: 12, speed: CAT_START_SPEED, carrying: null };
  const rats = new Map([[trapped.id, trapped], [free.id, free]]);
  for (let i = 0; i < 100 && !cat.carrying; i++) updateGame(rats, cat, .05, level);
  assert.equal(cat.carrying, "free");
  assert.equal(trapped.state, "free");
});

test("the cat resumes pursuit when a blocked sofa becomes accessible", () => {
  const design = defaultLevelDesign();
  design.objects = design.objects.filter((object) => object.type !== "wall");
  design.objects.push({ id: "box", type: "cardboard-box", x: 10, z: 5, rotation: 0 });
  const rat = ratAt(10, 5);
  rat.state = "roof"; rat.surface = "sofa"; rat.surfaceId = "sofa";
  const cat: Cat = { x: 5, z: 5, speed: CAT_START_SPEED, carrying: null, relax: { activity: "walk", phase: "travel", destination: { x: 5, z: 10 }, remaining: 0 } };
  const rats = new Map([[rat.id, rat]]);
  updateGame(rats, cat, .05, createLevelRuntime(design));
  assert.ok(cat.relax);
  design.objects = design.objects.filter((object) => object.id !== "box");
  const level = createLevelRuntime(design);
  for (let i = 0; i < 300 && !cat.carrying; i++) updateGame(rats, cat, .05, level);
  assert.equal(cat.carrying, rat.id);
});

test("the cat chooses the nearest bowl when it wants a drink", () => {
  const level = levelWithExtraFurniture();
  const cat: Cat = { x: 17, z: -8, speed: CAT_START_SPEED, carrying: null };
  relaxCat(cat, 0, () => 0, level);
  assert.equal(cat.relax?.activity, "drink");
  assert.equal(cat.relax?.destination.x, 17);
  assert.ok(cat.relax!.destination.z < -10);
});
