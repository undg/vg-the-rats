import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { fabric, woodFinish } from "./surface-textures";

const upholstery = fabric(0xaa6554);
const cushion = fabric(0xd58e75);
const welt = fabric(0x884738);
const wood = woodFinish(0x825638);
const accent = fabric(0xf3c9a4);

export const SOFA = { width: 4, depth: 2.4, height: 1.8, seatHeight: .8 } as const;

export function createSofa() {
  const sofa = new THREE.Group();
  const box = (width: number, height: number, depth: number, x: number, y: number, z: number, material: THREE.Material, radius = .1) => {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, 4, radius), material);
    mesh.position.set(x, y, z);
    sofa.add(mesh);
    return mesh;
  };
  // Sewn piping follows the rounded edge, not the bounding rectangle.
  function piping(width: number, depth: number, x: number, y: number, z: number) {
    const corners = new THREE.Shape();
    const w = width / 2, d = depth / 2, r = .12;
    corners.moveTo(-w + r, -d);
    corners.lineTo(w - r, -d);
    corners.quadraticCurveTo(w, -d, w, -d + r);
    corners.lineTo(w, d - r);
    corners.quadraticCurveTo(w, d, w - r, d);
    corners.lineTo(-w + r, d);
    corners.quadraticCurveTo(-w, d, -w, d - r);
    corners.lineTo(-w, -d + r);
    corners.quadraticCurveTo(-w, -d, -w + r, -d);
    const path = new THREE.CatmullRomCurve3(corners.getPoints(6).slice(0, -1).map(p => new THREE.Vector3(p.x, 0, p.y)), true);
    const seam = new THREE.Mesh(new THREE.TubeGeometry(path, 96, .013, 6, true), welt);
    seam.position.set(x, y, z);
    sofa.add(seam);
  }
  box(4, .38, 2.4, 0, .39, 0, upholstery, .13);
  box(4, 1.32, .4, 0, 1.14, -1, upholstery, .18);
  for (const x of [-1.75, 1.75]) box(.5, .8, 2.05, x, .9, .175, upholstery, .2);
  for (const x of [-.75, .75]) {
    box(1.48, .28, 1.79, x, .66, .22, cushion, .13);
    piping(1.47, 1.78, x, .71, .22);
    const back = box(1.49, .96, .4, x, 1.24, -.64, cushion, .19);
    back.rotation.x = -.16;
    for (const offset of [-.32, .32]) {
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(.045, 12, 8), welt);
      tuft.position.set(x + offset, 1.28, -.45);
      tuft.scale.z = .45;
      sofa.add(tuft);
    }
  }
  const pillow = box(.66, .66, .34, -1.13, 1.13, -.18, accent, .17);
  pillow.rotation.set(-.31, .32, .19);
  for (const x of [-1.6, 1.6]) for (const z of [-.85, .85]) box(.25, .2, .25, x, .1, z, wood, .04);
  return sofa;
}
