/** Camera and effects only. These never change the simulation or a run save. */
export interface MotionPreferences {
  readonly follow: number;
  readonly shake: number;
  readonly reduced: boolean;
}

export const DEFAULT_MOTION: MotionPreferences = { follow: 1, shake: 1, reduced: false };
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function readMotionPreferences(value: unknown): MotionPreferences {
  if (!value || typeof value !== 'object') return DEFAULT_MOTION;
  const { follow, shake, reduced } = value as Partial<MotionPreferences>;
  const strength = (n: unknown) => typeof n === 'number' && Number.isFinite(n)
    ? Math.max(0, Math.min(1, n)) : 1;
  return { follow: strength(follow), shake: strength(shake), reduced: reduced === true };
}
