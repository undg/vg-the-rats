import { test } from "node:test";
import { strict as assert } from "node:assert";
import { childBodyPose, childLegPose, CHILD_STRIDE_LENGTH } from "./child-gait";

test("the torso shifts over each supporting foot and steadies when cradling a rat", () => {
  const left = childBodyPose(Math.PI / 2, 1, false);
  const right = childBodyPose(3 * Math.PI / 2, 1, false);
  assert.ok(left.sway < 0 && right.sway > 0);
  assert.ok(left.rise > childBodyPose(0, 1, false).rise);
  assert.ok(Math.abs(childBodyPose(0, 1, true).shoulders) < Math.abs(childBodyPose(0, 1, false).shoulders));
});

function footPosition(phase: number, weight = 1) {
  const pose = childLegPose(phase, weight);
  return {
    y: 1.03 - .15 * weight - .42 * Math.cos(pose.hip) - .43 * Math.cos(pose.hip + pose.knee),
    z: -.42 * Math.sin(pose.hip) - .43 * Math.sin(pose.hip + pose.knee),
    tilt: pose.hip + pose.knee + pose.ankle,
  };
}

test("the planted foot stays at ground height and cancels forward body travel", () => {
  const first = footPosition(0);
  for (const cycle of [.1, .2, .3, .499]) {
    const foot = footPosition(cycle * 2 * Math.PI);
    assert.ok(Math.abs(foot.y - .18) < 1e-9);
    assert.ok(Math.abs(foot.z + cycle * CHILD_STRIDE_LENGTH - first.z) < 1e-9);
    assert.ok(Math.abs(foot.tilt) < 1e-9);
  }
});

test("the swing foot lifts, bends its knee backwards, then lands level", () => {
  const phase = .75 * 2 * Math.PI;
  assert.ok(footPosition(phase).y > .25);
  assert.ok(childLegPose(phase, 1).knee > 0);
  assert.ok(Math.abs(footPosition(phase).tilt) < 1e-9);
  const landing = footPosition(2 * Math.PI);
  const start = footPosition(0);
  assert.ok(Math.abs(landing.y - .18) < 1e-9);
  assert.ok(Math.abs(landing.z - start.z) < 1e-9);
});

test("foot velocity stays continuous through toe-off and landing", () => {
  const delta = 1e-5;
  for (const phase of [Math.PI, 2 * Math.PI]) {
    const before = (footPosition(phase).z - footPosition(phase - delta).z) / delta;
    const after = (footPosition(phase + delta).z - footPosition(phase).z) / delta;
    assert.ok(Math.abs(before - after) < 1e-4);
  }
});

test("the swinging foot accelerates then decelerates without dipping below ground", () => {
  const velocity = (cycle: number) => {
    const phase = cycle * 2 * Math.PI;
    return (footPosition(phase + .00001).z - footPosition(phase).z) / .00001;
  };
  assert.ok(velocity(.75) > velocity(.65));
  assert.ok(velocity(.75) > velocity(.85));
  for (let step = 0; step <= 100; step++) {
    const cycle = .5 + step / 200;
    const expectedHeight = .18 + Math.sin((cycle - .5) * 2 * Math.PI) ** 2 * .09;
    assert.ok(Math.abs(footPosition(cycle * 2 * Math.PI).y - expectedHeight) < 1e-9);
  }
});

test("stopping returns both feet to a straight neutral stance", () => {
  for (const phase of [0, 1, 3, 5]) {
    const foot = footPosition(phase, 0);
    assert.ok(Math.abs(foot.y - .18) < 1e-9);
    assert.ok(Math.abs(foot.z) < 1e-9);
    assert.ok(Math.abs(foot.tilt) < 1e-9);
  }
});
