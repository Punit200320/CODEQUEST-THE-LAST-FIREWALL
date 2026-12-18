import { AbstractMesh, Scene, Vector3 } from '@babylonjs/core';
import { DifficultyManager } from './DifficultyManager';
import { DifficultyMods, EnemyBase, EnemyCallbacks } from './EnemyBase';
import { EffectsManager } from './EffectsManager';
import { NavigationSystem } from './NavigationSystem';

interface EnemySpawn {
  kind: EnemyBase['profile']['kind'];
  pos: Vector3;
}

/**
 * EnemyManager — owns all AI enemies: spawns the arena roster, updates them
 * (only in the combat arena), handles respawns, and applies the current
 * DifficultyManager scaling to each revive.
 */
export class EnemyManager {
  readonly enemies: EnemyBase[] = [];

  private readonly respawnT: number[] = [];
  private readonly spawns: EnemySpawn[] = [];
  private readonly scene: Scene;
  private readonly nav: NavigationSystem;
  private readonly effects: EffectsManager;
  private readonly playerRoot: AbstractMesh;
  private readonly difficulty: DifficultyManager;
  private readonly cb: EnemyCallbacks;

  constructor(
    scene: Scene,
    nav: NavigationSystem,
    effects: EffectsManager,
    playerRoot: AbstractMesh,
    difficulty: DifficultyManager,
    cb: EnemyCallbacks,
  ) {
    this.scene = scene;
    this.nav = nav;
    this.effects = effects;
    this.playerRoot = playerRoot;
    this.difficulty = difficulty;
    this.cb = cb;
    this.seed();
  }

  get alive(): EnemyBase[] {
    return this.enemies.filter((e) => e.alive);
  }

  /** Spawn an extra drone (NEXUS boss). Respawns after a delay like other units. */
  spawnDrone(pos: Vector3): void {
    this.spawns.push({ kind: 'drone', pos });
    const e = new EnemyBase(this.scene, pos, 'drone', this.mods(), this.nav, this.effects, this.playerRoot, this.cb);
    this.enemies.push(e);
    this.respawnT.push(8);
  }

  private seed(): void {
    const defs: EnemySpawn[] = [
      { kind: 'security', pos: new Vector3(8, 1.5, 6) },
      { kind: 'drone', pos: new Vector3(-8, 2.5, 6) },
      { kind: 'heavy', pos: new Vector3(0, 1.5, 12) },
      { kind: 'turret', pos: new Vector3(11, 1.4, -6) },
      { kind: 'virus', pos: new Vector3(-11, 2.5, -8) },
      { kind: 'elite', pos: new Vector3(0, 1.5, -12) },
    ];
    for (const def of defs) {
      const e = new EnemyBase(this.scene, def.pos, def.kind, this.mods(), this.nav, this.effects, this.playerRoot, this.cb);
      this.enemies.push(e);
      this.spawns.push(def);
      this.respawnT.push(0);
    }
  }

  private mods(): DifficultyMods {
    const d = this.difficulty;
    return {
      hp: d.hpMult,
      dmg: d.dmgMult,
      speed: d.speedMult,
      vision: d.visionMult,
      rate: d.rateMult,
    };
  }

  update(dt: number, playerPos: Vector3, active: boolean): void {
    this.difficulty.update(dt);

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      const spawn = this.spawns[i];

      if (!active) {
        e.root.setEnabled(e.alive);
        continue;
      }

      if (!e.alive) {
        this.respawnT[i] -= dt;
        if (this.respawnT[i] <= 0) {
          e.revive(spawn.pos.clone());
          this.respawnT[i] = 0;
        }
        continue;
      }

      e.root.setEnabled(true);
      e.update(dt, playerPos);
    }
  }
}
