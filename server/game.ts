import { CAGE, CAT_BOUNDS, CAT_RADIUS, RAT_LIMIT_X, RAT_LIMIT_Z, RAT_RADIUS } from "../shared/level";
import { crossesBox, isBlocked, moveWithCollisions, nearestOpenPoint, nextWaypoint } from "../shared/collision";
import type { CatRelaxation } from "../shared/cat-activity";
import { relaxCat } from "./cat-relax";
import { defaultLevelRuntime, type LevelRuntime } from "./level-runtime";
export { CAGE } from "../shared/level";

type Surface = "cage" | "fireplace" | "sofa" | "fridge" | "sink" | "dishwasher" | "washing-machine";
type Jump = { jumpProgress?: number; jumpStart?: { x: number; z: number }; jumpEnd?: { x: number; z: number }; jumpEndSurface?: Surface; jumpEndSurfaceId?: string; jumpStartY?: number; jumpEndY?: number; surfaceId?: string };
export type Rat = Jump & { id: string; name: string; x: number; z: number; dx: number; dz: number; vx: number; vz: number; score: number; state: "free" | "carried" | "caged" | "roof" | "jumping"; surface?: Surface };
export type Cat = Jump & { x: number; z: number; carrying: string | null; speed: number; relax?: CatRelaxation; surface?: Surface; heldByKid?: boolean; alerted?: boolean };
export const CAT_START_SPEED = 3.5;
const SCORE_RATE = 17;
const FREE_MULTIPLIER = 67;
const CAGED_MULTIPLIER = 7;
const SAFE_SURFACE_MULTIPLIER = 3;
export const FIREPLACE_HEIGHT = 3.25;
export const SOFA_HEIGHT = .8;
const surfaceHeights: Record<Surface, number> = {
  cage: 2, fireplace: FIREPLACE_HEIGHT, sofa: SOFA_HEIGHT,
  fridge: 3.6, sink: 1.83, dishwasher: 2.1, "washing-machine": 2.1,
};
const HIGH_RISK_MULTIPLIER = 670;
const HIGH_RISK_PURSUIT_SPEED_MULTIPLIER = 2;
export const MILK_BOWL_PROXIMITY = .3;
export function isNearMilkBowl(point: { x: number; z: number }, milkBowls: LevelRuntime["milkBowls"]) {
  return milkBowls.some((milkBowl) => {
    const x = Math.max(0, Math.abs(point.x - milkBowl.x) - milkBowl.width / 2);
    const z = Math.max(0, Math.abs(point.z - milkBowl.z) - milkBowl.depth / 2);
    return Math.hypot(x, z) <= RAT_RADIUS + MILK_BOWL_PROXIMITY + 1e-9;
  });
}

export function ratIsHidden(rat: Rat, level: LevelRuntime = defaultLevelRuntime) {
  return isRatOnFloor(rat) && level.obstacles.some((box) =>
    (box.type === "table" || box.type === "chair" || box.type === "cardboard-box" || box.type === "low-shelf" || box.type === "rat-tunnel")
    && rat.x >= box.minX && rat.x <= box.maxX && rat.z >= box.minZ && rat.z <= box.maxZ);
}

export function ratScoreEffect(rat: Rat, level: LevelRuntime = defaultLevelRuntime): "bonus" | "loss" | undefined {
  if (isOnSofa(rat) || (isRatOnFloor(rat) && isNearMilkBowl(rat, level.milkBowls))) return "bonus";
  if ((rat.state === "caged" || rat.state === "roof") && rat.score > 0) return "loss";
  return undefined;
}

export function isRatOnFloor(rat: Rat) {
  return rat.state === "free";
}

function jumpHeight(jump: Jump) {
  const progress = jump.jumpProgress ?? 0;
  if (jump.jumpEndSurface === "fridge" && jump.jumpStartY === 0) return (jump.jumpEndY ?? 0) * Math.min(1, progress / .8);
  return (jump.jumpStartY ?? 2) * (1 - progress) + (jump.jumpEndY ?? 0) * progress + Math.sin(Math.PI * progress) * .8;
}

export function ratHeight(rat: Rat) {
  if (rat.state === "roof") return surfaceHeights[rat.surface ?? "cage"];
  return rat.state === "jumping" ? jumpHeight(rat) : 0;
}

