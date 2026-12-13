import { test } from "node:test";
import { strict as assert } from "node:assert";
import * as THREE from "three";
import { defaultLevelDesign } from "../shared/level-design";
import { levelFootprints } from "../shared/level-geometry";
import { createLevelObjects } from "./cat-items";
import { createCardboardBox, createRatTunnel } from "./rat-furniture";

test("level rendering uses object positions and rotations without rendering the cat marker", () => {
  const design = defaultLevelDesign();
  const sofa = design.objects.find((item) => item.type === "sofa")!;
  sofa.x = 3; sofa.z = -4; sofa.rotation = 90;
  const group = createLevelObjects(design);
  assert.equal(group.children.length, design.objects.length - 1);
  const index = design.objects.filter((item) => item.type !== "cat").indexOf(sofa);
  assert.equal(group.children[index].position.x, 3);
  assert.equal(group.children[index].position.z, -4);
  assert.equal(group.children[index].rotation.y, Math.PI / 2);
});

test("new furniture models fit their rotated designer footprints", () => {
  const design = defaultLevelDesign();
  for (const type of ["table", "chair", "cardboard-box", "low-shelf", "rat-tunnel", "fridge", "sink", "dishwasher", "washing-machine"] as const) {
    design.objects.push({ id: type, type, x: -16, z: 12, rotation: 90 });
  }
  const scene = createLevelObjects(design);
  scene.updateMatrixWorld(true);
  const rendered = design.objects.filter((object) => object.type !== "cat");
  for (const footprint of levelFootprints(design).filter((box) => ["table", "chair", "cardboard-box", "low-shelf", "rat-tunnel", "fridge", "sink", "dishwasher", "washing-machine"].includes(box.type))) {
    const model = scene.children[rendered.findIndex((object) => object.id === footprint.id)];
    const bounds = new THREE.Box3().setFromObject(model);
    assert.ok(Math.abs(bounds.min.x - footprint.minX) < 1e-6, footprint.type);
    assert.ok(Math.abs(bounds.max.x - footprint.maxX) < 1e-6, footprint.type);
    assert.ok(Math.abs(bounds.min.z - footprint.minZ) < 1e-6, footprint.type);
    assert.ok(Math.abs(bounds.max.z - footprint.maxZ) < 1e-6, footprint.type);
  }
});

test("milk bowl details stay within the shared footprint", () => {
  const design = defaultLevelDesign();
  const bowl = design.objects.find((object) => object.type === "milk-bowl")!;
  const models = createLevelObjects(design);
  const index = design.objects.filter((object) => object.type !== "cat").indexOf(bowl);
  const bounds = new THREE.Box3().setFromObject(models.children[index]);
  assert.ok(bounds.min.x >= bowl.x - .801 && bounds.max.x <= bowl.x + .801);
  assert.ok(bounds.min.z >= bowl.z - .801 && bounds.max.z <= bowl.z + .801);
  assert.ok(Math.abs(bounds.min.y) < 1e-6);
});

test("cardboard box entrances remain open beneath the lid", () => {
  const box = createCardboardBox();
  box.updateMatrixWorld(true);
  const ray = (y: number) => new THREE.Raycaster(new THREE.Vector3(0, y, -2), new THREE.Vector3(0, 0, 1)).intersectObject(box, true);
  assert.equal(ray(.5).length, 0);
  assert.ok(ray(1.25).length > 0);
});

test("rounded rat tunnel stays open through both ends", () => {
  const tunnel = createRatTunnel();
  tunnel.updateMatrixWorld(true);
  const ray = (z: number, y: number) => new THREE.Raycaster(new THREE.Vector3(-2, y, z), new THREE.Vector3(1, 0, 0)).intersectObject(tunnel, true);
  assert.equal(ray(0, .5).length, 0);
  assert.ok(ray(.85, .5).length > 0);
  assert.ok(ray(0, 1.2).length > 0);
});

test("rendered wall has a low opening where a rotated tunnel crosses it", () => {
  const design = defaultLevelDesign();
  design.objects.push({ id: "test-wall", type: "wall", x: -16, z: 12, rotation: 0, length: 6 });
  design.objects.push({ id: "test-tunnel", type: "rat-tunnel", x: -16, z: 12, rotation: 90 });
  const scene = createLevelObjects(design);
  scene.updateMatrixWorld(true);
  const wall = scene.children[scene.children.length - 2];
  const ray = (x: number, y: number) => new THREE.Raycaster(new THREE.Vector3(x, y, 10), new THREE.Vector3(0, 0, 1)).intersectObject(wall, true);
  assert.equal(ray(-16, .5).length, 0);
  assert.ok(ray(-16, 2).length > 0);
  assert.ok(ray(-14, .5).length > 0);
});
