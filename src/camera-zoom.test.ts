import { test } from "node:test";
import { strict as assert } from "node:assert";
import { savedZoomLevel, zoomLevels } from "./camera-zoom";

test("zoom levels go from closest to farthest and preserve the old distances", () => {
  assert.equal(zoomLevels.length, 10);
  assert.equal(zoomLevels[5], .7);
  assert.equal(zoomLevels[7], 1);
  assert.equal(zoomLevels[9], 1.4);
  for (let i = 1; i < zoomLevels.length; i++) assert.ok(zoomLevels[i] > zoomLevels[i - 1]);
});

test("saved zoom levels include previous names and reject invalid values", () => {
  assert.equal(savedZoomLevel("close"), 6);
  assert.equal(savedZoomLevel("normal"), 8);
  assert.equal(savedZoomLevel("far"), 10);
  assert.equal(savedZoomLevel("1"), 1);
  assert.equal(savedZoomLevel("10"), 10);
  assert.equal(savedZoomLevel("11"), 8);
  assert.equal(savedZoomLevel(null), 8);
});
