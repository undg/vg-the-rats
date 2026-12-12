import { CAT_BOUNDS, CAT_RADIUS } from "../shared/level";
import { isBlocked, moveWithCollisions, nextWaypoint, type Point } from "../shared/collision";
import { placeRatOnRoof, releaseCarriedRat, type Cat, type Rat } from "./game";
import type { LevelRuntime } from "./level-runtime";

const KID_SPEED = 2.6;
const RAT_CONTACT_RADIUS = 1.3;
const CAT_CONTACT_RADIUS = 1.45;
const PLAY_SECONDS = 8;
const PLAY_COOLDOWN = 3;
export type Kid = { x: number; z: number; destination?: Point; safeSurfaceId?: string; carrying: string | null; playRemaining: number; cooldown: number };
export type ContactPositions = { cat: Point; rats: Map<string, Point> };

export function createKid(level: LevelRuntime, sibling?: Kid): Kid {
  const { cage, obstacles } = level;
  const candidates = [
    { x: cage.x - 4, z: cage.z }, { x: cage.x + 4, z: cage.z },
    { x: cage.x, z: cage.z - 4 }, { x: cage.x, z: cage.z + 4 },
    { x: -18, z: 14 }, { x: 18, z: -14 }, { x: -18, z: -14 }, { x: 18, z: 14 },
  ];
  let point = candidates.find((p) => inside(p) && !isBlocked(p, obstacles, CAT_RADIUS) && (!sibling || Math.hypot(p.x - sibling.x, p.z - sibling.z) > CAT_RADIUS * 2));
  for (let x = CAT_BOUNDS.minX; !point && x <= CAT_BOUNDS.maxX; x += 1) {
    for (let z = CAT_BOUNDS.minZ; z <= CAT_BOUNDS.maxZ; z += 1) {
      if (!isBlocked({ x, z }, obstacles, CAT_RADIUS) && (!sibling || Math.hypot(x - sibling.x, z - sibling.z) > CAT_RADIUS * 2)) { point = { x, z }; break; }
    }
  }
  return { ...(point ?? { x: 0, z: 0 }), carrying: null, playRemaining: 0, cooldown: 0 };
}

function inside(point: Point) {
  return point.x >= CAT_BOUNDS.minX && point.x <= CAT_BOUNDS.maxX && point.z >= CAT_BOUNDS.minZ && point.z <= CAT_BOUNDS.maxZ;
}

export function contactPositions(rats: Map<string, Rat>, cat: Cat): ContactPositions {
  return { cat: { x: cat.x, z: cat.z }, rats: new Map([...rats].map(([id, rat]) => [id, { x: rat.x, z: rat.z }])) };
}

// Contact must be caused by the animal moving towards the child, not the child approaching it.
function ranInto(from: Point, to: Point, kid: Kid, radius: number, level: LevelRuntime) {
  const dx = to.x - from.x, dz = to.z - from.z, lengthSquared = dx * dx + dz * dz;
  if (lengthSquared < 1e-10 || (kid.x - from.x) * dx + (kid.z - from.z) * dz <= 0) return false;
  const t = Math.max(0, Math.min(1, ((kid.x - from.x) * dx + (kid.z - from.z) * dz) / lengthSquared));
  const nearest = { x: from.x + t * dx, z: from.z + t * dz };
  return Math.hypot(nearest.x - kid.x, nearest.z - kid.z) <= radius
    && nextWaypoint(kid, nearest, level.obstacles, 0) === nearest;
}

function surfaceDestination(kid: Kid, surface: LevelRuntime["surfaces"][number], level: LevelRuntime) {
  const { obstacles } = level;
  const x = surface.width / 2 + CAT_RADIUS + .15, z = surface.depth / 2 + CAT_RADIUS + .15;
  const points = [
    { x: surface.x - x, z: surface.z }, { x: surface.x + x, z: surface.z },
    { x: surface.x, z: surface.z - z }, { x: surface.x, z: surface.z + z },
  ].filter((point) => inside(point) && !isBlocked(point, obstacles, CAT_RADIUS))
    .sort((a, b) => Math.hypot(a.x - kid.x, a.z - kid.z) - Math.hypot(b.x - kid.x, b.z - kid.z));
  return points.find((point) => nextWaypoint(kid, point, obstacles, CAT_RADIUS, CAT_BOUNDS));
}

/** Release a disconnected or removed rat at the child's safe floor position. */
export function releaseKidRat(kid: Kid, rat: Rat) {
  if (kid.carrying !== rat.id) return false;
  kid.carrying = null;
  kid.safeSurfaceId = undefined;
  kid.destination = undefined;
  rat.state = "free";
  rat.x = kid.x; rat.z = kid.z;
  rat.dx = rat.dz = rat.vx = rat.vz = 0;
  return true;
}

