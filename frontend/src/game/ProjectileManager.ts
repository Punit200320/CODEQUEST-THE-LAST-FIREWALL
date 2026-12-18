import { Color3, Mesh, MeshBuilder, Scene, StandardMaterial, Vector3 } from '@babylonjs/core';
import { EffectsManager } from './EffectsManager';

type ProjectileKind = 'player' | 'enemy';

interface PooledProjectile {
  mesh: Mesh;
  trail: Mesh;
  active: boolean;
  kind: ProjectileKind;
  emp: boolean;
  vel: Vector3;
  damage: number;
  life: number;
}

/**
 * ProjectileManager — object-pooled projectiles with tracer trails.
 */
export class ProjectileManager {
  private readonly pool: PooledProjectile[] = [];
  private readonly scene: Scene;
  private readonly mat: StandardMaterial;

  constructor(scene: Scene, _effects: EffectsManager) {
    this.scene = scene;
    this.mat = new StandardMaterial('proj-mat', scene);
    this.mat.diffuseColor = new Color3(0.02, 0.02, 0.02);
    this.mat.emissiveColor = new Color3(0, 0.898, 1);
    this.mat.disableLighting = true;

    for (let i = 0; i < 40; i++) {
      this.pool.push(this.create());
    }
  }

  private create(): PooledProjectile {
    const mesh = MeshBuilder.CreateSphere(`proj-${this.pool.length}`, { diameter: 0.18 }, this.scene);
    mesh.material = this.mat;
    mesh.setEnabled(false);

    const trail = MeshBuilder.CreateBox(`trail-${this.pool.length}`, { width: 0.07, height: 0.07, depth: 1.4 }, this.scene);
    trail.material = this.mat;
    trail.position.set(0, 0, 0.4);
    trail.parent = mesh;
    trail.setEnabled(false);

    return { mesh, trail, active: false, kind: 'player', emp: false, vel: Vector3.Zero(), damage: 10, life: 0 };
  }

  spawn(
    from: Vector3,
    dir: Vector3,
    speed: number,
    damage: number,
    color: Color3,
    kind: ProjectileKind = 'player',
    emp = false,
  ): void {
    const p = this.pool.find((x) => !x.active);
    if (!p) return;

    p.active = true;
    p.kind = kind;
    p.emp = emp;
    p.damage = damage;
    p.life = 3;
    p.vel = dir.scale(speed);
    p.mesh.position.copyFrom(from);
    p.mesh.rotation.y = Math.atan2(dir.x, dir.z);
    this.mat.emissiveColor = color;
    p.mesh.setEnabled(true);
    p.trail.setEnabled(true);
  }

  update(dt: number, onSegment: (prev: Vector3, cur: Vector3, p: PooledProjectile) => boolean): void {
    for (const p of this.pool) {
      if (!p.active) continue;
      const prev = p.mesh.position.clone();
      p.mesh.position.addInPlace(p.vel.clone().scale(dt));
      p.life -= dt;
      if (p.life <= 0) {
        this.deactivate(p);
        continue;
      }
      const hit = onSegment(prev, p.mesh.position, p);
      if (hit) {
        this.deactivate(p);
      }
    }
  }

  private deactivate(p: PooledProjectile): void {
    p.active = false;
    p.mesh.setEnabled(false);
    p.trail.setEnabled(false);
  }

  resetAll(): void {
    for (const p of this.pool) {
      if (p.active) this.deactivate(p);
    }
  }
}
