import { CAGE, CAT_BOUNDS, CAT_ITEMS, CAT_RADIUS, OBSTACLES, RAT_LIMIT_X, RAT_LIMIT_Z, RAT_RADIUS } from "../shared/level";
import { isBlocked, moveWithCollisions, nearestOpenPoint, nextWaypoint } from "../shared/collision";
import type { CatRelaxation } from "../shared/cat-activity";
import { relaxCat } from "./cat-relax";
export { CAGE } from "../shared/level";

type Surface = "cage" | "fireplace";
export type Rat = { id: string; name: string; x: number; z: number; dx: number; dz: number; vx: number; vz: number; score: number; state: "free" | "carried" | "caged" | "roof" | "jumping"; jumpProgress?: number; jumpStart?: { x: number; z: number }; jumpEnd?: { x: number; z: number }; surface?: Surface; jumpEndSurface?: Surface; jumpStartY?: number; jumpEndY?: number; jumpDuration?: number };
export type Cat = { x: number; z: number; carrying: string | null; speed: number; relax?: CatRelaxation };
export const CAT_START_SPEED = 3.5;
const SCORE_RATE = 17;
const FREE_MULTIPLIER = 67;
const CAGED_MULTIPLIER = 7;
const SAFE_SURFACE_MULTIPLIER = 3;
export const FIREPLACE_HEIGHT = 3.25;
const fireplace = CAT_ITEMS.find((item) => item.type === "fireplace")!;
const raisedSurfaces = [
  { ...CAGE, width: 4.4, depth: 4.4, surface: "cage", height: 2 },
  { ...fireplace, surface: "fireplace", height: FIREPLACE_HEIGHT },
] as const;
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

export function ratHeight(rat: Rat) {
  if (rat.state === "roof") return raisedSurfaces.find((item) => item.surface === (rat.surface ?? "cage"))!.height;
  if (rat.state !== "jumping") return 0;
  const progress = rat.jumpProgress ?? 0;
  return (rat.jumpStartY ?? 2) * (1 - progress) + (rat.jumpEndY ?? 0) * progress + Math.sin(Math.PI * progress) * .8;
}

