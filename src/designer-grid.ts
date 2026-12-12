import { WALL_THICKNESS } from "../shared/level";

export const DESIGN_GRID_SIZE = WALL_THICKNESS;

/** Snap an object center to the nearest grid point inside the level. */
export function snapToGrid(value: number, limit: number) {
  const maxIndex = Math.floor(limit / DESIGN_GRID_SIZE + 1e-9);
  const index = Math.max(-maxIndex, Math.min(maxIndex, Math.round(value / DESIGN_GRID_SIZE)));
  return Number((index * DESIGN_GRID_SIZE).toFixed(6));
}
