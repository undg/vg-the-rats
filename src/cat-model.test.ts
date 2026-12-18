import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { catTurn, createCat } from "./cat-model";

test("the cat turns across the angle boundary without snapping or spinning the long way", () => {
  const start = Math.PI - .3;
  const turn = catTurn(start, -Math.PI + .3, 1 / 60);
  assert.ok(turn.heading > start && turn.heading < start + .15);
  assert.ok(turn.lead > 0);
});

test("a planted hind paw stays on the ground while the opposite paw swings forward", () => {
  const { cat, animate } = createCat();
  const planted = cat.getObjectByName("paw--1-hind")!;
  const swinging = cat.getObjectByName("paw-1-hind")!;
  function walk(distance: number) {
    cat.position.z += distance;
    animate(1 / 60, distance, false, false, false, false);
  }
  for (let i = 0; i < 66; i++) walk(1.45 / 60);
  const start = planted.getWorldPosition(new Vector3());
  walk(.06);
  const end = planted.getWorldPosition(new Vector3());
  assert.ok(start.distanceTo(end) < .001);
  assert.ok(Math.abs(end.y - .09) < .001);
  assert.ok(swinging.getWorldPosition(new Vector3()).y > end.y + .05);
});
