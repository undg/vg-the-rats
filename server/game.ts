import { CAGE, CAT_BOUNDS, CAT_ITEMS, CAT_RADIUS, OBSTACLES, RAT_LIMIT_X, RAT_LIMIT_Z, RAT_RADIUS } from "../shared/level";
import { moveWithCollisions, nearestOpenPoint, nextWaypoint } from "../shared/collision";
import type { CatRelaxation } from "../shared/cat-activity";
import { relaxCat } from "./cat-relax";
export { CAGE } from "../shared/level";

export type Rat = { id: string; name: string; x: number; z: number; dx: number; dz: number; vx: number; vz: number; score: number; state: "free" | "carried" | "caged" | "roof" | "jumping"; jumpProgress?: number; jumpStart?: { x: number; z: number }; jumpEnd?: { x: number; z: number } };
export type Cat = { x: number; z: number; carrying: string | null; speed: number; relax?: CatRelaxation };
export const CAT_START_SPEED = 3.5;
const SCORE_RATE = 17;
const FREE_MULTIPLIER = 67;
const CAGED_MULTIPLIER = 7;
const MILK_BOWL_MULTIPLIER = 670;
const MILK_BOWL_PURSUIT_SPEED_MULTIPLIER = 2;
export const MILK_BOWL_PROXIMITY = .3;
const milkBowl = CAT_ITEMS.find((item) => item.type === "milk-bowl")!;

function isNearMilkBowl(point: { x: number; z: number }) {
  const x = Math.max(0, Math.abs(point.x - milkBowl.x) - milkBowl.width / 2);
  const z = Math.max(0, Math.abs(point.z - milkBowl.z) - milkBowl.depth / 2);
  // Keep the exact proximity boundary inclusive despite coordinate rounding.
  return Math.hypot(x, z) <= RAT_RADIUS + MILK_BOWL_PROXIMITY + 1e-9;
}

export function isRatOnFloor(rat: Rat) {
  return rat.state === "free";
}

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
    if (isRatOnFloor(rat)) rat.score += SCORE_RATE * (isNearMilkBowl(rat) ? MILK_BOWL_MULTIPLIER : FREE_MULTIPLIER) * dt;
    else if (rat.state === "caged") rat.score = Math.max(0, rat.score - SCORE_RATE * CAGED_MULTIPLIER * dt);
    if (rat.state === "jumping") {
      rat.jumpProgress = Math.min(1, (rat.jumpProgress ?? 0) + dt / .8);
      if (rat.jumpStart && rat.jumpEnd) {
        rat.x = rat.jumpStart.x + (rat.jumpEnd.x - rat.jumpStart.x) * rat.jumpProgress;
        rat.z = rat.jumpStart.z + (rat.jumpEnd.z - rat.jumpStart.z) * rat.jumpProgress;
      }
      if (rat.jumpProgress === 1) { rat.state = "free"; delete rat.jumpProgress; delete rat.jumpStart; delete rat.jumpEnd; }
      continue;
    }
    if (!isRatOnFloor(rat) && rat.state !== "roof") continue;
    const targetX = rat.dx * 5, targetZ = rat.dz * 5;
    const changeX = targetX - rat.vx, changeZ = targetZ - rat.vz;
    const change = Math.hypot(changeX, changeZ);
    const factor = change > 0 ? Math.min(1, 20 * dt / change) : 0;
    rat.vx += changeX * factor;
    rat.vz += changeZ * factor;
    if (rat.state === "roof") {
      const stepX = rat.vx * dt, stepZ = rat.vz * dt;
      const edge = 2.2;
      const nextX = rat.x + stepX, nextZ = rat.z + stepZ;
      if (Math.abs(nextX - CAGE.x) >= edge || Math.abs(nextZ - CAGE.z) >= edge) {
        const tx = stepX ? (CAGE.x + Math.sign(stepX) * edge - rat.x) / stepX : Infinity;
        const tz = stepZ ? (CAGE.z + Math.sign(stepZ) * edge - rat.z) / stepZ : Infinity;
        const fraction = Math.min(tx, tz);
        rat.x += stepX * fraction;
        rat.z += stepZ * fraction;
        rat.jumpStart = { x: rat.x, z: rat.z };
        // Continue along the launch direction until the whole rat clears the cage.
        const landingEdge = edge + RAT_RADIUS + .1;
        const landingX = stepX ? (CAGE.x + Math.sign(stepX) * landingEdge - rat.x) / stepX : Infinity;
        const landingZ = stepZ ? (CAGE.z + Math.sign(stepZ) * landingEdge - rat.z) / stepZ : Infinity;
        const clearance = Math.min(landingX, landingZ);
        rat.jumpEnd = { x: rat.x + stepX * clearance, z: rat.z + stepZ * clearance };
        rat.state = "jumping";
        rat.jumpProgress = 0;
      } else { rat.x = nextX; rat.z = nextZ; }
      continue;
    }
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
    .filter(isRatOnFloor)
    .sort((a, b) => Number(isNearMilkBowl(b)) - Number(isNearMilkBowl(a))
      || Math.hypot(a.x - cat.x, a.z - cat.z) - Math.hypot(b.x - cat.x, b.z - cat.z))[0];
  if (!target) { relaxCat(cat, dt); return; }
  delete cat.relax;
  const destination = nearestOpenPoint(target, OBSTACLES, CAT_RADIUS);
  if (!destination) return;
  const waypoint = nextWaypoint(cat, destination, OBSTACLES, CAT_RADIUS, CAT_BOUNDS);
  if (!waypoint) return;
  const x = waypoint.x - cat.x, z = waypoint.z - cat.z;
  const distance = Math.hypot(x, z);
  cat.speed += .15 * dt;
  const pursuitMultiplier = !carried && isNearMilkBowl(target) ? MILK_BOWL_PURSUIT_SPEED_MULTIPLIER : 1;
  const step = Math.min(distance, cat.speed * pursuitMultiplier * dt);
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
