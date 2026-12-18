import * as THREE from "three";
import { CAT_ITEMS, INTERIOR_WALLS } from "../shared/level";
import { fabric } from "./surface-textures";
import { createSofa } from "./sofa";
import { Fireplace } from "./fireplace";
import { createFridge, createSink, createDishwasher, createWashingMachine } from "./kitchen";
import { createInteriorWallSegment } from "./interior-wall";
import { createCage } from "./cage";
import type { LevelDesign, LevelObject } from "../shared/level-design";
import { levelFootprints } from "../shared/level-geometry";
import { wallRatSegments, wallTunnelOpenings } from "../shared/rat-obstacles";
import type { CollisionBox } from "../shared/collision";
import { createTable, createChair, createCardboardBox, createLowShelf, createRatTunnel } from "./rat-furniture";

const material = (color: number) => new THREE.MeshStandardMaterial({ color });
const bowlMaterial = new THREE.MeshStandardMaterial({ color: 0x5f9fb9, roughness: .38 });
const bowlTrim = material(0xd8edf0);
const milkMaterial = new THREE.MeshStandardMaterial({ color: 0xfff9e8, roughness: .4 });
const cushionMaterial = fabric(0xc77b70);
const pillowMaterial = fabric(0xf1c3a5);

function box(group: THREE.Group, size: [number, number, number], position: [number, number, number], surface: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), surface);
  mesh.position.set(...position);
  group.add(mesh);
}

function createMilkBowl() {
  const group = new THREE.Group();
  const profile = [
    [0, 0], [.52, 0], [.6, .04], [.75, .3], [.76, .34],
    [.7, .34], [.68, .29], [.54, .07], [0, .07],
  ].map(([radius, height]) => new THREE.Vector2(radius, height));
  group.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 48), bowlMaterial));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.73, .035, 12, 48), bowlTrim);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = .34;
  group.add(rim);
  const milk = new THREE.Mesh(new THREE.CircleGeometry(.67, 48), milkMaterial);
  milk.rotation.x = -Math.PI / 2;
  milk.position.y = .28;
  group.add(milk);
  // A small paw print decorates the front of the ceramic bowl.
  for (const [x, y, radius] of [[0, .135, .07], [-.09, .215, .028], [-.03, .245, .028], [.03, .245, .028], [.09, .215, .028]]) {
    const mark = new THREE.Mesh(new THREE.CircleGeometry(radius, 16), bowlTrim);
    mark.position.set(x, y, .73);
    group.add(mark);
  }
  return group;
}

function createCatBed() {
  const group = new THREE.Group();
  const oval = (size: [number, number, number], position: [number, number, number], surface: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), surface);
    mesh.scale.set(...size);
    mesh.position.set(...position);
    group.add(mesh);
  };
  oval([2, .3, 1.5], [0, .3, 0], cushionMaterial);
  oval([1.7, .22, 1.2], [0, .54, 0], pillowMaterial);
  const bolster = new THREE.Mesh(new THREE.TorusGeometry(1.62, .38, 24, 80), cushionMaterial);
  bolster.rotation.x = Math.PI / 2;
  bolster.scale.set(1, .75, .92);
  bolster.position.y = .55;
  group.add(bolster);
  const piping = new THREE.Mesh(new THREE.TorusGeometry(1.62, .022, 8, 80), pillowMaterial);
  piping.rotation.x = Math.PI / 2;
  piping.scale.y = .75;
  piping.position.y = .89;
  group.add(piping);
  oval([.55, .14, .35], [-.65, .77, -.45], pillowMaterial);
  return group;
}

const factories: Record<Exclude<LevelObject["type"], "cat" | "cage" | "wall">, () => THREE.Group> = {
  "milk-bowl": createMilkBowl,
  "cat-bed": createCatBed,
  fireplace: () => new Fireplace(),
  sofa: createSofa,
  table: createTable,
  chair: createChair,
  "cardboard-box": createCardboardBox,
  "low-shelf": createLowShelf,
  "rat-tunnel": createRatTunnel,
  fridge: createFridge,
  sink: createSink,
  dishwasher: createDishwasher,
  "washing-machine": createWashingMachine,
};

function createWallWithTunnels(object: LevelObject, design: LevelDesign, footprint: CollisionBox) {
  const openings = wallTunnelOpenings(footprint, design);
  if (!openings.length) return createInteriorWallSegment(object.length!);
  const group = new THREE.Group();
  group.name = "interior-wall";
  const plaster = material(0xedd8ac);
  const angle = object.rotation * Math.PI / 180;
  const cosine = Math.round(Math.cos(angle)), sine = Math.round(Math.sin(angle));
  const rotated = object.rotation === 90 || object.rotation === 270;
  const piece = (rect: CollisionBox, bottom: number, height: number) => {
    const x = (rect.minX + rect.maxX) / 2 - object.x, z = (rect.minZ + rect.maxZ) / 2 - object.z;
    const width = rect.maxX - rect.minX, depth = rect.maxZ - rect.minZ;
    box(group, [rotated ? depth : width, height, rotated ? width : depth], [cosine * x - sine * z, bottom + height / 2, sine * x + cosine * z], plaster);
  };
  for (const segment of wallRatSegments(footprint, design)) piece(segment, 0, 2.6);
  for (const opening of openings) piece(opening, 1.2, 1.4);
  return group;
}

export function createLevelObjects(design: LevelDesign) {
  const items = new THREE.Group();
  const footprints = levelFootprints(design);
  for (const object of design.objects) {
    if (object.type === "cat") continue;
    const mesh = object.type === "cage" ? createCage() : object.type === "wall" ? createWallWithTunnels(object, design, footprints.find((item) => item.id === object.id)!) : factories[object.type]();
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
