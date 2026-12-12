import * as THREE from "three";

export const INTERIOR_WALL = { length: 4, height: 2.6, thickness: .3 } as const;

export function createInteriorWallSegment(length: number = INTERIOR_WALL.length) {
  if (!Number.isFinite(length) || length <= 0) throw new RangeError("Wall length must be finite and positive");

  const group = new THREE.Group();
  group.name = "interior-wall";
  const plaster = new THREE.MeshStandardMaterial({ color: 0xedd8ac });
  const trim = new THREE.MeshStandardMaterial({ color: 0x9d7657 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(length, INTERIOR_WALL.height, .22), plaster);
  body.position.y = INTERIOR_WALL.height / 2;
  group.add(body);

  for (const [height, y] of [[.18, .09], [.1, INTERIOR_WALL.height - .05]]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(length, height, INTERIOR_WALL.thickness), trim);
    rail.position.y = y;
    group.add(rail);
  }
  return group;
}