/** Advance the child after the animals, including contacts caused by their movement. */
export function updateKid(kid: Kid, rats: Map<string, Rat>, cat: Cat, previous: ContactPositions, dt: number, level: LevelRuntime, otherRats: Iterable<Rat> = [], siblings: Iterable<Kid> = []) {
  kid.cooldown = Math.max(0, kid.cooldown - dt);
  const playing = kid.playRemaining > 0;
  if (playing) {
    kid.playRemaining = Math.max(0, kid.playRemaining - dt);
    if (kid.playRemaining === 0) {
      cat.heldByKid = false;
      kid.cooldown = PLAY_COOLDOWN;
      for (const sibling of siblings) sibling.cooldown = PLAY_COOLDOWN;
      kid.destination = undefined;
      return;
    }
  }
  const carried = kid.carrying ? rats.get(kid.carrying) : undefined;
  if (kid.carrying && !carried) { kid.carrying = null; kid.safeSurfaceId = undefined; kid.destination = undefined; }
  if (!playing && !carried && !cat.heldByKid && kid.cooldown === 0 && !cat.surface && cat.jumpProgress === undefined && ranInto(previous.cat, cat, kid, CAT_CONTACT_RADIUS, level)) {
    if (cat.carrying) {
      const rat = rats.get(cat.carrying);
      if (rat) { releaseCarriedRat(rat, cat); rat.dx = rat.dz = rat.vx = rat.vz = 0; }
      cat.carrying = null;
    }
    delete cat.relax;
    cat.heldByKid = true;
    cat.x = kid.x; cat.z = kid.z;
    kid.playRemaining = PLAY_SECONDS;
    kid.destination = undefined;
    return;
  }
  if (!playing && !carried) {
    for (const rat of rats.values()) {
      const from = previous.rats.get(rat.id);
      if (rat.state !== "free" || !from || !ranInto(from, rat, kid, RAT_CONTACT_RADIUS, level)) continue;
      kid.carrying = rat.id;
      kid.destination = undefined;
      rat.state = "carried";
      rat.dx = rat.dz = rat.vx = rat.vz = 0;
      rat.x = kid.x; rat.z = kid.z;
      return;
    }
  }
  if (carried && !kid.destination) {
    const choices = level.surfaces
      .filter((surface) => surface.surface === "cage" || surface.surface === "fireplace")
      .map((surface) => ({ surface, destination: surfaceDestination(kid, surface, level) }))
      .filter((choice) => choice.destination !== undefined);
    const choice = choices[Math.floor(Math.random() * choices.length)];
    kid.safeSurfaceId = choice?.surface.id;
    kid.destination = choice?.destination;
  } else if (!carried && !kid.destination) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const point = { x: CAT_BOUNDS.minX + Math.random() * (CAT_BOUNDS.maxX - CAT_BOUNDS.minX), z: CAT_BOUNDS.minZ + Math.random() * (CAT_BOUNDS.maxZ - CAT_BOUNDS.minZ) };
      if (!isBlocked(point, level.obstacles, CAT_RADIUS) && nextWaypoint(kid, point, level.obstacles, CAT_RADIUS, CAT_BOUNDS)) { kid.destination = point; break; }
    }
  }
  if (!kid.destination) return;
  const waypoint = nextWaypoint(kid, kid.destination, level.obstacles, CAT_RADIUS, CAT_BOUNDS);
  if (!waypoint) { kid.destination = undefined; kid.safeSurfaceId = undefined; return; }
  const dx = waypoint.x - kid.x, dz = waypoint.z - kid.z, distance = Math.hypot(dx, dz);
  if (distance > 0) {
    const step = Math.min(distance, KID_SPEED * dt);
    Object.assign(kid, moveWithCollisions(kid, dx / distance * step, dz / distance * step, level.obstacles, CAT_RADIUS));
  }
  if (carried) { carried.x = kid.x; carried.z = kid.z; }
  if (playing) { cat.x = kid.x; cat.z = kid.z; }
  if (Math.hypot(kid.destination.x - kid.x, kid.destination.z - kid.z) < .05) {
    if (carried) {
      const surface = level.surfaces.find((item) => item.id === kid.safeSurfaceId);
      if (surface?.surface === "cage") placeRatOnRoof(carried, [...rats.values(), ...otherRats], level.cage);
      else if (surface?.surface === "fireplace") {
        carried.x = surface.x; carried.z = surface.z;
        carried.state = "roof"; carried.surface = "fireplace"; carried.surfaceId = surface.id;
      }
      if (carried.state === "roof") kid.carrying = null;
      kid.safeSurfaceId = undefined;
    }
    kid.destination = undefined;
  }
}
