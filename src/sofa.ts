import * as THREE from "three";

export const SOFA = { width: 4, depth: 2.4, height: 1.8, seatHeight: .8 } as const;

export function createSofa() {
  const sofa = new THREE.Group();
  const upholstery = new THREE.MeshStandardMaterial({ color: 0x9f665c });
  const cushion = new THREE.MeshStandardMaterial({ color: 0xc78b79 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x694634 });
  const box = (width: number, height: number, depth: number, x: number, y: number, z: number, material: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    sofa.add(mesh);
  };
  box(4, .5, 2.4, 0, .45, 0, upholstery);
  box(4, 1, .35, 0, 1.3, -1.025, upholstery);
  for (const x of [-1.8, 1.8]) box(.4, .8, 2.05, x, .9, .175, upholstery);
  for (const x of [-.8, .8]) box(1.5, .1, 1.65, x, .75, .175, cushion);
  for (const x of [-1.6, 1.6]) for (const z of [-.85, .85]) box(.25, .2, .25, x, .1, z, wood);
  return sofa;
}
