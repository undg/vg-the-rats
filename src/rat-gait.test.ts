import { test } from "node:test";
import { strict as assert } from "node:assert";
import { ratLegPose, RAT_STRIDE_LENGTH, RAT_UPPER_LEG, RAT_LOWER_LEG } from "./rat-gait";

function paw(phase: number, index: number, weight = 1) {
  const pose = ratLegPose(phase, index, weight);
  return {
    y: .25 - RAT_UPPER_LEG * Math.cos(pose.hip) - RAT_LOWER_LEG * Math.cos(pose.hip + pose.knee),
    z: -RAT_UPPER_LEG * Math.sin(pose.hip) - RAT_LOWER_LEG * Math.sin(pose.hip + pose.knee),
    tilt: pose.hip + pose.knee + pose.ankle,
  };
}

test("diagonal paws alternate between planting and lifting", () => {
  const phase = Math.PI / 2;
  assert.ok(Math.abs(paw(phase, 0).y - .07) < 1e-9);
  assert.ok(Math.abs(paw(phase, 3).y - .07) < 1e-9);
  assert.ok(paw(phase, 1).y > .12);
  assert.ok(paw(phase, 2).y > .12);
});

test("folded hind knees and front elbows bend in opposite directions", () => {
  assert.ok(ratLegPose(0, 0, 0).knee > 0);
  assert.ok(ratLegPose(0, 1, 0).knee < 0);
  for (let index = 0; index < 4; index++) {
    const resting = paw(1.2, index, 0);
    assert.ok(Math.abs(resting.y - .07) < 1e-9);
    assert.ok(Math.abs(resting.z) < 1e-9);
  }
});

test("planted paws cancel body travel without lifting or tipping", () => {
  const initial = paw(0, 0);
  for (const cycle of [.1, .2, .3, .499]) {
    const foot = paw(cycle * 2 * Math.PI, 0);
    assert.ok(Math.abs(foot.y - .07) < 1e-9);
    assert.ok(Math.abs(foot.z + cycle * RAT_STRIDE_LENGTH - initial.z) < 1e-9);
    assert.ok(Math.abs(foot.tilt) < 1e-9);
  }
});

test("articulated legs keep paws low and level throughout the scurry", () => {
  for (let step = 0; step <= 100; step++) {
    for (let index = 0; index < 4; index++) {
      const foot = paw(step / 100 * 2 * Math.PI, index);
      assert.ok(foot.y >= .07 - 1e-9 && foot.y <= .125 + 1e-9);
      assert.ok(Math.abs(foot.tilt) < 1e-9);
    }
  }
});
