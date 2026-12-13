import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const enamel = new THREE.MeshStandardMaterial({ color: 0xe7e1d3, roughness: .65 });
const trim = new THREE.MeshStandardMaterial({ color: 0xb4aaa0 });
const metal = new THREE.MeshStandardMaterial({ color: 0xa5b0b0, metalness: .7, roughness: .3 });
const dark = new THREE.MeshStandardMaterial({ color: 0x394d50 });
const cabinet = new THREE.MeshStandardMaterial({ color: 0x879e93 });
const counter = new THREE.MeshStandardMaterial({ color: 0xd7c4a7 });

function box(group: THREE.Group, size: [number, number, number], position: [number, number, number], material: THREE.Material, radius = .04) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 3, radius), material);
  mesh.position.set(...position);
  group.add(mesh);
}

export function createFridge() {
  const group = new THREE.Group();
  box(group, [2, 3.6, 1.8], [0, 1.8, 0], enamel, .12);
  box(group, [1.84, 2.22, .06], [0, 1.27, .87], enamel, .06);
  box(group, [1.84, 1.05, .06], [0, 2.96, .87], enamel, .06);
  box(group, [.08, .8, .08], [-.64, 1.55, .86], metal);
  box(group, [.08, .4, .08], [-.64, 2.95, .86], metal);
  box(group, [.15, .15, .02], [.45, 1.9, .89], cabinet, .01);
  return group;
}

export function createSink() {
  const group = new THREE.Group();
  box(group, [3, 1.65, 1.8], [0, .825, 0], cabinet, .06);
  box(group, [3, .18, 1.8], [0, 1.74, 0], counter, .05);
  for (const x of [-.67, .67]) {
    box(group, [1.2, 1.22, .04], [x, .79, .88], cabinet);
    box(group, [.08, .28, .04], [x + (x < 0 ? .4 : -.4), .95, .88], metal);
  }
  box(group, [1.35, .04, .85], [0, 1.84, .05], metal);
  box(group, [1.1, .025, .62], [0, 1.865, .05], dark);
  box(group, [.12, .48, .12], [0, 2.02, -.65], metal);
  box(group, [.12, .12, .42], [0, 2.23, -.5], metal);
  return group;
}

export function createDishwasher() {
  const group = new THREE.Group();
  box(group, [2, 2.1, 1.72], [0, 1.05, -.04], enamel, .1);
  box(group, [1.8, .35, .04], [0, 1.82, .85], trim);
  for (const x of [-.55, -.3, -.05]) box(group, [.1, .1, .03], [x, 1.82, .885], metal);
  box(group, [1.35, .08, .04], [0, 1.49, .88], metal);
  return group;
}

export function createWashingMachine() {
  const group = new THREE.Group();
  box(group, [2, 2.1, 1.72], [0, 1.05, -.04], enamel, .1);
  box(group, [1.8, .35, .04], [0, 1.82, .85], trim);
  for (const x of [-.55, -.3, -.05]) box(group, [.1, .1, .03], [x, 1.82, .885], metal);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.57, .07, 10, 32), metal);
  ring.position.set(0, .95, .83);
  group.add(ring);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(.5, 32), dark);
  glass.position.set(0, .95, .899);
  group.add(glass);
  return group;
}
