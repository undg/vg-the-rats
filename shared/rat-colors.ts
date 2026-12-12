export const RAT_COLORS = [
  { name: "Orange", value: "#eaa36c" },
  { name: "Grey", value: "#aaa6b7" },
  { name: "Brown", value: "#9b6b49" },
  { name: "Cream", value: "#f2d6a4" },
  { name: "Pink", value: "#e987ad" },
  { name: "Red", value: "#df5959" },
  { name: "Yellow", value: "#efd05b" },
  { name: "Green", value: "#79be78" },
  { name: "Blue", value: "#6a9fdf" },
  { name: "Purple", value: "#ad7fd4" },
  { name: "Black", value: "#000000" },
  { name: "White", value: "#ffffff" },
] as const;

export type RatCoatColors = [string, string, string];

export function isRatCoatColors(value: unknown): value is RatCoatColors {
  return Array.isArray(value) && value.length === 3 && value.every(isRatColor);
}

export function ratCoatColors(value: unknown, color: unknown): RatCoatColors {
  if (isRatCoatColors(value)) return [...value];
  const base = isRatColor(color) ? color : RAT_COLORS[0].value;
  return [base, base, base];
}

export function isRatColor(value: unknown): value is string {
  return typeof value === "string" && RAT_COLORS.some((color) => color.value === value);
}
