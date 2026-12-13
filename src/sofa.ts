import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const SOFA = { width: 4, depth: 2.4, height: 1.8, seatHeight: .8 } as const;

export function createSofa() {
  const sofa = new THREE.Group();
  const upholstery = new THREE.MeshStandardMaterial({ color: 0x9f665c });
  const cushion = new THREE.MeshStandardMaterial({ color: 0xc78b79 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x694634 });
  const accent = new THREE.MeshStandardMaterial({ color: 0xe5b6a0 });
  const box = (width: number, height: number, depth: number, x: number, y: number, z: number, material: THREE.Material, radius = .1) => {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, 4, radius), material);
    mesh.position.set(x, y, z);
    sofa.add(mesh);
  };
  box(4, .5, 2.4, 0, .45, 0, upholstery, .18);
  box(4, 1, .4, 0, 1.3, -1, upholstery, .18);
  for (const x of [-1.75, 1.75]) box(.5, .8, 2.05, x, .9, .175, upholstery, .2);
  for (const x of [-.8, .8]) {
    box(1.5, .2, 1.65, x, .7, .175, cushion, .09);
    box(1.5, .75, .25, x, 1.28, -.72, cushion, .12);
  }
  box(.48, .48, .18, -1.25, 1.06, -.48, accent, .08);
  for (const x of [-1.6, 1.6]) for (const z of [-.85, .85]) box(.25, .2, .25, x, .1, z, wood, .04);
  return sofa;
}
