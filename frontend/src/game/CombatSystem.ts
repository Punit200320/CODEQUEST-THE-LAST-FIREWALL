import { Color3, Scene, Vector3 } from '@babylonjs/core';
import { CameraManager } from './CameraManager';
import { DamageSystem } from './DamageSystem';
import { DifficultyManager } from './DifficultyManager';
import { EffectsManager } from './EffectsManager';
import { EnemyManager } from './EnemyManager';
import { EnvironmentManager } from './EnvironmentManager';
import { InputManager } from './InputManager';
import { NavigationSystem } from './NavigationSystem';
import { PlayerController } from './PlayerController';
import { ProjectileManager } from './ProjectileManager';
import { WeaponDef, WeaponManager } from './WeaponManager';
import { BossArena } from './boss/BossArena';
import { BossHealthUI } from './boss/BossHealthUI';
import { NexusBoss } from './boss/NexusBoss';

/**
 * CombatSystem — ties weapons, projectiles, enemy AI, effects, navigation and
 * adaptive difficulty into real-time combat. Enemy AI is fully offline.
 */
export class CombatSystem {
  readonly weapons = new WeaponManager();
  readonly projectiles: ProjectileManager;
  readonly effects: EffectsManager;
  readonly damage = new DamageSystem();
  readonly difficulty = new DifficultyManager();
  readonly enemies: EnemyManager;

  /** Enable the NEXUS boss encounter (Chapter 5). */
  bossEnabled = false;
  onBossDefeated: (() => void) | null = null;

  private boss: NexusBoss | null = null;
  private arena: BossArena | null = null;
  private pendingCoreColor: Color3 | null = null;
  private readonly healthUI: BossHealthUI;

  private readonly input: InputManager;
  private readonly player: PlayerController;
  private readonly cameraMgr: CameraManager;
  private readonly environment: EnvironmentManager;
  private readonly scene: Scene;

  constructor(scene: Scene, input: InputManager, player: PlayerController, cameraMgr: CameraManager, environment: EnvironmentManager) {
    this.scene = scene;
    this.input = input;
    this.player = player;
    this.cameraMgr = cameraMgr;
    this.environment = environment;

    this.effects = new EffectsManager(scene);
    this.projectiles = new ProjectileManager(scene, this.effects);
    this.healthUI = new BossHealthUI();
    this.damage.onKill = () => this.pushMsg('ROBOT DESTROYED +100');

    const nav = new NavigationSystem(environment);
    this.enemies = new EnemyManager(scene, nav, this.effects, player.root, this.difficulty, {
      onShoot: (from, dir, speed, damage, color) => {
        this.projectiles.spawn(from, dir, speed, damage, color, 'enemy');
      },
      onStrike: (center, radius, damage) => this.meleeHit(center, radius, damage),
    });
  }

  getWeaponInfo(): { name: string; label: string; reloading: boolean } {
    return {
      name: this.weapons.current.name,
      label: this.weapons.ammoLabel,
      reloading: this.weapons.isReloading,
    };
  }

  getScore(): { score: number; kills: number; level: number } {
    return { score: this.damage.score, kills: this.damage.kills, level: this.difficulty.level };
  }

  /** Strip player weapons (capture) — leaves only melee. */
  stripWeapons(): void {
    this.weapons.strip();
    this.pushMsg('EQUIPMENT STRIPPED — MELEE ONLY');
  }

  /** Recolor the NEXUS central core (green on Restore, purple on Control). */
  setArenaCoreColor(color: Color3): void {
    this.pendingCoreColor = color;
    this.arena?.setCoreColor(color);
  }

  update(dt: number): void {
    this.weapons.update(dt);
    this.effects.update(dt);
    this.projectiles.update(dt, (prev, cur, p) => this.hitTest(prev, cur, p));

    this.handleFireInput();
    this.handleWeaponSwitching();
    this.handleReload();

    const zoneActive = this.environment.getZoneName() === 'arena';

    if (this.bossEnabled) {
      if (!this.boss) {
        this.boss = new NexusBoss(this.scene, Vector3.Zero(), this.effects, {
          onShootProjectile: (from, dir, speed, damage, color) => {
            this.projectiles.spawn(from, dir, speed, damage, color ?? new Color3(1, 0.3, 0.3), 'enemy');
          },
          spawnDrone: (pos) => this.enemies.spawnDrone(pos),
          damagePlayer: (amount) => this.player.takeDamage(amount),
          onDefeated: () => {
            this.onBossDefeated?.();
            this.healthUI.hide();
            this.pushMsg('NEXUS CORE COLLAPSED');
          },
        });
      }
      if (!this.arena) {
        this.arena = new BossArena(this.scene);
        if (this.pendingCoreColor) this.arena.setCoreColor(this.pendingCoreColor);
      }
      this.arena.update(dt, this.player.root.position, (kind) => this.pickup(kind));
      this.boss.update(dt, this.player.root.position);
      this.healthUI.update(this.boss.hp, this.boss.maxHp, this.boss.phaseManager.compute(this.boss.hp / this.boss.maxHp).index);
      this.healthUI.show();
    } else {
      this.healthUI.hide();
    }

    this.enemies.update(dt, this.player.root.position, zoneActive);

    this.effects.showDefeat(this.player.stats.health <= 0);
  }

  /** Arena pickup handling: ammo refill or health restore. */
  private pickup(kind: 'ammo' | 'health'): void {
    if (kind === 'health') {
      this.player.heal(40);
      this.pushMsg('+40 HEALTH');
    } else {
      this.weapons.refillCurrent();
      this.pushMsg('AMMO REFILLED');
    }
  }

