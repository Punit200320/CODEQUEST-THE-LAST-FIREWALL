import {
  AbstractMesh,
  Color3,
  Mesh,
  MeshBuilder,
  Ray,
  Scene,
  StandardMaterial,
  Vector3,
} from '@babylonjs/core';
import { AnimationController, PlayerRig } from './AnimationController';
import { EnvironmentManager } from './EnvironmentManager';
import { InputManager } from './InputManager';
import { PALETTE } from './Palette';
import { PlayerStats } from './PlayerStats';

interface WeaponDef {
  name: string;
  color: Color3;
  damage: number;
  ammo: number;
  capacity: number;
}

interface Bullet {
  mesh: Mesh;
  vel: Vector3;
  life: number;
}

const GRAVITY = -22;
const WALK_SPEED = 4.2;
const SPRINT_MULT = 1.8;
const CROUCH_MULT = 0.5;
const JUMP_SPEED = 7.2;
const ACCEL = 10;
const DODGE_COOLDOWN = 2.6;
const DODGE_TIME = 0.32;
const DODGE_SPEED = 16;

/**
 * PlayerController — controls Aryan (movement, combat, interaction, health,
 * death + checkpoint respawn). Uses Babylon built-in collision so Aryan
 * cannot walk through walls.
 */
export class PlayerController {
  readonly root: Mesh;
  readonly stats = new PlayerStats();
  readonly messages: string[] = [];

  private readonly scene: Scene;
  private readonly input: InputManager;
  private readonly environment: EnvironmentManager;
  private readonly rig: PlayerRig;
  private readonly anim: AnimationController;
  private readonly bullets: Bullet[] = [];

  /** Provided by Game to aim toward the active camera. */
  aimDirProvider: () => Vector3 = () => new Vector3(0, 0, -1);

  /** When true, CombatSystem owns combat (no double-fire). */
  combatManaged = false;

  /** True after Aryan is captured and stripped (Chapter 3). */
  equipmentStripped = false;

  private hVel = Vector3.Zero();
  private vy = 0;
  private grounded = false;
  private dead = false;
  private sprinting = false;
  private crouching = false;
  private dodging = false;
  private dodgeTimer = 0;
  private dodgeCooldown = 0;
  private dodgeVel = Vector3.Zero();
  private fireCooldown = 0;
  private reloadTimer = 0;
  private reloading = false;
  private deathT = 0;
  private totalTime = 0;
  private weaponIndex = 0;
  private facingYaw = 0;
  private currentCheckpoint = Vector3.Zero();

  private readonly weapons: WeaponDef[] = [
    { name: 'PULSE', color: PALETTE.cyan, damage: 10, ammo: 30, capacity: 30 },
    { name: 'ION', color: PALETTE.purple, damage: 18, ammo: 16, capacity: 16 },
    { name: 'PLASMA', color: PALETTE.pink, damage: 25, ammo: 12, capacity: 12 },
    { name: 'RAIL', color: PALETTE.danger, damage: 45, ammo: 6, capacity: 6 },
  ];

  constructor(scene: Scene, input: InputManager, environment: EnvironmentManager, spawn: Vector3) {
    this.scene = scene;
    this.input = input;
    this.environment = environment;

    this.root = MeshBuilder.CreateCapsule('aryan', { height: 1.8, radius: 0.42, tessellation: 10 }, scene);
    this.root.checkCollisions = true;
    this.root.ellipsoid = new Vector3(0.45, 0.9, 0.45);
    this.root.position.copyFrom(spawn);

    // Collision-only collider: never render the capsule. The visible humanoid
    // (Xbot) is a child mesh and renders independently of this parent visibility.
    // Collision (checkCollisions + ellipsoid) is fully preserved.
    this.root.isVisible = false;
    this.root.visibility = 0;

    this.rig = this.buildRig();
    this.anim = new AnimationController(this.rig);

    // Damage / death hooks
    this.stats.onDamage = () => this.flashDamage();
    this.stats.onDeath = () => this.die();

    this.setCheckpoint(spawn.clone());
  }

  // ------------------------------------------------------------ public API

  update(dt: number): void {
    this.totalTime += dt;
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);

    if (this.dead) {
      this.deathT += dt;
      this.anim.update(dt, this.stOf(true));
      if (this.deathT > 1.6) this.respawn();
      return;
    }

    if (!this.combatManaged) {
      this.handleWeaponSwitching();
      this.updateCombat(dt);
      this.updateBullets(dt);
    }
    this.handleInteract();
    this.handleCrouch();
    this.handleDodge();
    this.updateMovement(dt);
    this.updateStats(dt);

