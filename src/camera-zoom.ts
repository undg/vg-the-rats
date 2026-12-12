export const zoomLevels = [.2, .3, .4, .5, .6, .7, .85, 1, 1.2, 1.4] as const;

export function clampZoomLevel(level: number): number {
  return Math.max(1, Math.min(zoomLevels.length, level));
}

export function pinchZoomLevel(startLevel: number, startDistance: number, distance: number): number {
  if (startDistance <= 0 || distance <= 0) return startLevel;
  return clampZoomLevel(startLevel - Math.round(Math.log(distance / startDistance) / Math.log(1.2)));
}

export function savedZoomLevel(value: string | null): number {
  if (value === "close") return 6;
  if (value === "normal") return 8;
  if (value === "far") return 10;
  return value && /^(10|[1-9])$/.test(value) ? Number(value) : 8;
}
