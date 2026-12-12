export type CatActivity = "drink" | "sleep" | "warm" | "walk";
export type CatRelaxation = {
  activity: CatActivity;
  phase: "travel" | "rest";
  destination: { x: number; z: number };
  remaining: number;
};
