import { test } from "node:test";
import { strict as assert } from "node:assert";
import * as THREE from "three";
import { createSofa, SOFA } from "./sofa";

test("sofa model fits its declared footprint and sits on the floor", () => {
  const bounds = new THREE.Box3().setFromObject(createSofa());
  assert.ok(Math.abs(bounds.min.x + SOFA.width / 2) < 1e-6);
  assert.ok(Math.abs(bounds.max.x - SOFA.width / 2) < 1e-6);
  assert.ok(Math.abs(bounds.min.z + SOFA.depth / 2) < 1e-6);
  assert.ok(Math.abs(bounds.max.z - SOFA.depth / 2) < 1e-6);
  assert.ok(Math.abs(bounds.min.y) < 1e-6);
  assert.ok(Math.abs(bounds.max.y - SOFA.height) < 1e-6);
});
