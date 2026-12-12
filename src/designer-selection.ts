import type { LevelObject } from "../shared/level-design";
import type { LevelFootprint } from "../shared/level-geometry";

/** Hit-test in screen pixels so narrow objects remain selectable on small touchscreens. */
export function selectDesignerObject(
  objects: LevelObject[], footprints: LevelFootprint[], point: { x: number; z: number },
  scale: { x: number; z: number }, touch: boolean, selected?: LevelObject,
) {
  let closest: LevelObject | undefined;
  let closestDistance = touch ? 22 : 0;
  for (const object of [...objects].reverse()) {
    const box = footprints.find((item) => item.id === object.id) ?? {
      minX: object.x - .6, maxX: object.x + .6, minZ: object.z - .6, maxZ: object.z + .6,
    };
    const dx = Math.max(box.minX - point.x, 0, point.x - box.maxX) * scale.x;
    const dz = Math.max(box.minZ - point.z, 0, point.z - box.maxZ) * scale.z;
    const distance = Math.hypot(dx, dz);
    if (distance > closestDistance) continue;
    if (distance === closestDistance && closest && !(distance === 0 && object === selected)) continue;
    closest = object;
    closestDistance = distance;
  }
  return closest;
}
