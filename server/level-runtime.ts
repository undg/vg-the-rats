import { defaultLevelDesign, type LevelDesign } from "../shared/level-design";
import { levelFootprints } from "../shared/level-geometry";

/** Immutable per-room geometry, derived once from the selected level. */
export function createLevelRuntime(design: LevelDesign) {
  const footprints = levelFootprints(design);
  const item = (type: "cage" | "sofa" | "fireplace" | "milk-bowl") => {
    const object = design.objects.find((candidate) => candidate.type === type)!;
    const box = footprints.find((candidate) => candidate.id === object.id)!;
    return { ...object, width: box.maxX - box.minX, depth: box.maxZ - box.minZ };
  };
  const cage = item("cage"), sofa = item("sofa"), fireplace = item("fireplace"), milkBowl = item("milk-bowl");
  const cat = design.objects.find((object) => object.type === "cat")!;
  return {
    cage, sofa, fireplace, milkBowl, cat,
    obstacles: footprints,
    surfaces: [
      { ...cage, surface: "cage" as const, height: 2 },
      { ...fireplace, surface: "fireplace" as const, height: 3.25 },
      { ...sofa, surface: "sofa" as const, height: .8 },
    ],
  };
}

export type LevelRuntime = ReturnType<typeof createLevelRuntime>;
export const defaultLevelRuntime = createLevelRuntime(defaultLevelDesign());
