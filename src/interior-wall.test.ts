import { test } from "node:test";
import { strict as assert } from "node:assert";
import { Box3, Vector3 } from "three";
import { createInteriorWallSegment, INTERIOR_WALL } from "./interior-wall";

test("wall segments stand on the floor with trim inside their declared footprint", () => {
  for (const length of [INTERIOR_WALL.length, 1.5, 7]) {
    const wall = createInteriorWallSegment(length);
    const bounds = new Box3().setFromObject(wall);
    const size = bounds.getSize(new Vector3());
    assert.ok(Math.abs(size.x - length) < 1e-6);
    assert.ok(Math.abs(size.y - INTERIOR_WALL.height) < 1e-6);
    assert.ok(Math.abs(size.z - INTERIOR_WALL.thickness) < 1e-6);
    assert.ok(Math.abs(bounds.min.y) < 1e-6);
    assert.ok(Math.abs(bounds.min.x + length / 2) < 1e-6);
    assert.ok(Math.abs(bounds.min.z + INTERIOR_WALL.thickness / 2) < 1e-6);
  }
});

test("plaster does not overlap the trim at the top or ends of a wall", () => {
  const wall = createInteriorWallSegment();
  const [body, bottomTrim, topTrim] = wall.children.map((child) => new Box3().setFromObject(child));
  assert.ok(Math.abs(body.min.y - bottomTrim.max.y) < 1e-6);
  assert.ok(Math.abs(body.max.y - topTrim.min.y) < 1e-6);
  assert.ok(body.max.y < topTrim.max.y);
  assert.ok(body.min.y > bottomTrim.min.y);
});

test("independent segments can join end to end or rotate into another direction", () => {
  const first = createInteriorWallSegment();
  const second = createInteriorWallSegment();
  second.position.x = INTERIOR_WALL.length;
  const firstBounds = new Box3().setFromObject(first);
  const secondBounds = new Box3().setFromObject(second);
  assert.ok(Math.abs(firstBounds.max.x - secondBounds.min.x) < 1e-6);

  second.rotation.y = Math.PI / 2;
  const rotated = new Box3().setFromObject(second).getSize(new Vector3());
  assert.ok(Math.abs(rotated.x - INTERIOR_WALL.thickness) < 1e-6);
  assert.ok(Math.abs(rotated.z - INTERIOR_WALL.length) < 1e-6);
  assert.equal(first.position.x, 0);
  assert.equal(first.rotation.y, 0);
});

test("invalid wall lengths are rejected before constructing geometry", () => {
  for (const length of [0, -1, NaN, Infinity, -Infinity]) {
    assert.throws(() => createInteriorWallSegment(length), RangeError);
  }
});
