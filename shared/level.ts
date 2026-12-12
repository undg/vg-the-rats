export const LEVEL = { width: 48, depth: 38.4, margin: 1 } as const;
export const CAGE = { x: 0, z: 0 } as const;
export const CAT_ITEMS = [
  { type: "milk-bowl", x: -14, z: 8, width: 1.6, depth: 1.6 },
  { type: "cat-bed", x: 13, z: -10, width: 4, depth: 3 },
  { type: "fireplace", x: -8, z: -LEVEL.depth / 2 + .15 + .8, width: 4, depth: 1.6 },
] as const;
export const OBSTACLES = [
  { minX: CAGE.x - 2.2, maxX: CAGE.x + 2.2, minZ: CAGE.z - 2.2, maxZ: CAGE.z + 2.2 },
  ...CAT_ITEMS.map(({ x, z, width, depth }) => ({ minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2 })),
];
export const RAT_RADIUS = .45;
export const CAT_RADIUS = .6;
export const RAT_LIMIT_X = LEVEL.width / 2 - LEVEL.margin;
export const RAT_LIMIT_Z = LEVEL.depth / 2 - LEVEL.margin;
export const CAT_BOUNDS = { minX: -RAT_LIMIT_X, maxX: RAT_LIMIT_X, minZ: -RAT_LIMIT_Z, maxZ: RAT_LIMIT_Z } as const;
