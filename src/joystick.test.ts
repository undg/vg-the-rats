import { test } from "node:test";
import { strict as assert } from "node:assert";
import { joystickMovement } from "./joystick";

test("joystick has a dead zone and scales movement with finger distance", () => {
  assert.deepEqual(joystickMovement(0, 0), { knobX: 0, knobY: 0, x: 0, z: 0 });
  assert.equal(joystickMovement(5, 0).x, 0);
  assert.equal(joystickMovement(31, 0).x, .5);
  assert.equal(joystickMovement(0, -56).z, -1);
});

test("joystick clamps the knob and movement beyond its radius", () => {
  assert.deepEqual(joystickMovement(120, 160), { knobX: 33.6, knobY: 44.800000000000004, x: .6, z: .8 });
});
