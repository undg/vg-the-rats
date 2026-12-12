import { test } from "node:test";
import { strict as assert } from "node:assert";
import { defaultLevelDesign } from "../shared/level-design";
import { createLevelRuntime } from "./level-runtime";
import { CAT_START_SPEED, catHeight, ratHeight, updateGame, type Cat, type Rat } from "./game";
import { relaxCat } from "./cat-relax";

function levelWithBed() {
  const design = defaultLevelDesign();
  design.objects = design.objects.filter((object) => object.type !== "wall");
  const bed = design.objects.find((object) => object.type === "cat-bed")!;
  bed.x = -14; bed.z = 12;
  return createLevelRuntime(design);
}
function ratAt(x: number, z: number): Rat {
  return { id: "rat", name: "Rat", x, z, dx: 0, dz: 0, vx: 0, vz: 0, state: "free", score: 0 };
}

test("a rat can jump onto the cat bed, earn the sofa bonus, and jump off", () => {
  const level = levelWithBed();
  const rat = ratAt(-16.5, 12);
  rat.dx = 1;
  const cat: Cat = { x: 20, z: 15, speed: CAT_START_SPEED, carrying: null, heldByKid: true };
  const rats = new Map([[rat.id, rat]]);
  for (let i = 0; i < 30 && rat.state !== "roof"; i++) updateGame(rats, cat, .05, level);
  assert.equal(rat.state, "roof");
  assert.equal(rat.surfaceId, "cat-bed");
  assert.equal(ratHeight(rat), .8);
  rat.dx = rat.vx = 0;
  const score = rat.score;
  updateGame(rats, cat, .1, level);
  assert.equal(rat.score - score, 1139);
  rat.dx = 1;
  for (let i = 0; i < 40; i++) updateGame(rats, cat, .05, level);
  assert.equal(rat.state, "free");
  assert.ok(rat.x > -12);
});

test("the cat chases a rat on the bed and jumps up to catch it", () => {
  const level = levelWithBed();
  const rat = ratAt(-14, 12);
  rat.state = "roof"; rat.surface = "sofa"; rat.surfaceId = "cat-bed";
  const cat: Cat = { x: -19, z: 12, speed: CAT_START_SPEED, carrying: null };
  const rats = new Map([[rat.id, rat]]);
  for (let i = 0; i < 300 && cat.carrying !== rat.id; i++) updateGame(rats, cat, .05, level);
  assert.equal(cat.carrying, rat.id);
  assert.equal(cat.surfaceId, "cat-bed");
  assert.equal(catHeight(cat), .8);
});

for (const type of ["cat-bed", "sofa"] as const) {
  test(`the cat approaches a ${type} around a wall instead of jumping through it`, () => {
    const design = defaultLevelDesign();
    design.objects = design.objects.filter((object) => object.type !== "wall");
    const furniture = design.objects.find((object) => object.type === type)!;
    furniture.x = -14; furniture.z = 4;
    design.objects.push({ id: "blocking-wall", type: "wall", x: -14, z: 2, rotation: 0, length: 10 });
    const level = createLevelRuntime(design);
    const rat = ratAt(-14, 4);
    rat.state = "roof"; rat.surface = "sofa"; rat.surfaceId = furniture.id;
    const cat: Cat = { x: -14, z: 0, speed: CAT_START_SPEED, carrying: null };
    const rats = new Map([[rat.id, rat]]);
    let jumped = false;
    for (let i = 0; i < 600 && !cat.carrying; i++) {
      updateGame(rats, cat, .05, level);
      if (cat.jumpEndSurface === "sofa") {
        jumped = true;
        assert.ok(cat.jumpStart!.z > 2.15, "jump must start on the furniture side of the wall");
      }
    }
    assert.equal(jumped, true);
    assert.equal(cat.carrying, rat.id);
  });
}

test("the cat sleeps on a nearby cat bed", () => {
  const level = levelWithBed();
  const cat: Cat = { x: -19, z: 12, speed: CAT_START_SPEED, carrying: null };
  relaxCat(cat, 0, () => .26, level);
  assert.equal(cat.relax?.activity, "sleep");
  for (let i = 0; i < 300 && cat.surfaceId !== "cat-bed"; i++) updateGame(new Map(), cat, .05, level);
  assert.equal(cat.surfaceId, "cat-bed");
  assert.equal(cat.relax?.phase, "rest");
  assert.equal(catHeight(cat), .8);
});
