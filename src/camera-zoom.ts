export const zoomLevels = [.2, .3, .4, .5, .6, .7, .85, 1, 1.2, 1.4] as const;

export function savedZoomLevel(value: string | null): number {
  if (value === "close") return 6;
  if (value === "normal") return 8;
  if (value === "far") return 10;
  return value && /^(10|[1-9])$/.test(value) ? Number(value) : 8;
}
