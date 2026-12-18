import * as THREE from "three";

import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { fabric, woodFinish } from "./surface-textures";

const wood = woodFinish(0xb57e51);
const woodTop = woodFinish(0xe3b27c);
const woodDark = woodFinish(0x885636);
const brass = new THREE.MeshStandardMaterial({ color: 0xc9a45f, metalness: .55, roughness: .4 });
const upholstery = fabric(0x99504b);
const cardboard = new THREE.MeshStandardMaterial({ color: 0xc79a60 });
const tape = new THREE.MeshStandardMaterial({ color: 0xe2c58d });
const cardboardEdge = new THREE.MeshStandardMaterial({ color: 0xa97a48 });
const cardboardInk = new THREE.MeshStandardMaterial({ color: 0x79563c });
const label = new THREE.MeshStandardMaterial({ color: 0xeee1bf });
const tunnelMaterial = new THREE.MeshStandardMaterial({ color: 0xeee6d5 });
const tunnelRib = new THREE.MeshStandardMaterial({ color: 0xcac0ad });

function box(group: THREE.Group, size: [number, number, number], position: [number, number, number], material: THREE.Material) {
  const radius = material === upholstery ? .085 : .035;
  const geometry = Math.min(...size) < .06 ? new THREE.BoxGeometry(...size) : new RoundedBoxGeometry(...size, 2, radius);
  if (size[1] > size[0] && (material === wood || material === woodDark)) {
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i));
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  group.add(mesh);
  return mesh;
}

function taperedLeg(group: THREE.Group, width: number, height: number, x: number, y: number, z: number) {
  const leg = box(group, [width, height, width], [x, y, z], wood);
  const vertices = leg.geometry.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const scale = .85 + .3 * vertices.getY(i) / height;
    vertices.setX(i, vertices.getX(i) * scale);
    vertices.setZ(i, vertices.getZ(i) * scale);
  }
  leg.geometry.computeVertexNormals();
}

export function createTable() {
  const group = new THREE.Group();
  box(group, [2.96, .09, 1.96], [0, 1.745, 0], woodDark);
  for (let i = 0; i < 4; i++) {
    const plank = box(group, [3, .12, .497], [0, 1.84, -.75 + .5 * i], woodTop);
    const uv = plank.geometry.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) + i * .31, uv.getY(k) * .32 + i * .21);
  }
  for (const x of [-1.35, 1.35]) for (const z of [-.85, .85]) {
    taperedLeg(group, .3, 1.7, x, .85, z);
    box(group, [.3, .13, .3], [x, .12, z], woodDark);
    box(group, [.3, .06, .3], [x, 1.52, z], brass);
  }
  for (const z of [-.7, .7]) box(group, [2.35, .18, .12], [0, 1.61, z], woodDark);
  for (const x of [-1.18, 1.18]) box(group, [.025, .012, 1.5], [x, 1.906, 0], brass);
  for (const z of [-.75, .75]) box(group, [2.38, .012, .025], [0, 1.906, z], brass);
  return group;
}

