import { Color3, Scene, Vector3 } from '@babylonjs/core';
import { CameraManager } from './CameraManager';
import { DamageSystem } from './DamageSystem';
import { EffectsManager } from './EffectsManager';
import { Enemy } from './Enemy';
import { EnvironmentManager } from './EnvironmentManager';
import { InputManager } from './InputManager';
import { PlayerController } from './PlayerController';
import { ProjectileManager } from './ProjectileManager';
import { WeaponDef, WeaponManager } from './WeaponManager';

/**
 * CombatSystem — ties weapons, projectiles, enemy, effects and damage together
 * into real-time interactive combat. Uses projectile-based hit detection
 * against enemy hitboxes and reports results to the effects/damage systems.
 */
export class CombatSystem {
  readonly weapons = new WeaponManager();
  readonly projectiles: ProjectileManager;
  readonly effects: EffectsManager;
  readonly damage = new DamageSystem();

  private readonly enemies: Enemy[] = [];
  private readonly spawnPoints: Vector3[] = [];
  private readonly respawnT: number[] = [];
  private readonly scene: Scene;
  private readonly input: InputManager;
  private readonly player: PlayerController;
  private readonly cameraMgr: CameraManager;
  private readonly environment: EnvironmentManager;
  private contactT: number[] = [];

  constructor(scene: Scene, input: InputManager, player: PlayerController, cameraMgr: CameraManager, environment: EnvironmentManager) {
    this.scene = scene;
    this.input = input;
    this.player = player;
    this.cameraMgr = cameraMgr;
    this.environment = environment;

    this.effects = new EffectsManager(scene);
    this.projectiles = new ProjectileManager(scene, this.effects);
    this.damage.onKill = () => this.pushMsg(`ROBOT DESTROYED +100`);

    this.seedArena();
  }

  getWeaponInfo(): { name: string; label: string; reloading: boolean } {
    return {
      name: this.weapons.current.name,
      label: this.weapons.ammoLabel,
      reloading: this.weapons.isReloading,
    };
  }

  getScore(): { score: number; kills: number } {
    return { score: this.damage.score, kills: this.damage.kills };
  }

  update(dt: number): void {
    this.weapons.update(dt);
    this.effects.update(dt);
    this.projectiles.update(dt, (prev, cur, p) => this.hitTest(prev, cur, p));

    this.handleFireInput();
    this.handleWeaponSwitching();
    this.handleReload();

    const active = this.environment.getZoneName() === 'arena';
    this.updateEnemies(dt, active);

    this.effects.showDefeat(this.player.stats.health <= 0);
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
    this.effects.muzzleFlash(origin, dir, def.color);
    this.effects.shootSound();
    this.cameraMgr.applyRecoil(0.0025, 0.004);
  }

  private doMelee(def: WeaponDef): void {
    const forward = this.cameraMgr.camera.getForwardRay().direction;
    const origin = this.player.root.position;
    this.effects.muzzleFlash(origin.add(new Vector3(0, 1.2, 0)), forward, def.color);
    this.effects.shootSound();

    for (const e of this.enemies) {
      if (!e.alive) continue;
      const to = e.root.position.subtract(origin);
      const dist = new Vector3(to.x, 0, to.z).length();
      if (dist > 2.8) continue;
      const dot = Vector3.Dot(to.normalize(), forward);
      if (dot > 0.45) {
        const killed = this.damage.applyDamage(e, def.damage);
        this.effects.impact(e.root.position, def.color, 8);
        this.effects.hitMarker();
        if (killed) this.effects.explosion(e.root.position);
      }
    }
  }

  // ------------------------------------------------------------ hit test

  private hitTest(prev: Vector3, cur: Vector3, p: { kind: 'player' | 'enemy'; emp: boolean; damage: number }): boolean {
    if (p.kind === 'player') {
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (segmentDistance(prev, cur, e.root.position) < e.radius + 0.15) {
          if (p.emp) {
            e.setStunned(4);
            this.effects.impact(cur, new Color3(0.6, 0.4, 1), 8);
            this.effects.hitMarker();
            this.pushMsg('ROBOT DISABLED (EMP)');
            return true;
          }
          const killed = this.damage.applyDamage(e, p.damage);
          this.effects.impact(cur, new Color3(1, 0.3, 0.3));
          this.effects.hitMarker();
          this.effects.impactSound();
          if (killed) this.effects.explosion(e.root.position);
          return true;
        }
      }
      return false;
    }

    // enemy bolt vs player
    if (segmentDistance(prev, cur, this.player.root.position) < 1.2) {
      this.player.takeDamage(p.damage);
      this.effects.impact(cur, new Color3(1, 0.1, 0.1));
      this.effects.impactSound();
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------ enemies

  private seedArena(): void {
    const tint = new Color3(1, 0.1, 0.1);
    const spots = [
      new Vector3(8, 1.5, 6),
      new Vector3(-8, 1.5, 6),
      new Vector3(0, 1.5, 10),
      new Vector3(9, 1.5, -7),
      new Vector3(-9, 1.5, -7),
      new Vector3(4, 1.5, -11),
    ];
    for (const pos of spots) {
      const e = new Enemy(this.scene, pos.clone(), tint);
      e.onDie = () => {
        this.respawnT[this.enemies.indexOf(e)] = 4;
      };
      e.onShoot = (from, dir) => {
        this.projectiles.spawn(from, dir, 20, 12, new Color3(1, 0.1, 0.1), 'enemy');
      };
      this.enemies.push(e);
      this.spawnPoints.push(pos);
      this.respawnT.push(0);
      this.contactT.push(0);
    }
  }

  private updateEnemies(dt: number, active: boolean): void {
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];

      if (!active) {
        e.root.setEnabled(e.alive);
        continue;
      }

      if (!e.alive) {
        this.respawnT[i] -= dt;
        if (this.respawnT[i] <= 0) {
          e.revive(this.spawnPoints[i].clone());
        }
        continue;
      }

      e.update(dt, this.player.root.position);

      // contact damage
      const d = e.root.position.subtract(this.player.root.position);
      const h = new Vector3(d.x, 0, d.z).length();
      if (h < 1.7) {
        this.contactT[i] += dt;
        if (this.contactT[i] >= 0.7) {
          this.contactT[i] = 0;
          this.player.takeDamage(6);
        }
      } else {
        this.contactT[i] = 0;
      }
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
