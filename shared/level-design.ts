import { CAGE, CAT_ITEMS, INTERIOR_WALLS, LEVEL, WALL_THICKNESS } from "./level";

export const LEVEL_SLOT_COUNT = 20;
export const REQUIRED_OBJECT_TYPES = ["cage", "cat", "sofa", "fireplace", "milk-bowl"] as const;
export const OPTIONAL_OBJECT_TYPES = ["cat-bed", "wall", "table", "chair", "cardboard-box", "low-shelf", "rat-tunnel", "fridge", "sink", "dishwasher", "washing-machine"] as const;
export type LevelObjectType = typeof REQUIRED_OBJECT_TYPES[number] | typeof OPTIONAL_OBJECT_TYPES[number];
export type Rotation = 0 | 90 | 180 | 270;
export type LevelObject = { id: string; type: LevelObjectType; x: number; z: number; rotation: Rotation; length?: number };
export type LevelDesign = { version: 1; objects: LevelObject[] };

/** Validate untrusted editor data without imposing layout clearance rules. */
export function parseLevelDesign(value: unknown): LevelDesign {
  if (!value || typeof value !== "object") throw new Error("Level must be an object");
  const level = value as Record<string, unknown>;
  if (level.version !== 1 || !Array.isArray(level.objects) || level.objects.length > 200) throw new Error("Invalid level format");
  const ids = new Set<string>();
  const counts = new Map<string, number>();
  const types: readonly string[] = [...REQUIRED_OBJECT_TYPES, ...OPTIONAL_OBJECT_TYPES];
  const objects = level.objects.map((value: unknown): LevelObject => {
    if (!value || typeof value !== "object") throw new Error("Invalid object");
    const item = value as Record<string, unknown>;
    if (typeof item.id !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(item.id) || ids.has(item.id)) throw new Error("Invalid or duplicate object id");
    if (typeof item.type !== "string" || !types.includes(item.type)) throw new Error("Unknown object type");
    if (typeof item.x !== "number" || !Number.isFinite(item.x) || Math.abs(item.x) > LEVEL.width / 2 || typeof item.z !== "number" || !Number.isFinite(item.z) || Math.abs(item.z) > LEVEL.depth / 2) throw new Error("Object outside room");
    if (item.rotation !== 0 && item.rotation !== 90 && item.rotation !== 180 && item.rotation !== 270) throw new Error("Invalid rotation");
    if (item.type === "wall" && (typeof item.length !== "number" || !Number.isFinite(item.length) || item.length < .3 || item.length > LEVEL.width)) throw new Error("Invalid wall length");
    if (item.type !== "wall" && item.length !== undefined) throw new Error("Only walls have a length");
    ids.add(item.id);
    counts.set(item.type, (counts.get(item.type) ?? 0) + 1);
    const object: LevelObject = { id: item.id, type: item.type as LevelObjectType, x: item.x, z: item.z, rotation: item.rotation };
    if (typeof item.length === "number") object.length = item.length;
    return object;
  });
  for (const type of REQUIRED_OBJECT_TYPES) {
    const count = counts.get(type) ?? 0;
    if (type === "cage" || type === "cat") {
      if (count !== 1) throw new Error(`Level requires exactly one ${type}`);
    } else if (count < 1) throw new Error(`Level requires at least one ${type}`);
  }
  return { version: 1, objects };
}

/** Initial layout used to seed a new slot. */
export function defaultLevelDesign(): LevelDesign {
  return {
    version: 1,
    objects: [
      { id: "cage", type: "cage", ...CAGE, rotation: 0 },
      { id: "cat", type: "cat", x: 6, z: 4, rotation: 0 },
      ...CAT_ITEMS.map((item): LevelObject => ({ id: item.type, type: item.type, x: item.x, z: item.z, rotation: 0 })),
      ...INTERIOR_WALLS.map((wall, i): LevelObject => ({ id: `wall-${i}`, type: "wall", x: wall.x, z: wall.z, rotation: wall.depth > wall.width ? 90 : 0, length: Number((Math.round(Math.max(wall.width, wall.depth) / WALL_THICKNESS) * WALL_THICKNESS).toFixed(6)) })),
    ],
  };
}
