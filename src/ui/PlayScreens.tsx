import type { RefObject } from 'react';
import type { GamePhase } from '@/core/types';
import type { TravellerView } from '@/render/ThreeViewport';
import { GodSpaceHub } from './hub/GodSpaceHub';
import { DungeonHUD } from './hud/DungeonHUD';
import { TacticalCrosshair } from './hud/TacticalCrosshair';
import { RunResultScreen } from './screens/RunResultScreen';
import './expedition.css';

interface PlayScreensProps {
  phase: Exclude<GamePhase, 'title'>;
  active: boolean;
  travellerView: RefObject<TravellerView | null>;
}

// Load the remaining screens together on first entry so that starting a run
// or reaching settlement never waits on another UI download.
export default function PlayScreens({ phase, active, travellerView }: PlayScreensProps) {
  if (phase === 'hub') return <GodSpaceHub travellerView={travellerView} />;
  if (phase === 'result') return <RunResultScreen />;
  return <><DungeonHUD /><TacticalCrosshair active={active} /></>;
}
