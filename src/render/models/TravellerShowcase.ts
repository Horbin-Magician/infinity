import type { PlayerState } from '@/core/types';
import { getWeapon } from '@/data';
import type { InkTraveller } from './InkTraveller';

export type TravellerMotion = Pick<PlayerState,
  'hp' | 'vx' | 'vz' | 'stridePhase' | 'facingAngle' | 'dashKind' | 'dashTimer' | 'dashDirX' | 'dashDirZ' |
  'fireCooldown' | 'reloadTimer' | 'reloadDuration' | 'useItemTimer' | 'isSneaking' | 'isAiming' |
  'isBlocking' | 'geneActiveTimer' | 'shield' | 'eyeOfHeavenTimer' | 'sonarActiveTimer'
> & { passiveItemIds: readonly (string | null)[] };

export interface TravellerView {
  angle: number;
  close: boolean;
  slot: 0 | 1;
  pose: 'idle' | 'run' | 'ready' | 'strike';
  paused: boolean;
  previewId?: string;
}

/** A pose-only input for the hub's own rig. It never starts a run, equips
 * an item, consumes a resource or emits actions on the field event bus. */
export class TravellerShowcase {
  private readonly motion: TravellerMotion = {
    hp: 1, vx: 0, vz: 0, facingAngle: 0, dashKind: 'roll', dashTimer: 0,
    dashDirX: 1, dashDirZ: 0, fireCooldown: 0, reloadTimer: 0, reloadDuration: 1,
    useItemTimer: 0, isSneaking: false, isAiming: false, isBlocking: false,
    geneActiveTimer: 0, shield: 0, eyeOfHeavenTimer: 0, sonarActiveTimer: 0, passiveItemIds: [],
  };
  private pose: TravellerView['pose'] = 'idle';
  private item = '';
  private beat = 0;

  update(actor: InkTraveller, view: TravellerView | null | undefined,
         passives: readonly (string | null)[], dt: number) {
    const pose = view?.pose ?? 'idle';
    const changed = pose !== this.pose || this.item !== actor.gear.id;
    if (changed) {
      this.item = actor.gear.id;
      this.pose = pose;
      this.beat = 0;
      actor.endGesture();
    }
    actor.gear.passives(passives);
    if (pose === 'idle') {
      actor.update(null, view?.paused ? 0 : dt);
      if (changed && view?.paused) actor.gear.settlePendant();
      return;
    }
    if (view?.paused && !changed) return;
    const input = this.motion;
    input.vx = pose === 'run' ? 4.6 : 0;
    input.isBlocking = pose === 'ready' && actor.gear.melee;
    input.isAiming = pose === 'ready' && !actor.gear.melee;
    input.passiveItemIds = passives;
    // Give the hands time to settle before repeating a demonstration.
    // With reduced motion, sample a representative frame, then hold it.
    const steps = view?.paused ? (pose === 'strike' ? 7 : 15) : 1;
    const delta = view?.paused ? 1 / 60 : dt;
    for (let i = 0; i < steps; i++) {
      if (pose === 'strike' && this.beat <= 0) {
        actor.attack();
        this.beat += Math.max(.86, 1 / getWeapon(this.item).fireRate + .23);
      }
      actor.update(input, delta);
      this.beat -= delta;
    }
    if (view?.paused) actor.gear.settlePendant();
  }
}
