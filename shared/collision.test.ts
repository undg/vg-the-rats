import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isBlocked, nextWaypoint, type Point, type CollisionBox } from "./collision";

function route(from: Point, to: Point, boxes: CollisionBox[], radius: number, bounds: CollisionBox) {
  const points = [from];
  for (let step = 0; step < 40; step++) {
    const previous = points[points.length - 1];
    const next = nextWaypoint(previous, to, boxes, radius, bounds);
    assert.ok(next, "reachable target should have a waypoint");
    assert.ok(Math.hypot(next.x - previous.x, next.z - previous.z) > 1e-9, "waypoints must make progress");
    const samples = Math.ceil(Math.hypot(next.x - previous.x, next.z - previous.z) / .025);
    for (let sample = 1; sample <= samples; sample++) {
      const point = { x: previous.x + (next.x - previous.x) * sample / samples, z: previous.z + (next.z - previous.z) * sample / samples };
      assert.equal(isBlocked(point, boxes, radius), false, "the entire segment must clear the character radius");
      assert.ok(point.x >= bounds.minX && point.x <= bounds.maxX && point.z >= bounds.minZ && point.z <= bounds.maxZ);
    }
    points.push(next);
    if (next === to) return points;
  }
  assert.fail("route should reach the destination without cycling");
}

test("clear routes preserve the destination object, including off-grid endpoints", () => {
  const to = { x: 3.13, z: 1.27 };
  assert.equal(nextWaypoint({ x: -.17, z: .23 }, to, [], .6), to);
});

test("A* routes through connected floor around alternating walls and furniture", () => {
  const bounds = { minX: -8, maxX: 8, minZ: -6, maxZ: 6 };
  const boxes = [
    { minX: -3, maxX: -2, minZ: -6, maxZ: 2 },
    { minX: 1, maxX: 2, minZ: -2, maxZ: 6 },
    { minX: 4, maxX: 5, minZ: -1, maxZ: 1 },
  ];
  const points = route({ x: -6.13, z: .17 }, { x: 6.12, z: .23 }, boxes, .6, bounds);
  assert.ok(points.some((point) => point.z >= 2.6));
  assert.ok(points.some((point) => point.z <= -2.6));
});

test("radius closes narrow doorways and bounds prevent routing outside the floor", () => {
  const bounds = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
  const boxes = [
    { minX: -5, maxX: -.5, minZ: -.2, maxZ: .2 },
    { minX: .5, maxX: 5, minZ: -.2, maxZ: .2 },
  ];
  const from = { x: -2, z: -3 }, to = { x: 2, z: 3 };
  route(from, to, boxes, .4, bounds);
  assert.equal(nextWaypoint(from, to, boxes, .6, bounds), undefined);
});

test("diagonal grid edges cannot cut between radius-expanded obstacle corners", () => {
  const bounds = { minX: -3, maxX: 3, minZ: -3, maxZ: 3 };
  const boxes = [
    { minX: -3, maxX: -.2, minZ: .2, maxZ: 3 },
    { minX: .2, maxX: 3, minZ: -3, maxZ: -.2 },
  ];
  assert.equal(nextWaypoint({ x: -2, z: -2 }, { x: 2, z: 2 }, boxes, .3, bounds), undefined);
});

test("a wall joining both floor boundaries cannot be bypassed outside the room", () => {
  const boxes = [{ minX: -.25, maxX: .25, minZ: -5, maxZ: 5 }];
  const from = { x: -2, z: .13 }, to = { x: 2, z: .27 };
  const bounds = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
  assert.equal(nextWaypoint(from, to, boxes, .6, bounds), undefined);
  // Without room limits the same geometry is an isolated wall with open ends.
  assert.ok(nextWaypoint(from, to, boxes, .6));
});

test("a wall touching one floor boundary is bypassed only through its open end", () => {
  const boxes = [{ minX: -.25, maxX: .25, minZ: -5, maxZ: 2 }];
  const bounds = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
  const points = route({ x: -2.13, z: -.17 }, { x: 2.27, z: -.23 }, boxes, .6, bounds);
  assert.ok(points.some((point) => point.z >= 2.6));
});

test("blocked endpoints and endpoints outside floor bounds have no route", () => {
  const boxes = [{ minX: -1, maxX: 1, minZ: -1, maxZ: 1 }];
  const bounds = { minX: -4, maxX: 4, minZ: -4, maxZ: 4 };
  assert.equal(nextWaypoint({ x: 0, z: 0 }, { x: 3, z: 0 }, boxes, .6, bounds), undefined);
  assert.equal(nextWaypoint({ x: 3, z: 0 }, { x: 0, z: 0 }, boxes, .6, bounds), undefined);
  assert.equal(nextWaypoint({ x: 3, z: 0 }, { x: 5, z: 0 }, boxes, .6, bounds), undefined);
});
