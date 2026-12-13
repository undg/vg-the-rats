import { test } from "node:test";
import assert from "node:assert/strict";
import { soundLoops } from "./sound-loops";
import { defaultLevelRuntime } from "./level-runtime";
import type { Cat, Rat } from "./game";

test("loops follow server movement, milk proximity and cat activity", () => {
  const bowl = defaultLevelRuntime.milkBowls[0];
  const rat: Rat = { id: "r", name: "Rat", x: bowl.x, z: bowl.z, dx: 0, dz: 0, vx: 0, vz: 0, score: 0, state: "free" };
  const cat: Cat = { x: 1, z: 2, speed: 1, carrying: null, relax: { activity: "sleep", phase: "rest", destination: { x: 1, z: 2 }, remaining: 3 } };
  const previous = new Map([[rat.id, { x: rat.x - 1, z: rat.z }]]);
  assert.deepEqual(soundLoops([rat], cat, previous, defaultLevelRuntime).map((loop) => loop.sound), ["ratFootsteps", "catSleeping"]);
  previous.set(rat.id, { x: rat.x, z: rat.z });
  cat.relax!.activity = "drink";
  assert.deepEqual(soundLoops([rat], cat, previous, defaultLevelRuntime).map((loop) => loop.sound), ["ratDrinking", "catDrinking"]);
  rat.state = "carried";
  cat.heldByKid = true;
  assert.deepEqual(soundLoops([rat], cat, previous, defaultLevelRuntime), []);
});
