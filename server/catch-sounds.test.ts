import { test } from "node:test";
import assert from "node:assert/strict";
import { captureCarriers, catchSounds, cageSound } from "./catch-sounds";
import { CAT_START_SPEED, updateGame, type Cat, type Rat } from "./game";
import { defaultLevelRuntime } from "./level-runtime";

test("catch sounds are emitted only when a carrier starts a catch", () => {
  const cat = { x: 1, z: 2, carrying: null as string | null };
  const child = { x: 3, z: 4, carrying: null as string | null, playRemaining: 0 };
  const before = captureCarriers(cat, [child]);
  cat.carrying = "rat-a";
  child.carrying = "rat-b";
  child.playRemaining = 8;
  const after = captureCarriers(cat, [child]);
  assert.deepEqual(catchSounds(before, after), [
    { sound: "catCatchesRat", x: 1, z: 2 },
    { sound: "humanCatchesRat", x: 3, z: 4 },
    { sound: "humanCatchesCat", x: 3, z: 4 },
  ]);
  assert.deepEqual(catchSounds(after, after), []);
  assert.deepEqual(catchSounds(after, before), []);
});

test("cat delivery produces one cage sound, but releasing a rat does not", () => {
  const cage = defaultLevelRuntime.cage;
  const rat: Rat = { id: "rat", name: "Rat", x: cage.x + 3.2, z: cage.z, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "carried" };
  const cat: Cat = { x: rat.x, z: rat.z, speed: CAT_START_SPEED, carrying: rat.id };
  const rats = new Map([[rat.id, rat]]);
  assert.equal(cageSound(cat.carrying, rats), undefined);
  const before = cat.carrying;
  updateGame(rats, cat, .05);
  assert.deepEqual(cageSound(before, rats), { sound: "ratCaged", x: cage.x, z: cage.z });
  assert.equal(cageSound(cat.carrying, rats), undefined);
  rat.state = "free";
  assert.equal(cageSound(before, rats), undefined);
});
