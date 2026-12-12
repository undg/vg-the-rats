import { test } from "node:test";
import { strict as assert } from "node:assert";
import { clampZoomLevel, pinchZoomLevel, savedZoomLevel, zoomLevels } from "./camera-zoom";

test("zoom levels go from closest to farthest and preserve the old distances", () => {
  assert.equal(zoomLevels.length, 10);
  assert.equal(zoomLevels[5], .7);
  assert.equal(zoomLevels[7], 1);
  assert.equal(zoomLevels[9], 1.4);
  for (let i = 1; i < zoomLevels.length; i++) assert.ok(zoomLevels[i] > zoomLevels[i - 1]);
});

test("pinching apart zooms in, pinching together zooms out, and levels stay bounded", () => {
  assert.equal(pinchZoomLevel(5, 100, 120), 4);
  assert.equal(pinchZoomLevel(5, 120, 100), 6);
  assert.equal(pinchZoomLevel(1, 100, 300), 1);
  assert.equal(pinchZoomLevel(10, 100, 20), 10);
  assert.equal(pinchZoomLevel(5, 0, 100), 5);
  assert.equal(clampZoomLevel(0), 1);
  assert.equal(clampZoomLevel(11), 10);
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
