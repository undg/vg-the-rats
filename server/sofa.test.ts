import { test } from "node:test";
import { strict as assert } from "node:assert";
import { CAT_ITEMS, CAT_RADIUS, OBSTACLES, RAT_RADIUS } from "../shared/level";
import { isBlocked } from "../shared/collision";
import { CAT_START_SPEED, SOFA_HEIGHT, catHeight, ratHeight, releaseCarriedRat, removeRat, updateGame, type Rat, type Cat } from "./game";

const sofa = CAT_ITEMS.find((item) => item.type === "sofa")!;
const front = sofa.z + sofa.depth / 2;
function ratAt(id: string, x: number = sofa.x, z: number = sofa.z): Rat {
  return { id, name: id, x, z, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "roof", surface: "sofa" };
}
function catAt(x: number = sofa.x, z: number = front + 1): Cat {
  return { x, z, carrying: null, speed: CAT_START_SPEED };
}

for (const [x, z, dx, dz] of [
  [sofa.x, front + RAT_RADIUS + .15, 0, -1],
  [sofa.x, sofa.z - sofa.depth / 2 - RAT_RADIUS - .15, 0, 1],
  [sofa.x - sofa.width / 2 - RAT_RADIUS - .15, sofa.z, 1, 0],
  [sofa.x + sofa.width / 2 + RAT_RADIUS + .15, sofa.z, -1, 0],
]) {
  test(`sofa entry from ${dx},${dz} takes .4 seconds and earns 11390 points/sec after landing`, () => {
    const rat = ratAt("rat", x, z);
    rat.state = "free"; delete rat.surface;
    rat.dx = dx; rat.dz = dz;
    const rats = new Map([[rat.id, rat]]), cat = catAt(-20, -15);
    for (let i = 0; i < 20 && rat.state === "free"; i++) updateGame(rats, cat, .05);
    assert.equal(rat.state, "jumping");
    const score = rat.score;
    updateGame(rats, cat, .2);
    assert.ok(Math.abs(ratHeight(rat) - (SOFA_HEIGHT / 2 + .8)) < 1e-9);
    updateGame(rats, cat, .2);
    assert.equal(rat.state, "roof");
    assert.equal(rat.surface, "sofa");
    assert.equal(ratHeight(rat), SOFA_HEIGHT);
    assert.equal(rat.score, score);
    rat.dx = rat.dz = rat.vx = rat.vz = 0;
    updateGame(rats, cat, .1);
    assert.ok(Math.abs(rat.score - score - 1139) < 1e-9);
    rat.dx = -dx; rat.dz = -dz;
    for (let i = 0; i < 20 && rat.state === "roof"; i++) updateGame(rats, cat, .05);
    assert.equal(rat.state, "jumping");
    const launchScore = rat.score;
    updateGame(rats, cat, .2);
    assert.equal(rat.state, "jumping");
    updateGame(rats, cat, .2);
    assert.equal(rat.state, "free");
    assert.equal(ratHeight(rat), 0);
    assert.equal(rat.score, launchScore);
    assert.equal(isBlocked(rat, OBSTACLES, RAT_RADIUS), false);
    updateGame(rats, cat, .05);
    assert.equal(rat.state, "free", "outward steering must not trigger another ascent");
  });
}

test("cat prioritizes sofa rats over a nearer ordinary floor rat", () => {
  const roof = ratAt("sofa");
  const floor = ratAt("floor", sofa.x, front + 2.5);
  floor.state = "free"; delete floor.surface;
  const cat = catAt(sofa.x, front + 2);
  updateGame(new Map([[floor.id, floor], [roof.id, roof]]), cat, .05);
  assert.ok(cat.z < front + 2);
  assert.equal(floor.state, "free");
});

test("any remaining sofa rat doubles delivery movement, without stacking with a bowl target", () => {
  const payload = ratAt("carried", 6, 8); payload.state = "carried";
  const first = ratAt("first"), second = ratAt("second");
  const rats = new Map([[payload.id, payload], [first.id, first], [second.id, second]]);
  const cat = catAt(6, 8); cat.carrying = payload.id;
  for (const multiplier of [2, 2, 1]) {
    const x = cat.x, z = cat.z;
    updateGame(rats, cat, .1);
    assert.ok(Math.abs(Math.hypot(cat.x - x, cat.z - z) - cat.speed * multiplier * .1) < 1e-9);
    rats.delete(rats.has(first.id) ? first.id : second.id);
  }
  const bowl = CAT_ITEMS.find((item) => item.type === "milk-bowl")!;
  const drinking = ratAt("bowl", bowl.x, bowl.z + bowl.depth / 2 + RAT_RADIUS);
  drinking.state = "free"; delete drinking.surface;
  const hunting = catAt(drinking.x, drinking.z + 1.6);
  const z = hunting.z;
  updateGame(new Map([[drinking.id, drinking], [first.id, first]]), hunting, .1);
  assert.ok(Math.abs(z - hunting.z - hunting.speed * 2 * .1) < 1e-9);
});