export function catHeight(cat: Cat) {
  return cat.jumpProgress !== undefined ? jumpHeight(cat) : cat.surface === "sofa" ? SOFA_HEIGHT : 0;
}

function startJump(character: Rat | Cat, end: { x: number; z: number }, endSurface?: Surface, endSurfaceId?: string) {
  character.jumpStartY = "state" in character ? ratHeight(character) : catHeight(character);
  character.jumpEndY = endSurface ? surfaceHeights[endSurface] : 0;
  character.jumpStart = { x: character.x, z: character.z };
  character.jumpEnd = end;
  character.jumpEndSurface = endSurface;
  character.jumpEndSurfaceId = endSurfaceId;
  character.jumpProgress = 0;
  if ("state" in character) character.state = "jumping";
}

function advanceJump(character: Rat | Cat, dt: number) {
  character.jumpProgress = Math.min(1, (character.jumpProgress ?? 0) + dt / (character.jumpEndSurface === "fridge" && character.jumpStartY === 0 ? 1.5 : .4));
  if (character.jumpProgress > 1 - 1e-9) character.jumpProgress = 1;
  if (character.jumpStart && character.jumpEnd) {
    const horizontalProgress = character.jumpEndSurface === "fridge" && character.jumpStartY === 0 ? Math.max(0, (character.jumpProgress - .8) / .2) : character.jumpProgress;
    character.x = character.jumpStart.x + (character.jumpEnd.x - character.jumpStart.x) * horizontalProgress;
    character.z = character.jumpStart.z + (character.jumpEnd.z - character.jumpStart.z) * horizontalProgress;
  }
  if (character.jumpProgress === 1) {
    if ("state" in character) character.state = character.jumpEndSurface ? "roof" : "free";
    character.surface = character.jumpEndSurface;
    character.surfaceId = character.jumpEndSurfaceId;
    delete character.jumpEndSurfaceId;
    delete character.jumpProgress; delete character.jumpStart; delete character.jumpEnd;
    delete character.jumpEndSurface; delete character.jumpStartY; delete character.jumpEndY;
  }
}

function isOnSofa(rat: Rat) {
  return rat.state === "roof" && rat.surface === "sofa";
}

export function releaseCarriedRat(rat: Rat, cat: Cat) {
  if (cat.jumpProgress !== undefined) {
    rat.state = "jumping";
    rat.surface = cat.surface;
    rat.jumpProgress = cat.jumpProgress;
    rat.jumpStart = cat.jumpStart && { ...cat.jumpStart };
    rat.jumpEnd = cat.jumpEnd && { ...cat.jumpEnd };
    rat.jumpStartY = cat.jumpStartY; rat.jumpEndY = cat.jumpEndY;
    rat.jumpEndSurface = cat.jumpEndSurface;
    rat.surfaceId = cat.surfaceId; rat.jumpEndSurfaceId = cat.jumpEndSurfaceId;
  } else {
    rat.state = cat.surface === "sofa" ? "roof" : "free";
    rat.surface = cat.surface;
    rat.surfaceId = cat.surfaceId;
  }
}

export function placeRatOnRoof(rat: Rat, rats: Iterable<Rat>, cage: { x: number; z: number } = CAGE) {
  const occupied = new Set([...rats].filter((other) => other !== rat && other.state === "roof").map((other) => `${other.x},${other.z}`));
  for (let index = 0; index < 10; index++) {
    const x = cage.x + (index % 4 - 1.5) * .85;
    const z = cage.z + (Math.floor(index / 4) - 1) * 1.1;
    if (!occupied.has(`${x},${z}`)) { rat.x = x; rat.z = z; rat.state = "roof"; rat.surface = "cage"; delete rat.surfaceId; return; }
  }
}

export function removeRat(rats: Map<string, Rat>, cat: Cat, id: string) {
  rats.delete(id);
  if (cat.carrying === id) cat.carrying = null;
}

