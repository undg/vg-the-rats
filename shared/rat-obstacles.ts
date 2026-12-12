import type { CollisionBox } from "./collision";
import type { LevelDesign, LevelObject } from "./level-design";
import { levelFootprints } from "./level-geometry";

// Local axes match the unrotated models: tunnel entrances face ±x, box entrances ±z.
function localBox(object: LevelObject, x: number, z: number, width: number, depth: number): CollisionBox {
  const rotated = object.rotation === 90 || object.rotation === 270;
  const [cx, cz] = object.rotation === 0 ? [x, z] : object.rotation === 90 ? [z, -x] : object.rotation === 180 ? [-x, -z] : [-z, x];
  const w = rotated ? depth : width, d = rotated ? width : depth;
  return { minX: object.x + cx - w / 2, maxX: object.x + cx + w / 2, minZ: object.z + cz - d / 2, maxZ: object.z + cz + d / 2 };
}

function intersection(a: CollisionBox, b: CollisionBox): CollisionBox | undefined {
  const overlap = { minX: Math.max(a.minX, b.minX), maxX: Math.min(a.maxX, b.maxX), minZ: Math.max(a.minZ, b.minZ), maxZ: Math.min(a.maxZ, b.maxZ) };
  return overlap.minX < overlap.maxX && overlap.minZ < overlap.maxZ ? overlap : undefined;
}

function subtract(box: CollisionBox, cut: CollisionBox): CollisionBox[] {
  const overlap = intersection(box, cut);
  if (!overlap) return [box];
  return [
    { minX: box.minX, maxX: overlap.minX, minZ: box.minZ, maxZ: box.maxZ },
    { minX: overlap.maxX, maxX: box.maxX, minZ: box.minZ, maxZ: box.maxZ },
    { minX: overlap.minX, maxX: overlap.maxX, minZ: box.minZ, maxZ: overlap.minZ },
    { minX: overlap.minX, maxX: overlap.maxX, minZ: overlap.maxZ, maxZ: box.maxZ },
  ].filter((piece) => piece.minX < piece.maxX && piece.minZ < piece.maxZ);
}

/** Tunnel interiors cut rat-sized openings in overlapping wall segments. */
export function wallTunnelOpenings(wall: CollisionBox, design: LevelDesign): CollisionBox[] {
  return design.objects.filter((object) => object.type === "rat-tunnel")
    .flatMap((tunnel) => {
      const overlap = intersection(wall, localBox(tunnel, 0, 0, 3, 1.6));
      return overlap ? [overlap] : [];
    });
}

export function wallRatSegments(wall: CollisionBox, design: LevelDesign): CollisionBox[] {
  return wallTunnelOpenings(wall, design).reduce<CollisionBox[]>((pieces, opening) => pieces.flatMap((piece) => subtract(piece, opening)), [wall]);
}

/** Floor-level rat collision geometry; cats use the complete object footprints instead. */
export function levelRatObstacles(design: LevelDesign, footprints = levelFootprints(design)): CollisionBox[] {
  const byId = new Map(footprints.map((box) => [box.id, box]));
  return design.objects.flatMap((object): CollisionBox[] => {
    const footprint = byId.get(object.id);
    if (!footprint) return [];
    const box = (x: number, z: number, width: number, depth: number) => localBox(object, x, z, width, depth);
    switch (object.type) {
      case "wall": return wallRatSegments(footprint, design);
      case "table": return [-1.35, 1.35].flatMap((x) => [-.85, .85].map((z) => box(x, z, .3, .3)));
      case "chair": return [-.625, .625].flatMap((x) => [-.625, .625].map((z) => box(x, z, .25, .25)));
      case "low-shelf": return [-1.4, 1.4].map((x) => box(x, 0, .2, 1.2));
      case "cardboard-box": return [box(-1.1, 0, .2, 2.4), box(1.1, 0, .2, 2.4),
        ...[-1.1, 1.1].flatMap((z) => [-.9, .9].map((x) => box(x, z, .6, .2)))];
      case "rat-tunnel": return [box(0, -.85, 3, .1), box(0, .85, 3, .1)];
      default: return [footprint];
    }
  });
}
