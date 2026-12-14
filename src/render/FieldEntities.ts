import * as THREE from 'three';
import type { GameWorld } from '@/core/GameWorld';
import { getEnemy } from '@/data';
import type { MeshRegistry } from './MeshRegistry';
import { ActorDeath } from './models/ActorDeath';
import type { ImportedActor } from './models/ImportedActor';
import { createEnemyProjectileMesh, createGrenadeMesh, createFlareMesh } from './models/interactables';
import { disposeModel } from './models/materials';
import { makeDial } from './models/sigils';

interface View { mesh: THREE.Group }
interface EnemyView extends View {
  windup?: ReturnType<typeof makeDial>;
  span: number;
}

function release({ mesh }: View) {
  mesh.removeFromParent();
  disposeModel(mesh);
}

// Mark only views touched by the simulation. A scene owns everything still
// attached at teardown, so only entities removed mid-run need individual disposal.
class EntityViews<T extends View> {
  private readonly entries = new Map<string, { view: T; seen: boolean }>();

  constructor(
    private readonly root: THREE.Group,
    private readonly retire: (view: T) => void = release,
  ) {}

  get(id: string) {
    const entry = this.entries.get(id);
    if (entry) entry.seen = true;
    return entry?.view;
  }

  add(id: string, view: T) {
    this.root.add(view.mesh);
    this.entries.set(id, { view, seen: true });
    return view;
  }

  sweep() {
    for (const [id, entry] of this.entries) {
      if (entry.seen) entry.seen = false;
      else {
        this.entries.delete(id);
        this.retire(entry.view);
      }
    }
  }
}

type Field = Pick<GameWorld, 'enemies' | 'enemyProjectiles' | 'grenades' | 'flares'>;

export class FieldEntities {
  private readonly enemies: EntityViews<EnemyView>;
  private readonly shots: EntityViews<ReturnType<typeof createEnemyProjectileMesh>>;
  private readonly grenades: EntityViews<View>;
  private readonly flares: EntityViews<ReturnType<typeof createFlareMesh>>;
  private readonly deaths: ActorDeath[] = [];

  constructor(
    root: THREE.Group,
    private readonly registry: MeshRegistry,
    private readonly player: THREE.Group,
    private readonly focus: THREE.Vector3,
    private readonly multisampled: boolean,
  ) {
    this.enemies = new EntityViews<EnemyView>(root, view => {
      if (!view.mesh.visible) return release(view);
      if (view.windup) view.windup.visible = false;
      this.deaths.push(new ActorDeath(view.mesh));
    });
    this.shots = new EntityViews(root);
    this.grenades = new EntityViews(root);
    this.flares = new EntityViews(root);
  }

  update(world: Field, dt: number, elapsed: number, reduced: boolean) {
    for (const enemy of world.enemies) {
      let view = this.enemies.get(enemy.id);
      if (!enemy.visibleToPlayer) {
        if (view) view.mesh.visible = false;
        continue;
      }
      if (!view) {
        const def = getEnemy(enemy.defId);
        view = this.enemies.add(enemy.id, {
          mesh: this.registry.createEnemyMesh(def.visualKey, 'batched'),
          span: def.tier === 'boss' ? .42 : .28,
        });
      }
      const { mesh } = view;
      mesh.visible = true;
      mesh.position.set(enemy.x, 0, enemy.z);
      mesh.rotation.y = -enemy.facingAngle;
      const actor = mesh.userData.importedActor as ImportedActor | undefined;
      actor?.cast?.followTraveller(this.focus, this.multisampled);
      this.registry.animateEnemy(mesh, enemy, elapsed, dt);

      if (enemy.state === 'windup') {
        if (!view.windup) {
          view.windup = makeDial('WINDUP');
          mesh.add(view.windup);
        }
        const remaining = THREE.MathUtils.clamp(enemy.windupTimer / view.span, 0, 1);
        view.windup.visible = true;
        view.windup.material.uniforms.strength!.value = 1 - remaining;
        view.windup.scale.setScalar(enemy.radius + .33 + (reduced ? .25 : .74 * remaining));
      } else if (view.windup) view.windup.visible = false;
    }
    this.enemies.sweep();

    for (let i = this.deaths.length - 1; i >= 0; i--) {
      const death = this.deaths[i]!;
      if (death.update(dt) || i < this.deaths.length - 12) {
        release(death);
        this.deaths.splice(i, 1);
      }
    }

    for (const shot of world.enemyProjectiles) {
      const { mesh, jacket } = this.shots.get(shot.id) ?? this.shots.add(shot.id, createEnemyProjectileMesh());
      mesh.position.set(shot.x, .95, shot.z);
      mesh.rotation.y = -Math.atan2(shot.vz, shot.vx);
      jacket.material.color.setHex(shot.reflected ? 0x38bdf8 : 0xf43f5e);
    }
    this.shots.sweep();

    for (const g of world.grenades) {
      let view = this.grenades.get(g.id);
      if (!view) {
        view = this.grenades.add(g.id, { mesh: createGrenadeMesh() });
        const actor = this.player.userData.importedActor as ImportedActor | undefined;
        actor?.ink?.gear.cue('cast');
      }
      const arc = Math.sin(Math.min(1, 1 - g.fuseTimer / g.maxFuse) * Math.PI) * 1.4;
      view.mesh.position.set(g.x, .25 + arc, g.z);
      view.mesh.rotation.x = elapsed * 9;
      view.mesh.rotation.z = elapsed * 6;
    }
    this.grenades.sweep();

    for (const f of world.flares) {
      const { mesh, flame } = this.flares.get(f.id) ?? this.flares.add(f.id, createFlareMesh(f.radius));
      mesh.position.set(f.x, 0, f.z);
      flame.scale.setScalar(.85 + Math.sin((reduced ? 0 : elapsed) * 18) * .22);
    }
    this.flares.sweep();
  }
}
