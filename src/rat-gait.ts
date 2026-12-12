export const RAT_STRIDE_LENGTH = .75;
export const RAT_UPPER_LEG = .18;
export const RAT_LOWER_LEG = .2;

export function ratLegPose(phase: number, index: number, weight: number) {
  const offset = index === 0 || index === 3 ? 0 : Math.PI;
  const cycle = (((phase + offset) / (2 * Math.PI)) % 1 + 1) % 1;
  const planted = cycle < .5;
  const progress = planted ? cycle * 2 : (cycle - .5) * 2;
  const travel = planted ? 1 - 2 * progress : -1 - 2 * progress + 40 * progress ** 3 - 60 * progress ** 4 + 24 * progress ** 5;
  const forward = travel * RAT_STRIDE_LENGTH / 4 * weight;
  const lift = planted ? 0 : Math.sin(progress * Math.PI) ** 2 * .055 * weight;
  const down = .18 - lift;
  const bend = index % 2 === 0 ? 1 : -1;
  const knee = bend * Math.acos(Math.max(-1, Math.min(1,
    (down * down + forward * forward - RAT_UPPER_LEG ** 2 - RAT_LOWER_LEG ** 2) / (2 * RAT_UPPER_LEG * RAT_LOWER_LEG))));
  const hip = Math.atan2(-forward, down) - Math.atan2(RAT_LOWER_LEG * Math.sin(knee), RAT_UPPER_LEG + RAT_LOWER_LEG * Math.cos(knee));
  return { hip, knee, ankle: -hip - knee };
}