test("cat jumps onto the sofa, captures multiple rats one at a time, and descends to deliver each", () => {
  const first = ratAt("first", sofa.x - .6), second = ratAt("second", sofa.x + .6);
  const safe = ratAt("safe", 0, 0); safe.surface = "cage";
  const rats = new Map([[first.id, first], [second.id, second], [safe.id, safe]]), cat = catAt();
  const captures = new Set<string>();
  let sawAscent = false, sawCarriedDescent = false;
  for (let i = 0; i < 600 && (first.state !== "caged" || second.state !== "caged"); i++) {
    updateGame(rats, cat, .05);
    if (cat.jumpProgress !== undefined) {
      assert.ok(catHeight(cat) >= 0);
      if (cat.jumpEndSurface === "sofa") {
        sawAscent = true;
        assert.equal(cat.carrying, null);
      } else if (cat.carrying) {
        sawCarriedDescent = true;
        assert.equal(rats.get(cat.carrying)!.state, "carried");
        assert.equal(rats.get(cat.carrying)!.x, cat.x);
        assert.equal(rats.get(cat.carrying)!.z, cat.z);
      }
    } else if (!cat.surface) assert.equal(isBlocked(cat, OBSTACLES, CAT_RADIUS), false);
    if (cat.carrying) captures.add(cat.carrying);
    assert.equal(safe.state, "roof");
  }
  assert.equal(sawAscent, true);
  assert.equal(sawCarriedDescent, true);
  assert.deepEqual([...captures].sort(), ["first", "second"]);
  assert.equal(first.state, "caged");
  assert.equal(second.state, "caged");
  assert.equal(cat.surface, undefined);
  assert.equal(cat.carrying, null);
  assert.equal(cat.speed, CAT_START_SPEED);
});

test("a rat leaving while the cat ascends cannot be captured in midair", () => {
  const rat = ratAt("rat", sofa.x, front - .1);
  const rats = new Map([[rat.id, rat]]), cat = catAt();
  for (let i = 0; i < 60 && cat.jumpProgress === undefined; i++) updateGame(rats, cat, .05);
  assert.equal(cat.jumpEndSurface, "sofa");
  rat.dz = 1;
  let sawAirborneRat = false;
  for (let i = 0; i < 30 && rat.state !== "free"; i++) {
    updateGame(rats, cat, .05);
    if (rat.state === "jumping") {
      sawAirborneRat = true;
      assert.equal(cat.carrying, null);
    }
  }
  assert.equal(sawAirborneRat, true);
  assert.equal(rat.state, "free");
  rat.dz = rat.vz = 0;
  for (let i = 0; i < 100 && rat.state === "free"; i++) updateGame(rats, cat, .05);
  assert.equal(rat.state, "carried");
  assert.equal(cat.surface, undefined);
  assert.equal(cat.jumpProgress, undefined);
});

test("disconnect release preserves the sofa or the remaining descent trajectory", () => {
  for (const airborne of [false, true]) {
    const rat = ratAt("rat");
    const rats = new Map([[rat.id, rat]]), cat = catAt();
    for (let i = 0; i < 80 && !cat.carrying; i++) updateGame(rats, cat, .05);
    assert.equal(rat.state, "carried");
    if (airborne) { updateGame(rats, cat, .05); updateGame(rats, cat, .1); }
    const height = catHeight(cat);
    removeRat(rats, cat, rat.id);
    releaseCarriedRat(rat, cat);
    assert.equal(ratHeight(rat), height);
    assert.equal(rat.state, airborne ? "jumping" : "roof");
    assert.equal(cat.carrying, null);
    const isolated = catAt(-20, -15);
    rats.set(rat.id, rat);
    updateGame(rats, isolated, airborne ? .3 : .05);
    assert.equal(rat.state, airborne ? "free" : "roof");
    if (airborne) assert.equal(isBlocked(rat, OBSTACLES, RAT_RADIUS), false);
    else assert.equal(rat.surface, "sofa");
  }
});