export function createChair() {
  const group = new THREE.Group();
  for (const x of [-.625, .625]) for (const z of [-.625, .625]) {
    box(group, [.25, .04, .25], [x, .02, z], wood);
    box(group, [.25, .12, .25], [x, .1, z], woodDark);
    taperedLeg(group, .25, .99, x, .655, z);
  }
  box(group, [1.5, .2, 1.5], [0, 1.25, 0], woodDark);
  box(group, [1.33, .19, 1.23], [0, 1.435, .08], upholstery);
  box(group, [1.5, .77, .2], [0, 1.735, -.65], wood);
  box(group, [1.1, .55, .04], [0, 1.78, -.53], upholstery);
  for (const x of [-.42, 0, .42]) {
    box(group, [.06, .06, .025], [x, 1.78, -.5], brass);
  }
  box(group, [1.35, .08, .2], [0, 2.16, -.65], woodDark);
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
  // Lid seams, tape and a shipping label sit within the box footprint.
  for (const z of [-.95, .95]) box(group, [2.3, .01, .025], [0, 1.565, z], cardboardEdge);
  box(group, [.22, .02, 2.4], [0, 1.57, 0], tape);
  box(group, [.62, .012, .48], [.63, 1.566, -.35], label);
  for (const z of [-.48, -.38, -.28]) box(group, [.42, .006, .025], [.63, 1.575, z], cardboardInk);
  for (const z of [-1.195, 1.195]) {
    // Tape reinforces the top and the edges of both rat-sized entrances.
    box(group, [.22, .3, .01], [0, 1.34, z], tape);
    for (const x of [-.61, .61]) box(group, [.035, .98, .01], [x, .49, z], cardboardEdge);
    box(group, [1.2, .035, .01], [0, 1.015, z], cardboardEdge);
  }
  for (const x of [-1.195, 1.195]) {
    box(group, [.01, .035, 2.2], [x, 1.32, 0], cardboardEdge);
    for (const z of [-.9, .9]) box(group, [.01, 1.1, .035], [x, .7, z], cardboardEdge);
    for (const z of [-.16, 0, .16]) box(group, [.01, .035, .09], [x, .85, z], cardboardInk);
  }
  return group;
}

export function createLowShelf() {
  const group = new THREE.Group();
  for (const x of [-1.4, 1.4]) {
    box(group, [.2, 1.2, 1.2], [x, .6, 0], wood);
    box(group, [.2, .12, 1.2], [x, .08, 0], woodDark);
    box(group, [.12, .8, .02], [x, .65, .59], woodDark);
  }
  box(group, [3, .16, 1.2], [0, 1.16, 0], woodTop);
  box(group, [2.65, .05, .02], [0, 1.13, .59], woodDark);
  for (const x of [-1.2, 1.2]) box(group, [.05, .05, .025], [x, 1.13, .587], brass);
  // A few books add detail above the shelf without blocking the rat passage.
  for (const [x, height, surface] of [[-.75, .38, upholstery], [-.55, .32, tunnelMaterial], [-.35, .42, woodDark]] as const) {
    box(group, [.16, height, .4], [x, 1.24 + height / 2, -.1], surface);
  }
  box(group, [.55, .07, .4], [.55, 1.275, -.1], woodDark);
  box(group, [.5, .07, .36], [.55, 1.345, -.1], upholstery);
  return group;
}

export function createRatTunnel() {
  const group = new THREE.Group();
  // A shallow arch keeps the floor-level passage aligned with the collision walls.
  const arch = new THREE.Shape();
  arch.moveTo(-.9, 0);
  arch.lineTo(-.9, .75);
  arch.bezierCurveTo(-.9, 1.43, .9, 1.43, .9, .75);
  arch.lineTo(.9, 0);
  arch.lineTo(.8, 0);
  arch.lineTo(.8, .75);
  arch.bezierCurveTo(.8, 1.27, -.8, 1.27, -.8, .75);
  arch.lineTo(-.8, 0);
  arch.closePath();
  const shell = new THREE.Mesh(new THREE.ExtrudeGeometry(arch, { depth: 3, bevelEnabled: false, curveSegments: 24 }), tunnelMaterial);
  shell.rotation.y = Math.PI / 2;
  shell.position.x = -1.5;
  group.add(shell);
  // Narrow raised bands follow the arch like reinforcing ribs.
  for (const x of [-1.46, -.75, 0, .75, 1.42]) {
    const rib = new THREE.Mesh(new THREE.ExtrudeGeometry(arch, { depth: .04, bevelEnabled: false, curveSegments: 24 }), tunnelRib);
    rib.rotation.y = Math.PI / 2;
    rib.position.set(x, .012, 0);
    rib.scale.set(1, 1.006, 1);
    group.add(rib);
  }
  return group;
}
