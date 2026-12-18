import { Color3, Mesh, MeshBuilder, Scene, StandardMaterial, Vector3 } from '@babylonjs/core';

/**
 * Enemy — a procedural robotic combatant with a hitbox, health, simple chase
 * AI, projectile attacks, and destruction/respawn support. EMP stuns it.
 */
export class Enemy {
  readonly root: Mesh;
  readonly radius = 1.2;

  hp = 100;
  readonly maxHp = 100;
  alive = true;
  stunned = 0;

  onDie: (() => void) | null = null;
  onShoot: ((from: Vector3, dir: Vector3) => void) | null = null;

  private readonly eye: Mesh;
  private readonly eyeMat: StandardMaterial;
  private readonly bodyMat: StandardMaterial;
  private attackCd = 1.2;
  private time = 0;

  constructor(scene: Scene, position: Vector3, tint: Color3) {
    this.root = MeshBuilder.CreateBox('enemy-root', { width: 1.2, height: 1.6, depth: 0.9 }, scene);
    this.root.checkCollisions = true;
    this.root.position.copyFrom(position);

    this.bodyMat = new StandardMaterial('enemy-body', scene);
    this.bodyMat.diffuseColor = new Color3(0.08, 0.09, 0.13);
    this.bodyMat.emissiveColor = new Color3(0.02, 0.02, 0.03);
    this.bodyMat.specularColor = new Color3(0.4, 0.45, 0.5);
    this.bodyMat.specularPower = 24;
    this.root.material = this.bodyMat;

    const head = MeshBuilder.CreateBox('enemy-head', { width: 0.7, height: 0.5, depth: 0.55 }, scene);
    head.position.y = 1.0;
    head.parent = this.root;
    head.material = this.bodyMat;

    this.eye = MeshBuilder.CreateSphere('enemy-eye', { diameter: 0.22 }, scene);
    this.eye.position.set(0, 1.05, -0.34);
    this.eye.parent = this.root;
    this.eyeMat = new StandardMaterial('enemy-eye', scene);
    this.eyeMat.diffuseColor = new Color3(0.02, 0.02, 0.02);
    this.eyeMat.emissiveColor = tint.clone();
    this.eyeMat.disableLighting = true;
    this.eye.material = this.eyeMat;

    const thruster = MeshBuilder.CreateCylinder('enemy-thrust', { diameter: 0.5, height: 0.2, tessellation: 8 }, scene);
    thruster.position.y = -0.9;
    thruster.parent = this.root;
    thruster.material = this.eyeMat;
  }

  takeDamage(amount: number): boolean {
    if (!this.alive) return false;
    this.hp -= amount;
    this.eyeMat.emissiveColor.set(1, 0.2, 0.2);
    if (this.hp <= 0) {
      this.hp = 0;
      this.die();
      return true;
    }
    return false;
  }

  die(): void {
    this.alive = false;
    this.root.setEnabled(false);
    this.onDie?.();
  }

  revive(position: Vector3): void {
    this.alive = true;
    this.hp = this.maxHp;
    this.stunned = 0;
    this.attackCd = 1.2;
    this.root.position.copyFrom(position);
    this.root.setEnabled(true);
  }

  setStunned(seconds: number): void {
    this.stunned = Math.max(this.stunned, seconds);
    this.eyeMat.emissiveColor.set(0.5, 0.5, 1);
  }

  update(dt: number, playerPos: Vector3): void {
    if (!this.alive) return;
    this.time += dt;

    if (this.stunned > 0) {
      this.stunned -= dt;
      return;
    }

    this.eyeMat.emissiveColor.set(1, 0.1, 0.1);
    this.root.position.y = 1.5 + Math.sin(this.time * 3) * 0.15;

    const toPlayer = playerPos.subtract(this.root.position);
    const horiz = new Vector3(toPlayer.x, 0, toPlayer.z);
    const dist = horiz.length();

    if (dist > 2) {
      const dir = horiz.normalize();
      this.root.moveWithCollisions(new Vector3(dir.x * 2.4 * dt, 0, dir.z * 2.4 * dt));
    }

    if (dist > 0.01) {
      this.root.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
    }

    this.attackCd -= dt;
    if (this.attackCd <= 0 && dist < 26) {
      this.attackCd = 1.7;
      const from = this.eye.getAbsolutePosition();
      const dir = playerPos.subtract(from).normalize();
      this.onShoot?.(from, dir);
    }
  }
}
