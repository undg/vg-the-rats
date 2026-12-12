import { isBlocked, moveWithCollisions, nextWaypoint } from "../shared/collision";
import { CAT_BOUNDS, CAT_RADIUS, RAT_LIMIT_X, RAT_LIMIT_Z } from "../shared/level";
import { defaultLevelRuntime, type LevelRuntime } from "./level-runtime";
import type { CatActivity, CatRelaxation } from "../shared/cat-activity";
import type { Cat } from "./game";

const activities: CatActivity[] = ["drink", "sleep", "warm", "walk"];

function chooseActivity(cat: Cat, previous: CatActivity | undefined, random: () => number, level: LevelRuntime): CatRelaxation {
  const choices = activities.filter((activity) => activity !== previous);
  const activity = choices[Math.floor(random() * choices.length)];
  let destination = { x: 5, z: 4 };
  if (activity === "walk") {
    for (let i = 0; i < 20; i++) {
      const point = { x: (random() * 2 - 1) * RAT_LIMIT_X, z: (random() * 2 - 1) * RAT_LIMIT_Z };
      if (!isBlocked(point, level.obstacles, CAT_RADIUS)) { destination = point; break; }
    }
  } else {
    const items = activity === "drink" ? level.milkBowls : activity === "sleep" ? level.sofas : level.fireplaces;
    const item = items.reduce((nearest, candidate) => Math.hypot(candidate.x - cat.x, candidate.z - cat.z) < Math.hypot(nearest.x - cat.x, nearest.z - cat.z) ? candidate : nearest);
    const distance = (item.rotation === 90 || item.rotation === 270 ? item.width : item.depth) / 2 + CAT_RADIUS + .25;
    const direction = item.rotation * Math.PI / 180;
    destination = { x: item.x + Math.sin(direction) * distance, z: item.z + Math.cos(direction) * distance };
  }
  return { activity, phase: "travel", destination, remaining: 0 };
}

export function relaxCat(cat: Cat, dt: number, random: () => number = Math.random, level: LevelRuntime = defaultLevelRuntime) {
  if (!cat.relax) cat.relax = chooseActivity(cat, undefined, random, level);
  if (cat.relax.phase === "rest") {
    cat.relax.remaining -= dt;
    if (cat.relax.remaining <= 0) cat.relax = chooseActivity(cat, cat.relax.activity, random, level);
    return;
  }
  const waypoint = nextWaypoint(cat, cat.relax.destination, level.obstacles, CAT_RADIUS, CAT_BOUNDS);
  if (!waypoint) { cat.relax = chooseActivity(cat, cat.relax.activity, random, level); return; }
  const x = waypoint.x - cat.x, z = waypoint.z - cat.z;
  const distance = Math.hypot(x, z);
  const step = Math.min(distance, 3.5 * dt);
  if (distance > 0) {
    const next = moveWithCollisions(cat, x / distance * step, z / distance * step, level.obstacles, CAT_RADIUS);
    cat.x = next.x; cat.z = next.z;
  }
  if (Math.hypot(cat.relax.destination.x - cat.x, cat.relax.destination.z - cat.z) < .05) {
    cat.relax.phase = "rest";
    cat.relax.remaining = cat.relax.activity === "walk" ? 1 : 4 + random() * 4;
  }
}
