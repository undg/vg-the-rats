import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { LevelObject } from "../shared/level-design";
import { levelFootprints } from "../shared/level-geometry";
import { selectDesignerObject } from "./designer-selection";

const wall: LevelObject = { id: "wall", type: "wall", x: 0, z: 0, rotation: 0, length: 4 };
const bowl: LevelObject = { id: "bowl", type: "milk-bowl", x: 0, z: 3, rotation: 0 };
const objects = [wall, bowl];
const footprints = levelFootprints({ version: 1, objects });

test("touches near a narrow wall select it even on a small canvas", () => {
  const scale = { x: 8, z: 8 };
  assert.equal(selectDesignerObject([wall], footprints, { x: 0, z: 2 }, scale, true), wall);
  assert.equal(selectDesignerObject([wall], footprints, { x: 0, z: 2 }, scale, false), undefined);
  assert.equal(selectDesignerObject([wall], footprints, { x: 0, z: -3 }, scale, true), undefined);
});

test("an exact hit wins over a nearby touch target", () => {
  const scale = { x: 8, z: 8 };
  assert.equal(selectDesignerObject(objects, footprints, { x: 0, z: 3 }, scale, true, wall), bowl);
  assert.equal(selectDesignerObject(objects, footprints, { x: 0, z: 1 }, scale, true), wall);
});

test("the selected object remains draggable when footprints overlap", () => {
  const overlapping = [{ ...wall }, { ...bowl, z: 0 }];
  const boxes = levelFootprints({ version: 1, objects: overlapping });
  assert.equal(selectDesignerObject(overlapping, boxes, { x: 0, z: 0 }, { x: 10, z: 10 }, true, overlapping[0]), overlapping[0]);
  assert.equal(selectDesignerObject(overlapping, boxes, { x: 0, z: 0 }, { x: 10, z: 10 }, true), overlapping[1]);
});
