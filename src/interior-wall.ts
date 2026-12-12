import * as THREE from "three";
import { DEFAULT_WALL_LENGTH, WALL_THICKNESS } from "../shared/level";

export const INTERIOR_WALL = { length: DEFAULT_WALL_LENGTH, height: 2.6, thickness: WALL_THICKNESS } as const;

export function createInteriorWallSegment(length: number = INTERIOR_WALL.length) {
  if (!Number.isFinite(length) || length <= 0) throw new RangeError("Wall length must be finite and positive");

  const group = new THREE.Group();
  group.name = "interior-wall";
  const plaster = new THREE.MeshStandardMaterial({ color: 0xedd8ac });
  const trim = new THREE.MeshStandardMaterial({ color: 0x9d7657 });
  const bottomTrimHeight = .18, topTrimHeight = .1;
  const bodyHeight = INTERIOR_WALL.height - bottomTrimHeight - topTrimHeight;
  const body = new THREE.Mesh(new THREE.BoxGeometry(length, bodyHeight, .22), plaster);
  body.position.y = bottomTrimHeight + bodyHeight / 2;
  group.add(body);

  for (const [height, y] of [[bottomTrimHeight, bottomTrimHeight / 2], [topTrimHeight, INTERIOR_WALL.height - topTrimHeight / 2]]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(length, height, INTERIOR_WALL.thickness), trim);
    rail.position.y = y;
    group.add(rail);
  }
  return group;
}