  // ------------------------------------------------------------ input

  private handleFireInput(): void {
    if (this.input.paused) return;
    const wantFire = this.input.isDown(0) || this.input.clickedButton(0);
    if (!wantFire) return;
    const def = this.weapons.fire();
    if (!def) return;
    if (def.kind === 'melee') {
      this.doMelee(def);
    } else {
      this.shootProjectile(def);
    }
  }

  private handleWeaponSwitching(): void {
    const map: Record<string, number> = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 };
    for (const [code, idx] of Object.entries(map)) {
      if (this.input.pressedKey(code) && idx !== this.weapons.index) {
        this.weapons.switch(idx);
        this.pushMsg(`${this.weapons.current.name} equipped`);
      }
    }
  }

  private handleReload(): void {
    if (this.input.pressedKey('KeyR') && !this.weapons.isReloading) {
      this.weapons.reload();
      if (this.weapons.isReloading) this.pushMsg('reloading…');
    }
  }

  // ------------------------------------------------------------ firing

  private shootProjectile(def: WeaponDef): void {
    const forward = this.cameraMgr.camera.getForwardRay().direction;
    const origin = this.player.root.position.add(new Vector3(0, 1.35, 0)).add(forward.scale(0.7));

    const sx = (Math.random() - 0.5) * def.spread;
    const sy = (Math.random() - 0.5) * def.spread;
    const sz = (Math.random() - 0.5) * def.spread;
    const dir = forward.add(new Vector3(sx, sy, sz)).normalize();

    this.projectiles.spawn(origin, dir, def.speed, def.damage, def.color, 'player', def.kind === 'emp');
    this.difficulty.recordShot();
    this.effects.muzzleFlash(origin, dir, def.color);
    this.effects.shootSound();
    this.cameraMgr.applyRecoil(0.0025, 0.004);
  }

  private doMelee(def: WeaponDef): void {
    const forward = this.cameraMgr.camera.getForwardRay().direction;
    const origin = this.player.root.position;
    this.effects.muzzleFlash(origin.add(new Vector3(0, 1.2, 0)), forward, def.color);
    this.effects.shootSound();
    this.difficulty.recordShot();

    for (const e of this.enemies.alive) {
      const to = e.root.position.subtract(origin);
      const dist = new Vector3(to.x, 0, to.z).length();
      if (dist > 2.8) continue;
      const dot = Vector3.Dot(to.normalize(), forward);
      if (dot > 0.45) {
        const killed = this.damage.applyDamage(e, def.damage);
        this.difficulty.recordHitOnEnemy();
        this.effects.impact(e.root.position, def.color, 8);
        this.effects.hitMarker();
        if (killed) {
          this.difficulty.recordKill();
          this.effects.explosion(e.root.position);
        }
      }
    }
  }

  // ------------------------------------------------------------ hit test

  private hitTest(prev: Vector3, cur: Vector3, p: { kind: 'player' | 'enemy'; emp: boolean; damage: number }): boolean {
    if (p.kind === 'player') {
      // NEXUS boss encounter: target external nodes or the core.
      if (this.boss && this.bossEnabled) {
        const nodes = this.boss.nodePositions();
        for (let i = 0; i < nodes.length; i++) {
          if (nodes[i] && segmentDistance(prev, cur, nodes[i]) < 2.2) {
            this.boss.disableNode(i);
            this.effects.hitMarker();
            return true;
          }
        }
        if (segmentDistance(prev, cur, this.boss.root.position) < 3.6) {
          this.boss.takeDamage(p.damage);
          this.effects.hitMarker();
          return true;
        }
      }

      for (const e of this.enemies.alive) {
        if (segmentDistance(prev, cur, e.root.position) < 1.35) {
          if (p.emp) {
            e.stun(4);
            this.effects.impact(cur, new Color3(0.6, 0.4, 1), 8);
            this.effects.hitMarker();
            this.pushMsg('ROBOT DISABLED (EMP)');
            return true;
          }
          const killed = this.damage.applyDamage(e, p.damage);
          this.difficulty.recordHitOnEnemy();
          this.effects.impact(cur, new Color3(1, 0.3, 0.3));
          this.effects.hitMarker();
          this.effects.impactSound();
          if (killed) {
            this.difficulty.recordKill();
            this.effects.explosion(e.root.position);
          }
          return true;
        }
      }
      return false;
    }

    // Enemy bolt vs player
    if (segmentDistance(prev, cur, this.player.root.position) < 1.2) {
      this.player.takeDamage(p.damage);
      this.difficulty.recordPlayerHit();
      this.effects.impact(cur, new Color3(1, 0.1, 0.1));
      this.effects.impactSound();
      return true;
    }
    return false;
  }

  private meleeHit(center: Vector3, radius: number, damage: number): void {
    const d = center.subtract(this.player.root.position);
    if (new Vector3(d.x, 0, d.z).length() <= radius + 0.5) {
      this.player.takeDamage(damage);
      this.difficulty.recordPlayerHit();
      this.effects.impact(this.player.root.position, new Color3(1, 0.2, 0.1), 6);
    }
  }

  private pushMsg(text: string): void {
    this.player.messages.push(text);
    if (this.player.messages.length > 6) this.player.messages.shift();
  }
}

function segmentDistance(p0: Vector3, p1: Vector3, q: Vector3): number {
  const ab = p1.subtract(p0);
  const len2 = ab.lengthSquared();
  if (len2 < 1e-6) return q.subtract(p0).length();
  const t = Math.max(0, Math.min(1, Vector3.Dot(q.subtract(p0), ab) / len2));
  const proj = p0.add(ab.scale(t));
  return q.subtract(proj).length();
}
