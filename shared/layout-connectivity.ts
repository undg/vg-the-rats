import { nextWaypoint, type CollisionBox, type Point } from "./collision";
import type { Placement } from "./placement";

// Bounds are already inset for the character's center, as in nextWaypoint.
export function unreachableLayoutPoints(
  bounds: CollisionBox, obstacles: readonly CollisionBox[], radius: number,
  placements: readonly Placement[], anchor: Point, areas: readonly Point[],
): string[] {
  const targets: { name: string; point: Point }[] = areas.map((point, i) => ({ name: `area:${i}`, point }));
  for (const { id, footprint: f, clearance: c } of placements) {
    const sideMidpoint = (min: number, max: number, boundMin: number, boundMax: number) => {
      const low = Math.max(min, boundMin), high = Math.min(max, boundMax);
      return low <= high ? Math.max(low, Math.min(high, (min + max) / 2)) : (min + max) / 2;
    };
    const x = sideMidpoint(f.minX, f.maxX, bounds.minX, bounds.maxX);
    const z = sideMidpoint(f.minZ, f.maxZ, bounds.minZ, bounds.maxZ);
    const offset = radius + .1;
    if (c.minX > 0) targets.push({ name: `${id}:minX`, point: { x: f.minX - Math.min(offset, c.minX / 2), z } });
    if (c.maxX > 0) targets.push({ name: `${id}:maxX`, point: { x: f.maxX + Math.min(offset, c.maxX / 2), z } });
    if (c.minZ > 0) targets.push({ name: `${id}:minZ`, point: { x, z: f.minZ - Math.min(offset, c.minZ / 2) } });
    if (c.maxZ > 0) targets.push({ name: `${id}:maxZ`, point: { x, z: f.maxZ + Math.min(offset, c.maxZ / 2) } });
  }
  return targets.filter(({ point }) => !nextWaypoint(anchor, point, obstacles, radius, bounds)).map(({ name }) => name);
}
