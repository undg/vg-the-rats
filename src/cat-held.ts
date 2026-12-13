export function heldCatPose(seconds: number, leg: number) {
  return {
    leg: Math.sin(seconds * 32 + leg * 2.2) * .8,
    meowScale: 1 + .18 * Math.sin(seconds * 9),
    meowTilt: .13 * Math.sin(seconds * 7),
    meowHeight: 3 + .18 * Math.sin(seconds * 6),
  };
}
