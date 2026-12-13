import { Diamond, Feather, Skull, Check } from 'lucide-react';
import { routeProgress, trackedRoute } from '@/core/systems/RouteSystem';
import type { QuestRuntimeState } from '@/core/types';
import { ROUTES, type DungeonDef } from '@/data';
import { audioManager, gameWorld, useGameStore } from '../store';
import type { Navigation } from './MiniRadar';

const icons = { standard: Diamond, alternate: Feather, hunt: Skull };

export function RoutePicker({ dungeon, quest, navigation }: {
  dungeon: DungeonDef; quest: QuestRuntimeState; navigation: Navigation;
}) {
  const selected = trackedRoute(quest);
  const history = useGameStore(s => s.snapshot.save.dungeonRecords[dungeon.id]?.routes);
  if (quest.committedRoute) {
    return <h3>路线已锁定　{dungeon.routes[selected].name}</h3>;
  }
  return (
    <div className="field-route-picker" role="group" aria-label="切换通关路线">
      {ROUTES.map(id => {
        const Icon = icons[id];
        const route = dungeon.routes[id];
        return (
          <button key={id} data-route={id} aria-pressed={selected === id}
            onClick={() => {
              if (!gameWorld.trackRoute(id)) return;
              navigation.pin(null);
              audioManager.playUiSound('click');
              useGameStore.getState().syncSnapshot();
            }}>
            <span><Icon size={14} />{route.name}</span>
            <small>{history?.includes(id) && <Check size={12} aria-label="已通关" />}{routeProgress(dungeon, quest, id)}</small>
          </button>
        );
      })}
    </div>
  );
}
