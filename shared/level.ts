import { validatePlacements, type Placement } from "./placement";

export const LEVEL = { width: 48, depth: 38.4, margin: 1 } as const;
export const WALL_THICKNESS = .3;
export const DEFAULT_WALL_LENGTH = 4.2;
export const CAGE = { x: 0, z: 0 } as const;
export const CAT_ITEMS = [
  { type: "milk-bowl", x: -14, z: 8, width: 1.6, depth: 1.6 },
  { type: "cat-bed", x: 13, z: -10, width: 4, depth: 3 },
  { type: "fireplace", x: -8, z: -LEVEL.depth / 2 + .15 + .8, width: 4, depth: 1.6 },
  { type: "sofa", x: 10, z: 5, width: 4, depth: 2.4 },
] as const;
export const INTERIOR_WALLS = [
  // Two sheltered corners and a separate eastern divider leave wide paths around them.
  { x: -7, z: -5, width: .3, depth: 8 },
  { x: -11.1, z: -9, width: 7.8, depth: .3 },
  { x: -15.15, z: -6, width: .3, depth: 6 },
  { x: 4, z: 13, width: 10, depth: .3 },
  { x: 9, z: 15.6, width: .3, depth: 4.8 },
  { x: 15, z: -3, width: 8, depth: .3 },
] as const;
const noClearance = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
const frontAndSides = { minX: 2, maxX: 2, minZ: 0, maxZ: 2 };
export const LAYOUT_PLACEMENTS: Placement[] = [
  { id: "cage", footprint: { minX: CAGE.x - 2.2, maxX: CAGE.x + 2.2, minZ: CAGE.z - 2.2, maxZ: CAGE.z + 2.2 }, clearance: noClearance },
  ...CAT_ITEMS.map(({ type, x, z, width, depth }) => ({
    id: type,
    footprint: { minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2 },
    clearance: type === "cat-bed" ? noClearance : frontAndSides,
  })),
  ...INTERIOR_WALLS.map(({ x, z, width, depth }, i) => ({
    id: `interior-wall-${i}`,
    footprint: { minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2 },
    clearance: noClearance,
  })),
];
export const LAYOUT_BOUNDS = { minX: -LEVEL.width / 2 + .15, maxX: LEVEL.width / 2 - .15, minZ: -LEVEL.depth / 2 + .15, maxZ: LEVEL.depth / 2 - .15 };
const conflicts = validatePlacements(LAYOUT_BOUNDS, LAYOUT_PLACEMENTS);
if (conflicts.length) throw new Error(`Invalid level placement: ${JSON.stringify(conflicts)}`);

export const OBSTACLES = [
  { minX: CAGE.x - 2.2, maxX: CAGE.x + 2.2, minZ: CAGE.z - 2.2, maxZ: CAGE.z + 2.2 },
  ...[...CAT_ITEMS, ...INTERIOR_WALLS].map(({ x, z, width, depth }) => ({ minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2 })),
];
export const RAT_RADIUS = .45;
export const CAT_RADIUS = .6;
export const RAT_LIMIT_X = LEVEL.width / 2 - LEVEL.margin;
export const RAT_LIMIT_Z = LEVEL.depth / 2 - LEVEL.margin;
export const CAT_BOUNDS = { minX: -RAT_LIMIT_X, maxX: RAT_LIMIT_X, minZ: -RAT_LIMIT_Z, maxZ: RAT_LIMIT_Z } as const;
