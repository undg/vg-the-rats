export type Point = { x: number; z: number };
export type CollisionBox = { minX: number; maxX: number; minZ: number; maxZ: number };

function expanded(box: CollisionBox, radius: number): CollisionBox {
  return { minX: box.minX - radius, maxX: box.maxX + radius, minZ: box.minZ - radius, maxZ: box.maxZ + radius };
}

export function isBlocked(point: Point, boxes: readonly CollisionBox[], radius: number): boolean {
  return boxes.some((box) => {
    const b = expanded(box, radius);
    return point.x > b.minX && point.x < b.maxX && point.z > b.minZ && point.z < b.maxZ;
  });
}

export function nearestOpenPoint(point: Point, boxes: readonly CollisionBox[], radius: number): Point | undefined {
  if (!isBlocked(point, boxes, radius)) return point;
  const candidates: Point[] = [];
  for (const box of boxes) {
    const b = expanded(box, radius);
    candidates.push({ x: b.minX - .01, z: point.z }, { x: b.maxX + .01, z: point.z },
      { x: point.x, z: b.minZ - .01 }, { x: point.x, z: b.maxZ + .01 });
  }
  return candidates.filter((candidate) => !isBlocked(candidate, boxes, radius))
    .sort((a, b) => Math.hypot(a.x - point.x, a.z - point.z) - Math.hypot(b.x - point.x, b.z - point.z))[0];
}

// Sweep each axis separately so a character slides along a wall rather than crossing it.
export function moveWithCollisions(point: Point, dx: number, dz: number, boxes: readonly CollisionBox[], radius: number): Point {
  let x = point.x + dx;
  for (const box of boxes) {
    const b = expanded(box, radius);
    if (point.z <= b.minZ || point.z >= b.maxZ) continue;
    if (dx > 0 && point.x <= b.minX && x > b.minX) x = b.minX;
    if (dx < 0 && point.x >= b.maxX && x < b.maxX) x = b.maxX;
  }
  let z = point.z + dz;
  for (const box of boxes) {
    const b = expanded(box, radius);
    if (x <= b.minX || x >= b.maxX) continue;
    if (dz > 0 && point.z <= b.minZ && z > b.minZ) z = b.minZ;
    if (dz < 0 && point.z >= b.maxZ && z < b.maxZ) z = b.maxZ;
  }
  return { x, z };
}

function crossesBox(from: Point, to: Point, box: CollisionBox): boolean {
  let enter = 0, exit = 1;
  for (const [start, delta, min, max] of [
    [from.x, to.x - from.x, box.minX, box.maxX],
    [from.z, to.z - from.z, box.minZ, box.maxZ],
  ]) {
    if (delta === 0) { if (start <= min || start >= max) return false; continue; }
    const a = (min - start) / delta, b = (max - start) / delta;
    enter = Math.max(enter, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
    if (enter >= exit) return false;
  }
  return enter < 1 && exit > 0;
}

// Find the first waypoint on the shortest visible route around the boxes.
export function nextWaypoint(from: Point, to: Point, boxes: readonly CollisionBox[], radius: number): Point | undefined {
  const obstacles = boxes.map((box) => expanded(box, radius));
  const clear = (a: Point, b: Point) => obstacles.every((box) => !crossesBox(a, b, box));
  if (clear(from, to)) return to;
  const points: Point[] = [from, to];
  for (const box of obstacles) {
    for (const x of [box.minX - .01, box.maxX + .01]) {
      for (const z of [box.minZ - .01, box.maxZ + .01]) {
        const point = { x, z };
        if (!isBlocked(point, obstacles, 0)) points.push(point);
      }
    }
  }
  const distances = points.map(() => Infinity);
  const previous = points.map(() => -1);
  const visited = points.map(() => false);
  distances[0] = 0;
  for (let count = 0; count < points.length; count++) {
    let current = -1;
    for (let i = 0; i < points.length; i++) if (!visited[i] && (current < 0 || distances[i] < distances[current])) current = i;
    if (current < 0 || !Number.isFinite(distances[current]) || current === 1) break;
    visited[current] = true;
    for (let i = 1; i < points.length; i++) {
      if (visited[i] || !clear(points[current], points[i])) continue;
      const distance = distances[current] + Math.hypot(points[i].x - points[current].x, points[i].z - points[current].z);
      if (distance < distances[i]) { distances[i] = distance; previous[i] = current; }
    }
  }
  if (previous[1] < 0) return undefined;
  let next = 1;
  while (previous[next] !== 0) next = previous[next];
  return points[next];
}
