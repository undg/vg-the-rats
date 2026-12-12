import { CAGE, CAT_RADIUS, OBSTACLES, RAT_LIMIT_X, RAT_LIMIT_Z, RAT_RADIUS } from "../shared/level";
import { moveWithCollisions, nearestOpenPoint, nextWaypoint } from "../shared/collision";
import type { CatRelaxation } from "../shared/cat-activity";
import { relaxCat } from "./cat-relax";
export { CAGE } from "../shared/level";

export type Rat = { id: string; name: string; x: number; z: number; dx: number; dz: number; vx: number; vz: number; score: number; state: "free" | "carried" | "caged" | "roof" | "jumping"; jumpProgress?: number; jumpStartX?: number };
export type Cat = { x: number; z: number; carrying: string | null; speed: number; relax?: CatRelaxation };
export const CAT_START_SPEED = 3.5;
const SCORE_RATE = 17;
const FREE_MULTIPLIER = 67;
const CAGED_MULTIPLIER = 7;

export function placeRatOnRoof(rat: Rat, rats: Iterable<Rat>) {
  const occupied = new Set([...rats].filter((other) => other !== rat && other.state === "roof").map((other) => `${other.x},${other.z}`));
  for (let index = 0; index < 10; index++) {
    const x = CAGE.x + (index % 4 - 1.5) * .85;
    const z = CAGE.z + (Math.floor(index / 4) - 1) * 1.1;
    if (!occupied.has(`${x},${z}`)) { rat.x = x; rat.z = z; rat.state = "roof"; return; }
  }
}

export function removeRat(rats: Map<string, Rat>, cat: Cat, id: string) {
  rats.delete(id);
  if (cat.carrying === id) cat.carrying = null;
}

export function updateGame(rats: Map<string, Rat>, cat: Cat, dt: number) {
  for (const rat of rats.values()) {
    if (rat.state === "free") rat.score += SCORE_RATE * FREE_MULTIPLIER * dt;
    else if (rat.state === "caged") rat.score = Math.max(0, rat.score - SCORE_RATE * CAGED_MULTIPLIER * dt);
    if (rat.state === "jumping") {
      rat.jumpProgress = Math.min(1, (rat.jumpProgress ?? 0) + dt / .8);
      rat.jumpStartX ??= rat.x;
      rat.x = rat.jumpStartX + (CAGE.x + 3 - rat.jumpStartX) * rat.jumpProgress;
      if (rat.jumpProgress === 1) { rat.x = CAGE.x + 3; rat.state = "free"; delete rat.jumpProgress; delete rat.jumpStartX; }
      continue;
    }
    if (rat.state !== "free") continue;
    const targetX = rat.dx * 5, targetZ = rat.dz * 5;
    const changeX = targetX - rat.vx, changeZ = targetZ - rat.vz;
    const change = Math.hypot(changeX, changeZ);
    const factor = change > 0 ? Math.min(1, 20 * dt / change) : 0;
    rat.vx += changeX * factor;
    rat.vz += changeZ * factor;
    const next = moveWithCollisions(rat, rat.vx * dt, rat.vz * dt, OBSTACLES, RAT_RADIUS);
    rat.x = Math.max(-RAT_LIMIT_X, Math.min(RAT_LIMIT_X, next.x));
    rat.z = Math.max(-RAT_LIMIT_Z, Math.min(RAT_LIMIT_Z, next.z));
  }

  let carried = cat.carrying ? rats.get(cat.carrying) : undefined;
  if (cat.carrying && !carried) cat.carrying = null;
  const cageX = cat.x - CAGE.x, cageZ = cat.z - CAGE.z;
  const cageDistance = Math.max(Math.abs(cageX), Math.abs(cageZ));
  const cageTarget = cageDistance > 0
    ? { x: CAGE.x + cageX / cageDistance * 3.2, z: CAGE.z + cageZ / cageDistance * 3.2 }
    : { x: CAGE.x + 3.2, z: CAGE.z };
  const target = carried ? cageTarget : [...rats.values()]
    .filter((rat) => rat.state === "free")
    .sort((a, b) => Math.hypot(a.x - cat.x, a.z - cat.z) - Math.hypot(b.x - cat.x, b.z - cat.z))[0];
  if (!target) { relaxCat(cat, dt); return; }
  delete cat.relax;
  const destination = nearestOpenPoint(target, OBSTACLES, CAT_RADIUS);
  if (!destination) return;
  const waypoint = nextWaypoint(cat, destination, OBSTACLES, CAT_RADIUS);
  if (!waypoint) return;
  const x = waypoint.x - cat.x, z = waypoint.z - cat.z;
  const distance = Math.hypot(x, z);
  cat.speed += .15 * dt;
  const step = Math.min(distance, cat.speed * dt);
  if (distance > 0) {
    const next = moveWithCollisions(cat, x / distance * step, z / distance * step, OBSTACLES, CAT_RADIUS);
    cat.x = next.x; cat.z = next.z;
  }
  const targetDistance = Math.hypot(target.x - cat.x, target.z - cat.z);
  if (!carried && targetDistance <= .75 && nextWaypoint(cat, target, OBSTACLES, 0) === target) {
    carried = target as Rat;
    carried.state = "carried";
    carried.dx = carried.dz = carried.vx = carried.vz = 0;
    cat.carrying = carried.id;
  }
  if (carried) {
    carried.x = cat.x;
    carried.z = cat.z;
    if (target === cageTarget && targetDistance < .1) {
      carried.state = "caged";
      carried.x = CAGE.x;
      carried.z = CAGE.z;
      cat.carrying = null;
      cat.speed = CAT_START_SPEED;
    }
  }
}
