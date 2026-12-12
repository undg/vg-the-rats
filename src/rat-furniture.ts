import * as THREE from "three";

const wood = new THREE.MeshStandardMaterial({ color: 0x9d704a });
const woodTop = new THREE.MeshStandardMaterial({ color: 0xc39564 });
const cardboard = new THREE.MeshStandardMaterial({ color: 0xc79a60 });
const tape = new THREE.MeshStandardMaterial({ color: 0xe2c58d });
const tunnelMaterial = new THREE.MeshStandardMaterial({ color: 0x899b85 });

function box(group: THREE.Group, size: [number, number, number], position: [number, number, number], material: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  group.add(mesh);
}

export function createTable() {
  const group = new THREE.Group();
  box(group, [3, .2, 2], [0, 1.8, 0], woodTop);
  for (const x of [-1.35, 1.35]) for (const z of [-.85, .85]) box(group, [.3, 1.7, .3], [x, .85, z], wood);
  return group;
}

export function createChair() {
  const group = new THREE.Group();
  for (const x of [-.625, .625]) for (const z of [-.625, .625]) box(group, [.25, 1.15, .25], [x, .575, z], wood);
  box(group, [1.5, .2, 1.5], [0, 1.25, 0], woodTop);
  box(group, [1.5, .85, .2], [0, 1.775, -.65], wood);
  return group;
}

export function createCardboardBox() {
  const group = new THREE.Group();
  for (const x of [-1.1, 1.1]) box(group, [.2, 1.5, 2.4], [x, .75, 0], cardboard);
  for (const z of [-1.1, 1.1]) {
    for (const x of [-.9, .9]) box(group, [.6, 1.5, .2], [x, .75, z], cardboard);
    box(group, [1.2, .5, .2], [0, 1.25, z], cardboard);
  }
  box(group, [2.4, .12, 2.4], [0, 1.5, 0], cardboard);
  box(group, [.22, .02, 2.4], [0, 1.57, 0], tape);
  return group;
}

export function createLowShelf() {
  const group = new THREE.Group();
  for (const x of [-1.4, 1.4]) box(group, [.2, 1.2, 1.2], [x, .6, 0], wood);
  box(group, [3, .16, 1.2], [0, 1.16, 0], woodTop);
  return group;
}

export function createRatTunnel() {
  const group = new THREE.Group();
  for (const z of [-.85, .85]) box(group, [3, 1.2, .1], [0, .6, z], tunnelMaterial);
  box(group, [3, .12, 1.8], [0, 1.2, 0], tunnelMaterial);
  return group;
}
