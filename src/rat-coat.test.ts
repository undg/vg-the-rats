import { test } from "node:test";
import { strict as assert } from "node:assert";
import * as THREE from "three";
import { coatWeights, createRatCoat } from "./rat-coat";

test("irregular coat patches use all three colours and remain spatially continuous", () => {
  const dominant = new Set<number>();
  let differentSeed = false;
  for (let x = -.5; x <= .5; x += .07) for (let z = -.8; z <= .8; z += .07) {
    const weights = coatWeights(x, .5, z, 123);
    if (weights.some((weight, index) => Math.abs(weight - coatWeights(x, .5, z, 456)[index]) > .01)) differentSeed = true;
    assert.ok(Math.abs(weights.reduce((sum, weight) => sum + weight, 0) - 1) < 1e-9);
    assert.ok(weights.every((weight) => weight >= 0 && weight <= 1));
    dominant.add(weights.indexOf(Math.max(...weights)));
    const nearby = coatWeights(x + 1e-6, .5, z, 123);
    assert.ok(weights.every((weight, index) => Math.abs(weight - nearby[index]) < .001));
  }
  assert.equal(dominant.size, 3);
  assert.deepEqual(coatWeights(.2, .4, -.1, 123), coatWeights(.2, .4, -.1, 123));
  assert.equal(differentSeed, true);
});

test("palette updates recolour fur without changing geometry or pink skin", () => {
  const group = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial();
  const skin = new THREE.MeshStandardMaterial({ color: 0xe99c9e });
  const sphere = new THREE.SphereGeometry(1, 8, 6);
  const body = new THREE.Mesh(sphere, fur);
  const nose = new THREE.Mesh(sphere, skin);
  group.add(body, nose);
  const coat = createRatCoat(group, fur, ["#000000", "#ffffff", "#9b6b49"], "rat-one");
  try {
    const geometry = body.geometry;
    const before = Array.from(geometry.getAttribute("color").array);
    coat.update(["#ffffff", "#ffffff", "#ffffff"]);
    assert.equal(body.geometry, geometry);
    assert.notDeepEqual(Array.from(geometry.getAttribute("color").array), before);
    assert.ok(Array.from(geometry.getAttribute("color").array).every((value) => Math.abs(value - 1) < 1e-6));
    assert.equal(nose.geometry, sphere);
    assert.equal(skin.color.getHex(), 0xe99c9e);
    const attribute = geometry.getAttribute("color");
    assert.ok(attribute instanceof THREE.BufferAttribute);
    const version = attribute.version;
    coat.update(["#ffffff", "#ffffff", "#ffffff"]);
    assert.equal(attribute.version, version);
  } finally {
    coat.dispose(); sphere.dispose(); fur.dispose(); skin.dispose();
  }
});
