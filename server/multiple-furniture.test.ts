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

test("the cat chooses the nearest bowl when it wants a drink", () => {
  const level = levelWithExtraFurniture();
  const cat: Cat = { x: 17, z: -8, speed: CAT_START_SPEED, carrying: null };
  relaxCat(cat, 0, () => 0, level);
  assert.equal(cat.relax?.activity, "drink");
  assert.equal(cat.relax?.destination.x, 17);
  assert.ok(cat.relax!.destination.z < -10);
});
