export const joystickRadius = 56;

export function joystickMovement(dx: number, dy: number) {
  const distance = Math.hypot(dx, dy);
  const scale = distance > joystickRadius ? joystickRadius / distance : 1;
  const knobX = dx * scale;
  const knobY = dy * scale;
  const speed = Math.min(1, Math.max(0, (distance - 6) / (joystickRadius - 6)));
  return {
    knobX, knobY,
    x: distance > 0 ? dx / distance * speed : 0,
    z: distance > 0 ? dy / distance * speed : 0,
  };
}
