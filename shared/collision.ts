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

export function crossesBox(from: Point, to: Point, box: CollisionBox): boolean {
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

// Grid resolution is shared by both axes; passages narrower than a cell may be missed.
const PATH_CELL_SIZE = .5;

// Bounds describe allowed center positions, already inset for the moving character.
export function nextWaypoint(from: Point, to: Point, boxes: readonly CollisionBox[], radius: number, bounds?: CollisionBox): Point | undefined {
  const obstacles = boxes.map((box) => expanded(box, radius));
  const area = bounds ?? {
    minX: Math.min(from.x, to.x, ...obstacles.map((box) => box.minX)) - 1,
    maxX: Math.max(from.x, to.x, ...obstacles.map((box) => box.maxX)) + 1,
    minZ: Math.min(from.z, to.z, ...obstacles.map((box) => box.minZ)) - 1,
    maxZ: Math.max(from.z, to.z, ...obstacles.map((box) => box.maxZ)) + 1,
  };
  const inside = (point: Point) => point.x >= area.minX && point.x <= area.maxX && point.z >= area.minZ && point.z <= area.maxZ;
  const clear = (a: Point, b: Point) => obstacles.every((box) => !crossesBox(a, b, box));
  if (!inside(from) || !inside(to) || isBlocked(from, obstacles, 0) || isBlocked(to, obstacles, 0)) return undefined;
  if (clear(from, to)) return to;

  const columns = Math.floor((area.maxX - area.minX) / PATH_CELL_SIZE) + 1;
  const rows = Math.floor((area.maxZ - area.minZ) / PATH_CELL_SIZE) + 1;
  type Node = { point: Point; cost: number; estimate: number; previous: number };
  const nodes = new Map<number, Node>();
  const open = new Set<number>();
  const closed = new Set<number>();
  const visit = (id: number, point: Point, cost: number, previous: number) => {
    if (closed.has(id) || cost >= (nodes.get(id)?.cost ?? Infinity)) return;
    nodes.set(id, { point, cost, estimate: cost + Math.hypot(to.x - point.x, to.z - point.z), previous });
    open.add(id);
  };
  const connect = (column: number, row: number, current: number) => {
    if (column < 0 || column >= columns || row < 0 || row >= rows) return;
    const point = { x: area.minX + column * PATH_CELL_SIZE, z: area.minZ + row * PATH_CELL_SIZE };
    const node = nodes.get(current)!;
    if (!clear(node.point, point)) return;
    visit(row * columns + column, point, node.cost + Math.hypot(point.x - node.point.x, point.z - node.point.z), current);
  };
  const start = -2, goal = -1;
  nodes.set(start, { point: from, cost: 0, estimate: 0, previous: start });
  const startColumn = Math.floor((from.x - area.minX) / PATH_CELL_SIZE);
  const startRow = Math.floor((from.z - area.minZ) / PATH_CELL_SIZE);
  for (const column of [startColumn, startColumn + 1]) {
    for (const row of [startRow, startRow + 1]) connect(column, row, start);
  }

  while (open.size) {
    let current = open.values().next().value!;
    for (const id of open) if (nodes.get(id)!.estimate < nodes.get(current)!.estimate) current = id;
    open.delete(current);
    if (current === goal) {
      // Skip visible grid steps so movement does not zigzag between cell centers.
      let next = goal;
      while (!clear(from, nodes.get(next)!.point)) next = nodes.get(next)!.previous;
      return nodes.get(next)!.point;
    }
    closed.add(current);
    const node = nodes.get(current)!;
    const distance = Math.hypot(to.x - node.point.x, to.z - node.point.z);
    if (distance <= PATH_CELL_SIZE * Math.SQRT2 + 1e-9 && clear(node.point, to)) visit(goal, to, node.cost + distance, current);
    const column = current % columns, row = Math.floor(current / columns);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (dx || dz) connect(column + dx, row + dz, current);
      }
    }
  }
  return undefined;
}
