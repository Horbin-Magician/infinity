/** Cycles per second. The traveller's run covers 2.12 m per full pair
 * of steps, and the shorter, crouched gait covers 1.21 m. */
export function strideFrequency(speed: number, sneak: boolean): number {
  if (sneak) return Math.min(2.55, Math.max(.55, speed / 1.08)) / 1.12;
  const normal = Math.min(1.86, Math.max(.55, speed / 2.79)) / .76;
  // When haste stacks with a fast bloodline, take another step instead
  // of reaching beyond the leg chain. A dash has a separate clock.
  return Math.max(normal, Math.min(2.95, speed / 2.62));
}

export const MIN_STRIDE_SPEED = .2;
// About a tenth of a second between pushing off from rest and the first plant.
export const FIRST_STRIDE = .27;
export const FIRST_HEARING_PULSE = .1;
export const DASH_FREQUENCY = 1.8 / .76;

/** Ease toward the nearest support foot over the remainder of a dash.
 * Finishing exactly on a contact keeps the landing from sounding twice. */
export function dashStride(phase: number, remaining: number, dt: number): number {
  const contact = Math.round((phase + remaining * DASH_FREQUENCY) * 2) / 2;
  if (dt >= remaining) return contact % 1;
  return (phase + (contact - phase) * dt / remaining) % 1;
}