function startJump(rat: Rat, end: { x: number; z: number }, endSurface?: Surface) {
  rat.jumpStartY = ratHeight(rat);
  rat.jumpEndY = raisedSurfaces.find((item) => item.surface === endSurface)?.height ?? 0;
  rat.jumpDuration = .4;
  rat.jumpStart = { x: rat.x, z: rat.z };
  rat.jumpEnd = end;
  rat.jumpEndSurface = endSurface;
  rat.jumpProgress = 0;
  rat.state = "jumping";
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
    else if (rat.state === "caged" || rat.state === "roof") {
      const multiplier = rat.state === "caged" ? CAGED_MULTIPLIER : SAFE_SURFACE_MULTIPLIER;
      rat.score = Math.max(0, rat.score - SCORE_RATE * multiplier * dt);
    }
    if (rat.state === "jumping") {
      rat.jumpProgress = Math.min(1, (rat.jumpProgress ?? 0) + dt / (rat.jumpDuration ?? .8));
      if (rat.jumpStart && rat.jumpEnd) {
        rat.x = rat.jumpStart.x + (rat.jumpEnd.x - rat.jumpStart.x) * rat.jumpProgress;
        rat.z = rat.jumpStart.z + (rat.jumpEnd.z - rat.jumpStart.z) * rat.jumpProgress;
      }
      if (rat.jumpProgress === 1) {
        rat.state = rat.jumpEndSurface ? "roof" : "free";
        rat.surface = rat.jumpEndSurface;
        delete rat.jumpProgress; delete rat.jumpStart; delete rat.jumpEnd;
        delete rat.jumpEndSurface; delete rat.jumpStartY; delete rat.jumpEndY; delete rat.jumpDuration;
      }
      continue;
    }
    if (!isRatOnFloor(rat) && rat.state !== "roof") continue;
    const targetX = rat.dx * 5.5, targetZ = rat.dz * 5.5;
    const changeX = targetX - rat.vx, changeZ = targetZ - rat.vz;
    const change = Math.hypot(changeX, changeZ);
    const factor = change > 0 ? Math.min(1, 20 * dt / change) : 0;
    rat.vx += changeX * factor;
    rat.vz += changeZ * factor;
    if (rat.state === "roof") {
      const surface = raisedSurfaces.find((item) => item.surface === (rat.surface ?? "cage"))!;
      const minX = surface.x - surface.width / 2, maxX = surface.x + surface.width / 2;
      const minZ = surface.z - surface.depth / 2, maxZ = surface.z + surface.depth / 2;
      const nextX = Math.max(-RAT_LIMIT_X, Math.min(RAT_LIMIT_X, rat.x + rat.vx * dt));
      const nextZ = Math.max(-RAT_LIMIT_Z, Math.min(RAT_LIMIT_Z, rat.z + rat.vz * dt));
      const stepX = nextX - rat.x, stepZ = nextZ - rat.z;
      if ((stepX < 0 && nextX <= minX) || (stepX > 0 && nextX >= maxX)
        || (stepZ < 0 && nextZ <= minZ) || (stepZ > 0 && nextZ >= maxZ)) {
        const tx = stepX ? ((stepX > 0 ? maxX : minX) - rat.x) / stepX : Infinity;
        const tz = stepZ ? ((stepZ > 0 ? maxZ : minZ) - rat.z) / stepZ : Infinity;
        const fraction = Math.min(tx, tz);
        rat.x += stepX * fraction;
        rat.z += stepZ * fraction;
        // Continue along the launch direction until the whole rat clears the surface.
        const clearance = RAT_RADIUS + .1;
        const landingX = stepX ? ((stepX > 0 ? maxX + clearance : minX - clearance) - rat.x) / stepX : Infinity;
        const landingZ = stepZ ? ((stepZ > 0 ? maxZ + clearance : minZ - clearance) - rat.z) / stepZ : Infinity;
        const distance = Math.min(landingX, landingZ);
        const end = { x: rat.x + stepX * distance, z: rat.z + stepZ * distance };
        if (Math.abs(end.x) <= RAT_LIMIT_X && Math.abs(end.z) <= RAT_LIMIT_Z && !isBlocked(end, OBSTACLES, RAT_RADIUS)) startJump(rat, end);
        else rat.vx = rat.vz = 0;
      } else { rat.x = nextX; rat.z = nextZ; }
      continue;
    }
    const next = moveWithCollisions(rat, rat.vx * dt, rat.vz * dt, OBSTACLES, RAT_RADIUS);
    rat.x = Math.max(-RAT_LIMIT_X, Math.min(RAT_LIMIT_X, next.x));
    rat.z = Math.max(-RAT_LIMIT_Z, Math.min(RAT_LIMIT_Z, next.z));
    for (const surface of raisedSurfaces) {
      const minX = surface.x - surface.width / 2, maxX = surface.x + surface.width / 2;
      const minZ = surface.z - surface.depth / 2, maxZ = surface.z + surface.depth / 2;
      const onXFace = rat.z > minZ - RAT_RADIUS && rat.z < maxZ + RAT_RADIUS
        && ((Math.abs(rat.x - (minX - RAT_RADIUS)) < 1e-9 && rat.dx > 0 && rat.vx > 0)
          || (Math.abs(rat.x - (maxX + RAT_RADIUS)) < 1e-9 && rat.dx < 0 && rat.vx < 0));
      const onZFace = rat.x > minX - RAT_RADIUS && rat.x < maxX + RAT_RADIUS
        && ((Math.abs(rat.z - (minZ - RAT_RADIUS)) < 1e-9 && rat.dz > 0 && rat.vz > 0)
          || (Math.abs(rat.z - (maxZ + RAT_RADIUS)) < 1e-9 && rat.dz < 0 && rat.vz < 0));
      if (dt > 0 && (onXFace || onZFace)) {
        startJump(rat, {
          x: Math.max(-RAT_LIMIT_X, Math.min(RAT_LIMIT_X, Math.max(minX + .1, Math.min(maxX - .1, rat.x)))),
          z: Math.max(-RAT_LIMIT_Z, Math.min(RAT_LIMIT_Z, Math.max(minZ + .1, Math.min(maxZ - .1, rat.z)))),
        }, surface.surface);
        break;
      }
    }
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
