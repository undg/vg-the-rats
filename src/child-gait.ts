const THIGH = .42;
const SHIN = .43;
export const CHILD_STRIDE_LENGTH = 1.68;

export function childBodyPose(phase: number, weight: number, carrying: boolean) {
  const shift = Math.sin(phase) * weight;
  const twist = Math.cos(phase) * weight;
  return {
    sway: -.085 * shift,
    rise: .065 * shift * shift,
    shoulders: -.19 * twist * (carrying ? .35 : 1),
    lean: -.065 * shift,
    pitch: .105 * weight + (carrying ? .06 : 0),
  };
}

export function childLegPose(phase: number, weight: number) {
  const cycle = ((phase / (2 * Math.PI)) % 1 + 1) % 1;
  const stance = cycle < .5;
  const progress = stance ? cycle / .5 : (cycle - .5) / .5;
  // Match the planted foot's velocity at toe-off and landing.
  const travel = stance ? 1 - 2 * progress : -1 - 2 * progress + 40 * progress ** 3 - 60 * progress ** 4 + 24 * progress ** 5;
  const forward = travel * .42 * weight;
  const lift = stance ? 0 : Math.sin(progress * Math.PI) ** 2 * .09 * weight;
  const down = THIGH + SHIN - .15 * weight - lift;
  const reachSquared = down * down + forward * forward;
  const knee = Math.acos(Math.max(-1, Math.min(1, (reachSquared - THIGH * THIGH - SHIN * SHIN) / (2 * THIGH * SHIN))));
  const hip = Math.atan2(-forward, down) - Math.atan2(SHIN * Math.sin(knee), THIGH + SHIN * Math.cos(knee));
  return { hip, knee, ankle: -hip - knee };
}
