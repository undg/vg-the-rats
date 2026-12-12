import type { LevelDesign, LevelObject } from "./level-design";
import type { Rectangle } from "./placement";

const sizes = {
  cage: [4.4, 4.4],
  sofa: [4, 2.4],
  fireplace: [4, 1.6],
  "milk-bowl": [1.6, 1.6],
  "cat-bed": [4, 3],
} as const;

export type LevelFootprint = Rectangle & { id: string; type: Exclude<LevelObject["type"], "cat"> };

/** Derive collision footprints from exactly the object positions used by the renderer. */
export function levelFootprints(design: LevelDesign): LevelFootprint[] {
  return design.objects.flatMap((object): LevelFootprint[] => {
    if (object.type === "cat") return [];
    const [baseWidth, baseDepth] = object.type === "wall" ? [object.length!, .3] : sizes[object.type];
    const [width, depth] = object.rotation === 90 || object.rotation === 270 ? [baseDepth, baseWidth] : [baseWidth, baseDepth];
    return [{ id: object.id, type: object.type, minX: object.x - width / 2, maxX: object.x + width / 2, minZ: object.z - depth / 2, maxZ: object.z + depth / 2 }];
  });
}
