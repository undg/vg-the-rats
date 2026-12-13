import { defaultLevelDesign, type LevelDesign } from "../shared/level-design";
import { levelFootprints } from "../shared/level-geometry";
import { levelRatObstacles } from "../shared/rat-obstacles";

/** Immutable per-room geometry, derived once from the selected level. */
export function createLevelRuntime(design: LevelDesign) {
  const footprints = levelFootprints(design);
  const items = (type: "cage" | "sofa" | "cat-bed" | "fireplace" | "milk-bowl" | "fridge" | "sink" | "dishwasher" | "washing-machine") => design.objects.filter((object) => object.type === type).map((object) => {
    const box = footprints.find((candidate) => candidate.id === object.id)!;
    return { ...object, width: box.maxX - box.minX, depth: box.maxZ - box.minZ };
  });
  const [cage] = items("cage"), sofas = [...items("sofa"), ...items("cat-bed")], fireplaces = items("fireplace"), milkBowls = items("milk-bowl");
  const [sofa] = sofas, [fireplace] = fireplaces, [milkBowl] = milkBowls;
  const cat = design.objects.find((object) => object.type === "cat")!;
  return {
    cage, sofa, fireplace, milkBowl, sofas, fireplaces, milkBowls, cat,
    obstacles: footprints,
    ratObstacles: levelRatObstacles(design, footprints),
    surfaces: [
      { ...cage, surface: "cage" as const, height: 2 },
      ...fireplaces.map((item) => ({ ...item, surface: "fireplace" as const, height: 3.25 })),
      ...sofas.map((item) => ({ ...item, surface: "sofa" as const, height: .8 })),
      ...(["fridge", "sink", "dishwasher", "washing-machine"] as const).flatMap((type) =>
        items(type).map((item) => ({ ...item, surface: type, height: type === "fridge" ? 3.6 : type === "sink" ? 1.83 : 2.1 }))),
    ],
  };
}

export type LevelRuntime = ReturnType<typeof createLevelRuntime>;
export const defaultLevelRuntime = createLevelRuntime(defaultLevelDesign());
