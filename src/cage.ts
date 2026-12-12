import * as THREE from "three";
import { CAGE } from "../shared/level";

export function createCage() {
  const cage = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x6d7882, metalness: .65, roughness: .4 });
  const baseMaterial = new THREE.MeshStandardMaterial({ color: 0x555e66, metalness: .4, roughness: .65 });
  const barGeometry = new THREE.CylinderGeometry(.045, .045, 1.8, 8);
  const roofBarGeometry = new THREE.CylinderGeometry(.035, .035, 4.2, 8);

  const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, .2, 4.4), baseMaterial);
  base.position.y = .1;
  cage.add(base);

  for (let i = -3; i <= 4; i++) {
    for (const side of [-1, 1]) {
      for (const [x, z] of [[i * .52, side * 2.1], [side * 2.1, i * .52]]) {
        const bar = new THREE.Mesh(barGeometry, metal);
        bar.position.set(x, 1.1, z);
        cage.add(bar);
      }
    }
    for (const axis of [0, 1]) {
      const bar = new THREE.Mesh(roofBarGeometry, metal);
      bar.position.set(axis ? i * .52 : 0, 1.98, axis ? 0 : i * .52);
      bar.rotation.set(axis ? Math.PI / 2 : 0, 0, axis ? 0 : Math.PI / 2);
      cage.add(bar);
    }
  }

  for (const y of [.25, 1.95]) {
    for (const side of [-1, 1]) {
      for (const [x, z, width, depth] of [[0, side * 2.1, 4.3, .1], [side * 2.1, 0, .1, 4.3]]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(width, .1, depth), metal);
        rail.position.set(x, y, z);
        cage.add(rail);
      }
    }
  }

  cage.position.set(CAGE.x, 0, CAGE.z);
  return cage;
}
