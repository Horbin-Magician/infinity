import { useSyncExternalStore } from 'react';
import { REDUCED_MOTION_QUERY } from '@/render/motionPreferences';
import { useGameStore } from './store';

let query: MediaQueryList | undefined;
function systemMotion() {
  return query ??= window.matchMedia(REDUCED_MOTION_QUERY);
}

function subscribe(notify: () => void) {
  const system = systemMotion();
  system.addEventListener('change', notify);
  return () => system.removeEventListener('change', notify);
}

export function useReducedMotion() {
  const system = useSyncExternalStore(subscribe, () => systemMotion().matches, () => false);
  const local = useGameStore(s => s.motion.reduced);
  return { system, reduced: system || local };
}
