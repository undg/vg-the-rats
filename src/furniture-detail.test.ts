import { test } from "node:test";
import { strict as assert } from "node:assert";
import { Box3 } from "three";
import { createDishwasher, createWashingMachine } from "./kitchen";
import { createChair } from "./rat-furniture";

test("appliance controls sit in front of the panel and body", () => {
  for (const model of [createDishwasher(), createWashingMachine()]) {
    const [body, panel, button] = model.children.map((child) => new Box3().setFromObject(child));
    assert.ok(body.max.z < panel.max.z);
    assert.ok(panel.max.z < button.max.z);
  }
});

test("chair feet and back trim do not overlap their wooden supports", () => {
  const chair = createChair();
  const bounds = chair.children.map((child) => new Box3().setFromObject(child));
  for (let i = 0; i < 12; i += 3) {
    assert.ok(Math.abs(bounds[i].max.y - bounds[i + 1].min.y) < 1e-6);
    assert.ok(Math.abs(bounds[i + 1].max.y - bounds[i + 2].min.y) < 1e-6);
  }
  assert.ok(Math.abs(bounds[14].max.y - bounds[19].min.y) < 1e-6);
});
