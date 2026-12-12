import { test } from "node:test";
import { strict as assert } from "node:assert";
import { CAT_BOUNDS, CAT_RADIUS, INTERIOR_WALLS, OBSTACLES } from "./level";
import { isBlocked, nextWaypoint } from "./collision";

test("the cat can route around each interior wall", () => {
  for (const wall of INTERIOR_WALLS) {
    const vertical = wall.depth > wall.width;
    let point = vertical ? { x: wall.x - 2, z: wall.z } : { x: wall.x, z: wall.z - 2 };
    const destination = vertical ? { x: wall.x + 2, z: wall.z } : { x: wall.x, z: wall.z + 2 };
    assert.notEqual(nextWaypoint(point, destination, OBSTACLES, CAT_RADIUS, CAT_BOUNDS), destination);
    for (let i = 0; i < 40 && point !== destination; i++) {
      const waypoint = nextWaypoint(point, destination, OBSTACLES, CAT_RADIUS, CAT_BOUNDS);
      assert.ok(waypoint, `No path around wall at ${wall.x},${wall.z}`);
      assert.equal(isBlocked(waypoint, OBSTACLES, CAT_RADIUS), false);
      point = waypoint;
    }
    assert.equal(point, destination);
  }
});