export function updateGame(rats: Map<string, Rat>, cat: Cat, dt: number, level: LevelRuntime = defaultLevelRuntime, onAlert?: () => void) {
  const { cage: CAGE, obstacles: OBSTACLES, ratObstacles: RAT_OBSTACLES, surfaces: raisedSurfaces, milkBowls } = level;
  const surfaceFor = (character: Rat | Cat) => raisedSurfaces.find((item) => item.id === character.surfaceId)
    ?? raisedSurfaces.find((item) => item.surface === (character.surface ?? "cage") && Math.abs(character.x - item.x) <= item.width / 2 + .01 && Math.abs(character.z - item.z) <= item.depth / 2 + .01)
    ?? raisedSurfaces.find((item) => item.surface === (character.surface ?? "cage"))!;
  for (const rat of rats.values()) {
    if (isRatOnFloor(rat) || isOnSofa(rat)) rat.score += SCORE_RATE * (ratScoreEffect(rat, level) === "bonus" ? HIGH_RISK_MULTIPLIER : FREE_MULTIPLIER) * dt;
    else if (rat.state === "caged" || rat.state === "roof") {
      const multiplier = rat.state === "caged" ? CAGED_MULTIPLIER : SAFE_SURFACE_MULTIPLIER;
      rat.score = Math.max(0, rat.score - SCORE_RATE * multiplier * dt);
    }
    if (rat.state === "jumping") {
      advanceJump(rat, dt);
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
      const surface = surfaceFor(rat);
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
        // Prefer a nearby raised surface in the direction of travel over a floor landing.
        const speed = Math.hypot(stepX, stepZ);
        const direction = { x: stepX / speed, z: stepZ / speed };
        const targets = raisedSurfaces.flatMap((target) => {
          if (target.id === surface.id) return [];
          const minX = target.x - target.width / 2, maxX = target.x + target.width / 2;
          const minZ = target.z - target.depth / 2, maxZ = target.z + target.depth / 2;
          const x1 = direction.x ? (minX - rat.x) / direction.x : -Infinity;
          const x2 = direction.x ? (maxX - rat.x) / direction.x : Infinity;
          const z1 = direction.z ? (minZ - rat.z) / direction.z : -Infinity;
          const z2 = direction.z ? (maxZ - rat.z) / direction.z : Infinity;
          if ((!direction.x && (rat.x <= minX || rat.x >= maxX)) || (!direction.z && (rat.z <= minZ || rat.z >= maxZ))) return [];
          const entry = Math.max(0, Math.min(x1, x2), Math.min(z1, z2));
          const exit = Math.min(Math.max(x1, x2), Math.max(z1, z2));
          if (entry > 1 || exit - entry < .1) return [];
          const distance = entry + Math.min(.1, (exit - entry) / 2);
          const end = { x: rat.x + direction.x * distance, z: rat.z + direction.z * distance };
          if (Math.abs(end.x) > RAT_LIMIT_X || Math.abs(end.z) > RAT_LIMIT_Z
            || OBSTACLES.some((box) => box.id !== surface.id && box.id !== target.id && crossesBox(rat, end, box))) return [];
          return [{ target, end, entry }];
        }).sort((a, b) => a.entry - b.entry);
        if (targets.length) {
          const { target, end } = targets[0];
          startJump(rat, end, target.surface, target.id);
          continue;
        }
        // Continue along the launch direction until the whole rat clears the surface.
        const clearance = RAT_RADIUS + .1;
        const landingX = stepX ? ((stepX > 0 ? maxX + clearance : minX - clearance) - rat.x) / stepX : Infinity;
        const landingZ = stepZ ? ((stepZ > 0 ? maxZ + clearance : minZ - clearance) - rat.z) / stepZ : Infinity;
        const distance = Math.min(landingX, landingZ);
        const end = { x: rat.x + stepX * distance, z: rat.z + stepZ * distance };
        if (Math.abs(end.x) <= RAT_LIMIT_X && Math.abs(end.z) <= RAT_LIMIT_Z && !isBlocked(end, RAT_OBSTACLES, RAT_RADIUS)) startJump(rat, end);
        else rat.vx = rat.vz = 0;
      } else { rat.x = nextX; rat.z = nextZ; }
      continue;
    }
    const next = moveWithCollisions(rat, rat.vx * dt, rat.vz * dt, RAT_OBSTACLES, RAT_RADIUS);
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
        }, surface.surface, surface.id);
        break;
      }
    }
  }

  if (cat.heldByKid) { cat.alerted = false; return; }
  let carried = cat.carrying ? rats.get(cat.carrying) : undefined;
  if (cat.carrying && !carried) cat.carrying = null;
  if (cat.jumpProgress !== undefined) {
    advanceJump(cat, dt);
    if (carried) { carried.x = cat.x; carried.z = cat.z; }
    return;
  }
  if (!carried && cat.relax?.phase === "rest" && (cat.relax.activity === "sleep" || cat.relax.activity === "drink")) {
    relaxCat(cat, dt, Math.random, level);
    return;
  }
  const cageX = cat.x - CAGE.x, cageZ = cat.z - CAGE.z;
  const cageDistance = Math.max(Math.abs(cageX), Math.abs(cageZ));
  const cageTarget = cageDistance > 0
    ? { x: CAGE.x + cageX / cageDistance * 3.2, z: CAGE.z + cageZ / cageDistance * 3.2 }
    : { x: CAGE.x + 3.2, z: CAGE.z };
  const candidates = [...rats.values()].filter((rat) => isOnSofa(rat) || (isRatOnFloor(rat) && !ratIsHidden(rat, level)));
  const priority = (rat: Rat) => Number(isOnSofa(rat) || isNearMilkBowl(rat, milkBowls));
  const currentSofa = cat.surface === "sofa" ? surfaceFor(cat) : undefined;
  const exits = currentSofa ? [
    { x: currentSofa.x - currentSofa.width / 2 - CAT_RADIUS - .1, z: cat.z },
    { x: currentSofa.x + currentSofa.width / 2 + CAT_RADIUS + .1, z: cat.z },
    { x: cat.x, z: currentSofa.z - currentSofa.depth / 2 - CAT_RADIUS - .1 },
    { x: cat.x, z: currentSofa.z + currentSofa.depth / 2 + CAT_RADIUS + .1 },
  ].filter((point) => point.x >= CAT_BOUNDS.minX && point.x <= CAT_BOUNDS.maxX && point.z >= CAT_BOUNDS.minZ && point.z <= CAT_BOUNDS.maxZ && !isBlocked(point, OBSTACLES, CAT_RADIUS))
    .sort((a, b) => Math.hypot(a.x - cat.x, a.z - cat.z) - Math.hypot(b.x - cat.x, b.z - cat.z)) : [];
  // The cat leaves its current sofa through the nearest clear exit.
  const origin = currentSofa ? exits[0] : cat;
  const sofaRoute = (rat: Rat, from: { x: number; z: number }) => {
    const surface = surfaceFor(rat);
    const x = Math.max(surface.x - surface.width / 2 + .1, Math.min(surface.x + surface.width / 2 - .1, rat.x));
    const z = Math.max(surface.z - surface.depth / 2 + .1, Math.min(surface.z + surface.depth / 2 - .1, rat.z));
    const landing = { x, z };
    const otherObstacles = OBSTACLES.filter((box) => box.id !== surface.id);
    const approaches = [
      { x: surface.x - surface.width / 2 - CAT_RADIUS - .01, z },
      { x: surface.x + surface.width / 2 + CAT_RADIUS + .01, z },
      { x, z: surface.z - surface.depth / 2 - CAT_RADIUS - .01 },
      { x, z: surface.z + surface.depth / 2 + CAT_RADIUS + .01 },
    ].sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z));
    for (const destination of approaches) {
      if (nextWaypoint(destination, landing, otherObstacles, 0) !== landing) continue;
      const waypoint = nextWaypoint(from, destination, OBSTACLES, CAT_RADIUS, CAT_BOUNDS);
      if (waypoint) return { destination, waypoint };
    }
  };
  let pursuitRoute: { destination: { x: number; z: number }; waypoint: { x: number; z: number } } | undefined;
  const pursued = carried ? undefined : candidates.sort((a, b) => priority(b) - priority(a)
    || Math.hypot(a.x - cat.x, a.z - cat.z) - Math.hypot(b.x - cat.x, b.z - cat.z)).find((rat) => {
    if (currentSofa && isOnSofa(rat) && surfaceFor(rat).id === currentSofa.id) return true;
    if (!origin) return false;
    if (isOnSofa(rat)) pursuitRoute = sofaRoute(rat, origin);
    else {
      const destination = nearestOpenPoint(rat, OBSTACLES, CAT_RADIUS);
      const waypoint = destination && nextWaypoint(origin, destination, OBSTACLES, CAT_RADIUS, CAT_BOUNDS);
      pursuitRoute = destination && waypoint ? { destination, waypoint } : undefined;
    }
    return !!pursuitRoute;
  });
  const alerted = Boolean(pursued && priority(pursued));
  if (alerted && !cat.alerted) onAlert?.();
  cat.alerted = alerted;
  const target = carried ? cageTarget : pursued;
  const pursuedSofa = pursued && isOnSofa(pursued) ? surfaceFor(pursued) : undefined;
  const sofa = cat.surface === "sofa" ? surfaceFor(cat) : pursuedSofa ?? level.sofas.reduce((nearest, item) =>
    Math.hypot(item.x - (cat.relax?.destination.x ?? cat.x), item.z - (cat.relax?.destination.z ?? cat.z)) < Math.hypot(nearest.x - (cat.relax?.destination.x ?? cat.x), nearest.z - (cat.relax?.destination.z ?? cat.z)) ? item : nearest);
  if (cat.surface === "sofa" && (carried || !pursuedSofa || pursuedSofa.id !== sofa.id)) {
    if (target) delete cat.relax;
    if (exits[0]) startJump(cat, exits[0]);
    return;
  }
  if (!target) {
    relaxCat(cat, dt, Math.random, level);
    if (cat.relax?.phase === "rest" && cat.relax.activity === "sleep") {
      const destination = cat.relax.destination;
      const sleepSofa = level.sofas.reduce((nearest, item) => Math.hypot(item.x - destination.x, item.z - destination.z) < Math.hypot(nearest.x - destination.x, nearest.z - destination.z) ? item : nearest);
      startJump(cat, { x: sleepSofa.x, z: sleepSofa.z }, "sofa", sleepSofa.id);
    }
    return;
  }
  delete cat.relax;
  const onSofa = cat.surface === "sofa";
  const destination = onSofa ? target : carried ? nearestOpenPoint(target, OBSTACLES, CAT_RADIUS) : pursuitRoute?.destination;
  const waypoint = onSofa ? destination : carried && destination ? nextWaypoint(cat, destination, OBSTACLES, CAT_RADIUS, CAT_BOUNDS) : pursuitRoute?.waypoint;
  if (!destination) return;
  if (!waypoint) return;
  const x = waypoint.x - cat.x, z = waypoint.z - cat.z;
  const distance = Math.hypot(x, z);
  cat.speed += .15 * dt;
  const pursuitMultiplier = candidates.some(isOnSofa) || (pursued && isNearMilkBowl(pursued, milkBowls)) ? HIGH_RISK_PURSUIT_SPEED_MULTIPLIER : 1;
  const step = Math.min(distance, cat.speed * pursuitMultiplier * dt);
  if (distance > 0) {
    const next = onSofa
      ? { x: Math.max(sofa.x - sofa.width / 2 + .1, Math.min(sofa.x + sofa.width / 2 - .1, cat.x + x / distance * step)),
          z: Math.max(sofa.z - sofa.depth / 2 + .1, Math.min(sofa.z + sofa.depth / 2 - .1, cat.z + z / distance * step)) }
      : moveWithCollisions(cat, x / distance * step, z / distance * step, OBSTACLES, CAT_RADIUS);
    cat.x = next.x; cat.z = next.z;
  }
  if (!onSofa && pursued && isOnSofa(pursued)) {
    if (Math.hypot(destination.x - cat.x, destination.z - cat.z) <= .1) {
      startJump(cat, {
        x: Math.max(sofa.x - sofa.width / 2 + .1, Math.min(sofa.x + sofa.width / 2 - .1, pursued.x)),
        z: Math.max(sofa.z - sofa.depth / 2 + .1, Math.min(sofa.z + sofa.depth / 2 - .1, pursued.z)),
      }, "sofa", sofa.id);
    }
    return;
  }
  const targetDistance = Math.hypot(target.x - cat.x, target.z - cat.z);
  if (pursued && targetDistance <= .75 && (onSofa || nextWaypoint(cat, target, OBSTACLES, 0) === target)) {
    carried = pursued;
    carried.state = "carried";
    delete carried.surface; delete carried.surfaceId;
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