    this.anim.update(dt, this.stOf(false));
  }

  getFacingYaw(): number {
    return this.facingYaw;
  }

  getWeaponInfo(): { name: string; ammo: number; capacity: number } {
    const w = this.weapons[this.weaponIndex];
    return { name: w.name, ammo: w.ammo, capacity: w.capacity };
  }

  /** Called on capture (Chapter 3): hide the visible weapon and mark stripped. */
  stripEquipment(): void {
    if (this.equipmentStripped) return;
    this.equipmentStripped = true;
    this.rig.weapon.setEnabled(false);
    this.pushMessage('You have been stripped of your equipment.');
  }

  heal(amount: number): void {
    this.stats.health = Math.min(this.stats.maxHealth, this.stats.health + amount);
  }

  /** Respawn at the saved checkpoint with full health (retry / restoration). */
  respawnAtCheckpoint(): void {
    const cp = this.currentCheckpoint;
    if (cp) this.root.position.copyFrom(cp);
    this.stats.health = this.stats.maxHealth;
    this.stats.energy = this.stats.maxEnergy;
    this.vy = 0;
    this.grounded = true;
    this.dodging = false;
    this.pushMessage('Checkpoint restored.');
  }

  setCheckpoint(pos: Vector3): void {
    this.currentCheckpoint = pos.clone();
  }

  takeDamage(amount: number): void {
    this.stats.takeDamage(amount);
  }

  dispose(): void {
    this.root.dispose();
  }

  // ------------------------------------------------------------ internals

  private stOf(dead: boolean) {
    return {
      speed: Math.sqrt(this.hVel.x ** 2 + this.hVel.z ** 2),
      moving: this.isMoving(),
      airborne: !this.grounded,
      crouching: this.crouching,
      dodging: this.dodging,
      dead,
      time: this.totalTime,
    };
  }

  private isMoving(): boolean {
    return (
      this.input.key('KeyW') || this.input.key('KeyS') ||
      this.input.key('KeyA') || this.input.key('KeyD') ||
      this.input.key('ArrowUp') || this.input.key('ArrowDown') ||
      this.input.key('ArrowLeft') || this.input.key('ArrowRight')
    );
  }

  private moveInput(): { x: number; z: number } {
    let x = 0;
    let z = 0;
    if (this.input.key('KeyW') || this.input.key('ArrowUp')) z += 1;
    if (this.input.key('KeyS') || this.input.key('ArrowDown')) z -= 1;
    if (this.input.key('KeyD') || this.input.key('ArrowRight')) x += 1;
    if (this.input.key('KeyA') || this.input.key('ArrowLeft')) x -= 1;
    return { x, z };
  }

  private updateMovement(dt: number): void {
    const move = this.moveInput();
    const hasInput = move.x !== 0 || move.z !== 0;

    // Sprint only when input + stamina available
    this.sprinting = hasInput && this.input.key('ShiftLeft') && this.stats.canSprint;

    const speed = WALK_SPEED * (this.sprinting ? SPRINT_MULT : 1) * (this.crouching ? CROUCH_MULT : 1);

    // Target horizontal velocity from camera-relative input
    const forward = this.forwardFromCamera();
    const right = Vector3.Cross(forward, Vector3.Up()).normalize();

    let target = Vector3.Zero();
    if (hasInput) {
      target = forward.scale(move.z).addInPlace(right.scale(move.x));
      if (target.lengthSquared() > 1) target.normalize();
      target.scaleInPlace(speed);
      this.facingYaw = Math.atan2(target.x, target.z);
    }

    // Dodge burst overrides normal movement
    if (this.dodging) {
      this.dodgeTimer -= dt;
      if (this.dodgeTimer <= 0) this.dodging = false;
      this.hVel = this.dodgeVel.clone();
    } else {
      // Smooth acceleration / deceleration
      const k = 1 - Math.exp(-ACCEL * dt);
      this.hVel = Vector3.Lerp(this.hVel, target, k);
    }

    // Horizontal displacement with collision
    const dispX = this.hVel.x * dt;
    const dispZ = this.hVel.z * dt;
    if (dispX !== 0 || dispZ !== 0) {
      const before = this.root.position.clone();
      this.root.moveWithCollisions(new Vector3(dispX, 0, dispZ));
      // Zero velocity along any axis the collider blocked. Without this the
      // perpendicular component keeps pushing into the wall every frame,
      // causing ghost sliding / constant pressure.
      const movedX = this.root.position.x - before.x;
      const movedZ = this.root.position.z - before.z;
      if (Math.abs(movedX) < Math.abs(dispX) * 0.5) this.hVel.x = 0;
      if (Math.abs(movedZ) < Math.abs(dispZ) * 0.5) this.hVel.z = 0;
    }

    // Gravity + jump
    this.updateVertical(dt);
  }

  private updateVertical(dt: number): void {
    const down = new Vector3(0, -1, 0);
    const origin = this.root.position.add(new Vector3(0, 0.2, 0));
    const hit = this.scene.pickWithRay(new Ray(origin, down), (m) => !this.isPartOfPlayer(m));

    if (hit && hit.pickedPoint && hit.distance < 2.6) {
      const groundY = hit.pickedPoint.y;
      // Snap the capsule feet to the floor surface. This counters any upward
      // push from collision resolution so the player cannot drift into the sky.
      const capsuleHalf = 0.9;
      this.root.position.y = groundY + capsuleHalf;
      if (!this.grounded) {
        this.grounded = true;
        this.vy = 0;
      }
      this.grounded = true;
      if (this.vy < 0) this.vy = 0;
    } else {
      this.grounded = false;
    }

    if (this.grounded && this.input.pressedKey('Space')) {
      this.vy = JUMP_SPEED;
      this.grounded = false;
    }

    // Ceiling probe: stop an upward jump by hitting geometry overhead.
    if (this.vy > 0) {
      const upOrigin = this.root.position.add(new Vector3(0, 1.85, 0));
      const upHit = this.scene.pickWithRay(
        new Ray(upOrigin, new Vector3(0, 1, 0)),
        (m) => !this.isPartOfPlayer(m),
      );
      if (upHit && upHit.pickedPoint && upHit.distance < 0.4) {
        this.vy = 0; // gravity now pulls the player back down
      }
    }

    this.vy += GRAVITY * dt;
    this.root.moveWithCollisions(new Vector3(0, this.vy * dt, 0));
  }

  private handleCrouch(): void {
    if (this.input.pressedKey('KeyC')) this.crouching = !this.crouching;
  }

  private handleDodge(): void {
    if (this.input.pressedKey('KeyQ') && this.dodgeCooldown <= 0 && this.grounded) {
      this.dodging = true;
      this.dodgeTimer = DODGE_TIME;
      this.dodgeCooldown = DODGE_COOLDOWN;
      const move = this.moveInput();
      const fwd = this.forwardFromCamera();
      const right = Vector3.Cross(fwd, Vector3.Up()).normalize();
      let dir = Vector3.Zero();
      if (move.x !== 0 || move.z !== 0) {
        dir = fwd.scale(move.z).addInPlace(right.scale(move.x));
      } else {
        dir = fwd.clone();
      }
      dir.normalize();
      this.dodgeVel = dir.scale(DODGE_SPEED);
    }
  }

  private updateStats(dt: number): void {
    this.stats.update(dt, this.sprinting, this.isMoving(), this.dodging);
  }

  // ------------------------------------------------------------ combat

  private handleWeaponSwitching(): void {
    const map: Record<string, number> = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 };
    for (const [code, idx] of Object.entries(map)) {
      if (this.input.pressedKey(code) && idx !== this.weaponIndex) {
        this.weaponIndex = idx;
        this.styleWeapon();
        this.pushMessage(`[${this.weapons[idx].name}] equipped`);
      }
    }
  }

  private updateCombat(dt: number): void {
    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.weapons[this.weaponIndex].ammo = this.weapons[this.weaponIndex].capacity;
        this.reloading = false;
        this.pushMessage('[RELOADED]');
      }
    }

    if (this.input.pressedKey('KeyR') && !this.reloading) {
      const w = this.weapons[this.weaponIndex];
      if (w.ammo < w.capacity) {
        this.reloading = true;
        this.reloadTimer = 1.2;
        this.pushMessage(`[reloading ${w.name}]`);
      }
    }

    if (this.input.clickedButton(0) && this.fireCooldown <= 0 && !this.reloading) {
      this.fireWeapon();
    }
  }

  private fireWeapon(): void {
    const w = this.weapons[this.weaponIndex];
    if (w.ammo <= 0) {
      this.pushMessage('[EMPTY — press R to reload]');
      return;
    }
    if (!this.stats.useEnergy(6)) {
      this.pushMessage('[LOW ENERGY]');
      return;
    }
    w.ammo -= 1;
    this.fireCooldown = 0.18;

    const bullet = MeshBuilder.CreateSphere('bullet', { diameter: 0.14 }, this.scene);
    const mat = new StandardMaterial('bulletMat', this.scene);
    mat.diffuseColor = new Color3(0.02, 0.02, 0.02);
    mat.emissiveColor = w.color.clone();
    mat.disableLighting = true;
    bullet.material = mat;
    bullet.position.copyFrom(this.root.position).add(new Vector3(0, 1.35, 0));
    bullet.rotation.z = Math.PI / 2;
    this.bullets.push({ mesh: bullet, vel: this.aimDirProvider().scale(40), life: 0.7 });
  }

  private updateBullets(dt: number): void {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      b.mesh.position.addInPlace(b.vel.clone().scale(dt));
      if (b.life <= 0) {
        b.mesh.dispose();
        this.bullets.splice(i, 1);
      }
    }
  }

  // ------------------------------------------------------------ interaction

  private handleInteract(): void {
    if (!this.input.pressedKey('KeyE')) return;
    const msg = this.environment.tryInteract(this.root.position, this.aimDirProvider(), 4.5);
    if (msg) this.pushMessage(msg);
  }

  private pushMessage(text: string): void {
    this.messages.push(text);
    if (this.messages.length > 5) this.messages.shift();
  }

  // ------------------------------------------------------------ damage/death

  private flashDamage(): void {
    const bodyMat = this.rig.body.material as StandardMaterial;
    bodyMat.emissiveColor.set(1, 0.15, 0.15);
    setTimeout(() => {
      bodyMat.emissiveColor.set(0.02, 0.02, 0.02);
    }, 140);
  }

  private die(): void {
    this.dead = true;
    this.deathT = 0;
    this.pushMessage('[ARYAN DOWN — respawning…]');
  }

  private respawn(): void {
    this.dead = false;
    this.hVel = Vector3.Zero();
    this.vy = 0;
    this.stats.health = this.stats.maxHealth;
    this.stats.energy = this.stats.maxEnergy;
    this.stats.stamina = this.stats.maxStamina;
    this.root.position.copyFrom(this.currentCheckpoint);
    this.pushMessage('[checkpoint respawn]');
  }

  // ------------------------------------------------------------ helpers

  private forwardFromCamera(): Vector3 {
    // Derived from the orbit camera yaw (alpha).
    const alpha = this.environment.cameraYaw ?? 0;
    return new Vector3(-Math.sin(alpha), 0, -Math.cos(alpha)).normalize();
  }

  private isPartOfPlayer(mesh: AbstractMesh): boolean {
    let cur: AbstractMesh | null = mesh;
    while (cur) {
      if (cur === this.root) return true;
      cur = cur.parent instanceof AbstractMesh ? cur.parent : null;
    }
    return false;
  }

  private styleWeapon(): void {
    const w = this.weapons[this.weaponIndex];
    const mat = this.rig.weapon.material as StandardMaterial;
    mat.emissiveColor = w.color.clone();
    const s = 1 + this.weaponIndex * 0.18;
    this.rig.weapon.scaling.set(s, s, s);
  }

  private buildRig(): PlayerRig {
    const suitMat = new StandardMaterial('suitMat', this.scene);
    suitMat.diffuseColor = new Color3(0.06, 0.08, 0.12);
    suitMat.emissiveColor = new Color3(0.02, 0.02, 0.02);
    suitMat.specularColor = new Color3(0.3, 0.4, 0.5);
    suitMat.specularPower = 20;

    const glowMat = new StandardMaterial('rigGlowMat', this.scene);
    glowMat.diffuseColor = new Color3(0.02, 0.02, 0.02);
    glowMat.emissiveColor = PALETTE.cyan.clone();
    glowMat.disableLighting = true;

    const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: StandardMaterial): Mesh => {
      const m = MeshBuilder.CreateBox(`rig-box-${x}-${y}`, { width: w, height: h, depth: d }, this.scene);
      m.position.set(x, y, z);
      m.parent = this.root;
      m.material = mat;
      return m;
    };

    const body = box(0.72, 0.9, 0.45, 0, 1.05, 0, suitMat);
    box(1.05, 0.12, 0.5, 0, 1.3, 0, glowMat); // chest accent
    const head = MeshBuilder.CreateSphere('rig-head', { diameter: 0.34 }, this.scene);
    head.position.set(0, 1.72, 0);
    head.parent = this.root;
    head.material = suitMat;
    const visor = MeshBuilder.CreateSphere('rig-visor', { diameter: 0.2 }, this.scene);
    visor.position.set(0, 1.74, -0.12);
    visor.parent = head;
    visor.material = glowMat;

    const armL = box(0.18, 0.7, 0.2, -0.52, 1.25, 0, suitMat);
    const armR = box(0.18, 0.7, 0.2, 0.52, 1.25, 0, suitMat);
    const legL = box(0.22, 0.85, 0.24, -0.18, 0.42, 0, suitMat);
    const legR = box(0.22, 0.85, 0.24, 0.18, 0.42, 0, suitMat);

    const weapon = box(0.14, 0.16, 1.0, 0.56, 1.1, 0.35, glowMat);

    return { body, head, armL, armR, legL, legR, weapon };
  }
}
