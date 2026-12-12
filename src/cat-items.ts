import * as THREE from "three";
import { CAT_ITEMS, INTERIOR_WALLS } from "../shared/level";
import { createSofa } from "./sofa";
import { createInteriorWallSegment } from "./interior-wall";
import { createCage } from "./cage";
import type { LevelDesign } from "../shared/level-design";

const material = (color: number) => new THREE.MeshStandardMaterial({ color });
const bowlMaterial = material(0x5f9fb9);
const milkMaterial = material(0xfff9e8);
const woodMaterial = material(0x8d573c);
const cushionMaterial = material(0xc77b70);
const pillowMaterial = material(0xf1c3a5);
const stoneMaterial = material(0xb69d87);
const hearthMaterial = material(0x453b39);
const fireMaterial = new THREE.MeshStandardMaterial({ color: 0xffa333, emissive: 0x8b3500 });
const flameMaterial = new THREE.MeshStandardMaterial({ color: 0xffd36a, emissive: 0x9c4c00 });

function box(group: THREE.Group, size: [number, number, number], position: [number, number, number], surface: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), surface);
  mesh.position.set(...position);
  group.add(mesh);
}

function createMilkBowl() {
  const group = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(.8, .6, .35, 24), bowlMaterial);
  bowl.position.y = .175;
  group.add(bowl);
  const milk = new THREE.Mesh(new THREE.CylinderGeometry(.69, .69, .02, 24), milkMaterial);
  milk.position.y = .36;
  group.add(milk);
  return group;
}

function createCatBed() {
  const group = new THREE.Group();
  box(group, [4, .3, 3], [0, .3, 0], woodMaterial);
  box(group, [3.5, .35, 2.5], [0, .625, 0], cushionMaterial);
  box(group, [3.5, .9, .3], [0, 1, -1.35], woodMaterial);
  box(group, [.3, .7, 3], [-1.85, .8, 0], woodMaterial);
  box(group, [.3, .7, 3], [1.85, .8, 0], woodMaterial);
  box(group, [1.1, .25, .7], [-.9, .925, -.7], pillowMaterial);
  for (const x of [-1.6, 1.6]) for (const z of [-1.1, 1.1]) box(group, [.3, .3, .3], [x, .15, z], woodMaterial);
  return group;
}

function createFireplace() {
  const group = new THREE.Group();
  box(group, [4, .3, 1.6], [0, .15, 0], stoneMaterial);
  box(group, [.55, 2.6, 1.4], [-1.65, 1.6, 0], stoneMaterial);
  box(group, [.55, 2.6, 1.4], [1.65, 1.6, 0], stoneMaterial);
  box(group, [4, .45, 1.6], [0, 3.025, 0], stoneMaterial);
  box(group, [2.8, 2.5, .25], [0, 1.55, -.55], hearthMaterial);
  box(group, [2.5, .18, .8], [0, .4, .1], hearthMaterial);
  for (const [x, size, surface] of [[-.55, .65, fireMaterial], [0, 1.1, flameMaterial], [.55, .8, fireMaterial]] as const) {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(.4, size, 5), surface);
    flame.position.set(x, .48 + size / 2, .1);
    group.add(flame);
  }
  return group;
}

const factories: Record<(typeof CAT_ITEMS)[number]["type"], () => THREE.Group> = {
  "milk-bowl": createMilkBowl,
  "cat-bed": createCatBed,
  fireplace: createFireplace,
  sofa: createSofa,
};

export function createLevelObjects(design: LevelDesign) {
  const items = new THREE.Group();
  for (const object of design.objects) {
    if (object.type === "cat") continue;
    const mesh = object.type === "cage" ? createCage() : object.type === "wall" ? createInteriorWallSegment(object.length!) : factories[object.type]();
    mesh.position.set(object.x, 0, object.z);
    mesh.rotation.y = object.rotation * Math.PI / 180;
    items.add(mesh);
  }
  return items;
}

export function createCatItems() {
  const items = new THREE.Group();
  for (const item of CAT_ITEMS) {
    const mesh = factories[item.type]();
    mesh.position.set(item.x, 0, item.z);
    items.add(mesh);
  }
  for (const { x, z, width, depth } of INTERIOR_WALLS) {
    const wall = createInteriorWallSegment(Math.max(width, depth));
    if (depth > width) wall.rotation.y = Math.PI / 2;
    wall.position.set(x, 0, z);
    items.add(wall);
  }
  return items;
}
