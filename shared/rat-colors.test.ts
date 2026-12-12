import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isRatCoatColors, ratCoatColors } from "./rat-colors";

test("a coat requires exactly three colours from the existing palette", () => {
  assert.equal(isRatCoatColors(["#000000", "#ffffff", "#9b6b49"]), true);
  assert.equal(isRatCoatColors(["#ffffff", "#ffffff", "#ffffff"]), true);
  for (const input of [null, "#ffffff", [], ["#ffffff"], ["#000000", "#ffffff", "#123456"], ["#000000", "#ffffff", "#9b6b49", "#eaa36c"]]) {
    assert.equal(isRatCoatColors(input), false);
  }
});

test("old single-colour profiles remain solid and palettes are copied", () => {
  assert.deepEqual(ratCoatColors(undefined, "#6a9fdf"), ["#6a9fdf", "#6a9fdf", "#6a9fdf"]);
  const palette = ["#000000", "#ffffff", "#9b6b49"];
  const result = ratCoatColors(palette, "#6a9fdf");
  assert.deepEqual(result, palette);
  result[0] = "#eaa36c";
  assert.equal(palette[0], "#000000");
});
