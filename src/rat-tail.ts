type Point = { x: number; z: number };
export const RAT_TAIL_SEGMENTS = 16;
export const RAT_TAIL_LENGTH = 1.8;
const SEGMENT_LENGTH = RAT_TAIL_LENGTH / RAT_TAIL_SEGMENTS;

export function createRatTail(root: Point, heading: number): Point[] {
  return Array.from({ length: RAT_TAIL_SEGMENTS + 1 }, (_, index) => ({
    x: root.x - Math.sin(heading) * SEGMENT_LENGTH * index,
    z: root.z - Math.cos(heading) * SEGMENT_LENGTH * index,
  }));
}

export function dragRatTail(points: Point[], root: Point) {
  points[0] = { ...root };
  for (let index = 1; index < points.length; index++) {
    const previous = points[index - 1], point = points[index];
    const dx = point.x - previous.x, dz = point.z - previous.z;
    const distance = Math.hypot(dx, dz);
    // Leave resting points in place until the moving rat pulls them along.
    if (distance > SEGMENT_LENGTH) {
      point.x = previous.x + dx / distance * SEGMENT_LENGTH;
      point.z = previous.z + dz / distance * SEGMENT_LENGTH;
    }
  }
}
