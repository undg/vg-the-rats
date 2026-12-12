import { isBlocked, moveWithCollisions, nextWaypoint } from "../shared/collision";
import { CAT_BOUNDS, CAT_ITEMS, CAT_RADIUS, OBSTACLES, RAT_LIMIT_X, RAT_LIMIT_Z } from "../shared/level";
import type { CatActivity, CatRelaxation } from "../shared/cat-activity";
import type { Cat } from "./game";

const activities: CatActivity[] = ["drink", "sleep", "warm", "walk"];

function chooseActivity(previous: CatActivity | undefined, random: () => number): CatRelaxation {
  const choices = activities.filter((activity) => activity !== previous);
  const activity = choices[Math.floor(random() * choices.length)];
  let destination = { x: 5, z: 4 };
  if (activity === "walk") {
    for (let i = 0; i < 20; i++) {
      const point = { x: (random() * 2 - 1) * RAT_LIMIT_X, z: (random() * 2 - 1) * RAT_LIMIT_Z };
      if (!isBlocked(point, OBSTACLES, CAT_RADIUS)) { destination = point; break; }
    }
  } else {
    const type = activity === "drink" ? "milk-bowl" : activity === "sleep" ? "cat-bed" : "fireplace";
    const item = CAT_ITEMS.find((candidate) => candidate.type === type)!;
    destination = { x: item.x, z: item.z + item.depth / 2 + CAT_RADIUS + .25 };
  }
  return { activity, phase: "travel", destination, remaining: 0 };
}

export function relaxCat(cat: Cat, dt: number, random: () => number = Math.random) {
  if (!cat.relax) cat.relax = chooseActivity(undefined, random);
  if (cat.relax.phase === "rest") {
    cat.relax.remaining -= dt;
    if (cat.relax.remaining <= 0) cat.relax = chooseActivity(cat.relax.activity, random);
    return;
  }
  const waypoint = nextWaypoint(cat, cat.relax.destination, OBSTACLES, CAT_RADIUS, CAT_BOUNDS);
  if (!waypoint) { cat.relax = chooseActivity(cat.relax.activity, random); return; }
  const x = waypoint.x - cat.x, z = waypoint.z - cat.z;
  const distance = Math.hypot(x, z);
  const step = Math.min(distance, 3.5 * dt);
  if (distance > 0) {
    const next = moveWithCollisions(cat, x / distance * step, z / distance * step, OBSTACLES, CAT_RADIUS);
    cat.x = next.x; cat.z = next.z;
  }
  if (Math.hypot(cat.relax.destination.x - cat.x, cat.relax.destination.z - cat.z) < .05) {
    cat.relax.phase = "rest";
    cat.relax.remaining = cat.relax.activity === "walk" ? 1 : 4 + random() * 4;
  }
}
