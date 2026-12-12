export type Rectangle = { minX: number; maxX: number; minZ: number; maxZ: number };
export type Placement = {
  id: string;
  footprint: Rectangle;
  clearance: { minX: number; maxX: number; minZ: number; maxZ: number };
};
export type PlacementConflict = { object: string; with: string | "wall" };

function overlaps(a: Rectangle, b: Rectangle): boolean {
  return a.minX < a.maxX && a.minZ < a.maxZ && a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
}

// Clearances are measured outward from each world-axis side, not diagonally.
function protectedAreas({ footprint: f, clearance: c }: Placement): Rectangle[] {
  return [
    f,
    { minX: f.minX - c.minX, maxX: f.minX, minZ: f.minZ, maxZ: f.maxZ },
    { minX: f.maxX, maxX: f.maxX + c.maxX, minZ: f.minZ, maxZ: f.maxZ },
    { minX: f.minX, maxX: f.maxX, minZ: f.minZ - c.minZ, maxZ: f.minZ },
    { minX: f.minX, maxX: f.maxX, minZ: f.maxZ, maxZ: f.maxZ + c.maxZ },
  ];
}

export function validatePlacements(bounds: Rectangle, objects: readonly Placement[]): PlacementConflict[] {
  const validRectangle = (r: Rectangle) => [r.minX, r.maxX, r.minZ, r.maxZ].every(Number.isFinite) && r.minX < r.maxX && r.minZ < r.maxZ;
  if (!validRectangle(bounds)) throw new Error("Invalid placement bounds");
  const ids = new Set<string>();
  for (const object of objects) {
    if (!object.id || object.id === "wall" || ids.has(object.id) || !validRectangle(object.footprint) ||
        !Object.values(object.clearance).every((value) => Number.isFinite(value) && value >= 0)) {
      throw new Error("Invalid placement");
    }
    ids.add(object.id);
  }
  const conflicts: PlacementConflict[] = [];
  for (const object of objects) {
    const areas = protectedAreas(object);
    if (areas.some((area) => area.minX < bounds.minX || area.maxX > bounds.maxX || area.minZ < bounds.minZ || area.maxZ > bounds.maxZ)) {
      conflicts.push({ object: object.id, with: "wall" });
    }
    for (const other of objects) {
      if (other !== object && areas.some((area) => overlaps(area, other.footprint))) {
        conflicts.push({ object: object.id, with: other.id });
      }
    }
  }
  return conflicts;
}
