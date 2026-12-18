import { AbstractMesh, Color3, Mesh, MeshBuilder, Ray, Scene, StandardMaterial, Vector3 } from '@babylonjs/core';
import { EnemyStateMachine, EnemyStateName } from './EnemyStateMachine';
import { EffectsManager } from './EffectsManager';
import { NavigationSystem } from './NavigationSystem';

export type EnemyKind = 'security' | 'drone' | 'heavy' | 'turret' | 'virus' | 'elite';

interface Profile {
  kind: EnemyKind;
  hp: number;
  speed: number;
  damage: number;
  attackRange: number;
  visionRange: number;
  reload: number;
  projSpeed: number;
  warnTime: number;
  color: Color3;
  patrol: boolean;
  shield: boolean;
  scale: number;
  floaty: boolean;
}

export interface EnemyCallbacks {
  onShoot: (from: Vector3, dir: Vector3, speed: number, damage: number, color: Color3) => void;
  onStrike: (center: Vector3, radius: number, damage: number) => void;
}

const PROFILES: Record<EnemyKind, Profile> = {
  security: { kind: 'security', hp: 110, speed: 3.0, damage: 16, attackRange: 2.4, visionRange: 16, reload: 1.6, projSpeed: 0, warnTime: 0.35, color: new Color3(1, 0.45, 0.1), patrol: true, shield: false, scale: 1.0, floaty: false },
  drone: { kind: 'drone', hp: 70, speed: 4.4, damage: 9, attackRange: 14, visionRange: 20, reload: 1.0, projSpeed: 34, warnTime: 0.3, color: new Color3(1, 0.2, 0.55), patrol: false, shield: false, scale: 0.7, floaty: true },
  heavy: { kind: 'heavy', hp: 260, speed: 1.5, damage: 34, attackRange: 16, visionRange: 22, reload: 2.8, projSpeed: 16, warnTime: 1.0, color: new Color3(0.9, 0.6, 0.2), patrol: true, shield: true, scale: 1.7, floaty: false },
  turret: { kind: 'turret', hp: 150, speed: 0, damage: 22, attackRange: 26, visionRange: 30, reload: 3.0, projSpeed: 22, warnTime: 1.2, color: new Color3(1, 0.35, 0.35), patrol: false, shield: false, scale: 0.9, floaty: false },
  virus: { kind: 'virus', hp: 55, speed: 5.2, damage: 12, attackRange: 2.2, visionRange: 18, reload: 1.2, projSpeed: 0, warnTime: 0.22, color: new Color3(0.35, 1, 0.35), patrol: false, shield: false, scale: 0.6, floaty: true },
  elite: { kind: 'elite', hp: 420, speed: 2.6, damage: 28, attackRange: 18, visionRange: 26, reload: 2.0, projSpeed: 26, warnTime: 0.8, color: new Color3(0.8, 0.3, 1), patrol: true, shield: true, scale: 1.6, floaty: false },
};

/** Scales from DifficultyManager (each 1 at level 1). */
export interface DifficultyMods {
  hp: number;
  dmg: number;
  speed: number;
  vision: number;
  rate: number;
}

/**
 * EnemyBase — an AI enemy powered by a finite-state machine. Handles
 * line-of-sight detection, chasing, searching the last known position,
 * navigation around obstacles, telegraphed attacks (fair dodge windows),
 * reaction shields, and retreat/stun/dead states. Fully offline.
 */
export class EnemyBase {
  readonly root: Mesh;
  readonly profile: Profile;
  alive = true;

  private readonly scene: Scene;
  private readonly nav: NavigationSystem;
  private readonly effects: EffectsManager;
  private readonly playerRoot: AbstractMesh;
  private readonly cb: EnemyCallbacks;

  private readonly fsm = new EnemyStateMachine();
  private readonly eye: Mesh;
  private readonly eyeMat: StandardMaterial;
  private readonly bodyMat: StandardMaterial;

  private hp: number;
  private maxHp: number;
  private stunnedT = 0;
  private readonly mods: DifficultyMods;

  private idleT = 0;
  private patrolIdx = 0;
  private readonly patrolPoints: Vector3[] = [];
  private acquireT = 0;
  private lostT = 0;
  private searchT = 0;
  private lastKnown = Vector3.Zero();
  private attackCd = 0;
  private telegraphT = 0;
  private volleyT = 0;
  private shieldT = 0;
  private shieldCd = 0;
  private readonly recentHits: number[] = [];
  private time = 0;
  private readonly baseY: number;

  constructor(
    scene: Scene,
    position: Vector3,
    kind: EnemyKind,
    mods: DifficultyMods,
    nav: NavigationSystem,
    effects: EffectsManager,
    playerRoot: AbstractMesh,
    cb: EnemyCallbacks,
  ) {
    this.scene = scene;
    this.nav = nav;
    this.effects = effects;
    this.playerRoot = playerRoot;
    this.cb = cb;
    this.mods = mods;
    this.profile = PROFILES[kind];

    this.root = MeshBuilder.CreateBox('enemy-root', { width: 1.2 * this.profile.scale, height: 1.6 * this.profile.scale, depth: 0.9 * this.profile.scale }, scene);
    this.root.checkCollisions = true;
    this.root.position.copyFrom(position);
    this.baseY = this.profile.floaty ? position.y : position.y;

    this.bodyMat = new StandardMaterial('ebody', scene);
    this.bodyMat.diffuseColor = new Color3(0.09, 0.1, 0.14);
    this.bodyMat.emissiveColor = new Color3(0.02, 0.02, 0.03);
    this.bodyMat.specularColor = new Color3(0.4, 0.45, 0.5);
    this.bodyMat.specularPower = 24;
    this.root.material = this.bodyMat;

    const head = MeshBuilder.CreateSphere('ehead', { diameter: 0.5 * this.profile.scale }, scene);
    head.position.y = 0.8 * this.profile.scale;
    head.parent = this.root;
    head.material = this.bodyMat;

    this.eye = MeshBuilder.CreateSphere('eeye', { diameter: 0.24 * this.profile.scale }, scene);
    this.eye.position.set(0, 0.82 * this.profile.scale, -0.28 * this.profile.scale);
    this.eye.parent = this.root;
    this.eyeMat = new StandardMaterial('eeyemat', scene);
    this.eyeMat.diffuseColor = new Color3(0.02, 0.02, 0.02);
    this.eyeMat.emissiveColor = this.profile.color.clone();
    this.eyeMat.disableLighting = true;
    this.eye.material = this.eyeMat;

    if (kind === 'turret') {
      const base = MeshBuilder.CreateCylinder('ebase', { diameter: 1.4 * this.profile.scale, height: 0.4, tessellation: 12 }, scene);
      base.position.y = -0.6 * this.profile.scale;
      base.parent = this.root;
      base.material = this.bodyMat;
      this.root.position.y = 1.4;
    }

    if (this.profile.patrol) {
      this.patrolPoints = this.makePatrolPoints(position);
    }

    this.maxHp = this.profile.hp * this.mods.hp;
    this.hp = this.maxHp;
    this.buildStateMachine();
    this.fsm.set(EnemyStateName.Idle);
  }

  // ------------------------------------------------------------ public

  get HP(): number {
    return this.hp;
  }

  get maxHP(): number {
    return this.maxHp;
  }

  takeDamage(amount: number): boolean {
    if (!this.alive) return false;
    this.recordHit();
    const dealt = this.shieldT > 0 ? amount * 0.15 : amount;
    this.hp -= dealt;
    this.eyeMat.emissiveColor.set(1, 1, 1);
    if (this.hp <= 0) {
      this.hp = 0;
      this.die();
      return true;
    }
    // Reaction: heavy/elite retreat at low HP; elite shield after repeated hits.
    if ((this.profile.kind === 'heavy' || this.profile.kind === 'elite') && this.hp < this.maxHp * 0.35) {
      this.fsm.set(EnemyStateName.Retreat);
    }
    if (this.profile.shield && this.shieldCd <= 0 && this.recentHits.length >= 4) {
      this.shieldT = 5;
      this.shieldCd = 9;
      this.recentHits.length = 0;
    }
    return false;
  }

  stun(seconds: number): void {
    if (!this.alive) return;
    this.stunnedT = seconds;
    this.eyeMat.emissiveColor.set(0.5, 0.5, 1);
    this.fsm.set(EnemyStateName.Stunned);
  }

  die(): void {
    this.alive = false;
    this.root.setEnabled(false);
    this.effects.explosion(this.root.position);
  }

  revive(position: Vector3): void {
    this.alive = true;
    this.hp = this.maxHp;
    this.stunnedT = 0;
    this.attackCd = 0;
    this.telegraphT = 0;
    this.shieldT = 0;
    this.recentHits.length = 0;
    this.root.position.copyFrom(position);
    this.root.setEnabled(true);
    this.fsm.set(EnemyStateName.Idle);
  }

  update(dt: number, _playerPos: Vector3): void {
    if (!this.alive) return;
    this.time += dt;
    if (this.shieldT > 0) this.shieldT -= dt;
    if (this.shieldCd > 0) this.shieldCd -= dt;
    this.pruneHits();

    this.hover();
    this.fsm.update(dt);
    this.updateShieldVisual();
  }

  // ------------------------------------------------------------ FSM

  private buildStateMachine(): void {
    this.fsm.register(EnemyStateName.Idle, { enter: () => { this.idleT = 1 + Math.random() * 1.5; }, update: (dt) => this.idle(dt) });
    this.fsm.register(EnemyStateName.Patrol, { enter: () => this.nextWaypoint(), update: (dt) => this.patrol(dt) });
    this.fsm.register(EnemyStateName.Detect, { enter: () => { this.acquireT = 0.4; }, update: (dt) => this.detect(dt) });
    this.fsm.register(EnemyStateName.Chase, { enter: () => { this.lostT = 0; }, update: (dt) => this.chase(dt) });
    this.fsm.register(EnemyStateName.Attack, { enter: () => { this.telegraphT = this.profile.warnTime; }, update: (dt) => this.attack(dt) });
    this.fsm.register(EnemyStateName.Search, { enter: () => { this.searchT = 3; }, update: (dt) => this.search(dt) });
    this.fsm.register(EnemyStateName.Retreat, { update: (dt) => this.retreat(dt) });
    this.fsm.register(EnemyStateName.Stunned, { update: (dt) => this.stunned(dt) });
  }

  private idle(dt: number): void {
    this.idleT -= dt;
    this.eye.rotation.y += dt * 1.5;
    if (this.seePlayer()) {
      this.fsm.set(EnemyStateName.Detect);
      return;
    }
    if (this.idleT <= 0 && this.profile.patrol) this.fsm.set(EnemyStateName.Patrol);
  }

  private patrol(dt: number): void {
    const target = this.patrolPoints[this.patrolIdx];
    if (this.seePlayer()) {
      this.fsm.set(EnemyStateName.Detect);
      return;
    }
    if (this.moveToward(target, this.profile.speed * 0.55, dt)) this.nextWaypoint();
  }

  private detect(dt: number): void {
    this.facePlayer();
    this.acquireT -= dt;
    if (this.seePlayer()) {
      if (this.acquireT <= 0) this.fsm.set(EnemyStateName.Chase);
    } else {
      this.fsm.set(EnemyStateName.Idle);
    }
  }

  private chase(dt: number): void {
    this.facePlayer();
    const dist = this.horizontalDistToPlayer();
    if (!this.seePlayer()) {
      this.lostT += dt;
      if (this.lostT > 1.6) {
        this.lastKnown.copyFrom(this.playerRoot.position);
        this.fsm.set(EnemyStateName.Search);
      }
      return;
    }
    this.lostT = 0;
    if (dist <= this.profile.attackRange) {
      this.fsm.set(EnemyStateName.Attack);
      return;
    }
    this.moveToward(this.playerRoot.position, this.profile.speed, dt);
  }

  private attack(dt: number): void {
    this.facePlayer();
    const dist = this.horizontalDistToPlayer();
    if (!this.seePlayer() || dist > this.profile.attackRange * 1.25) {
      this.fsm.set(EnemyStateName.Chase);
      return;
    }

    if (this.telegraphT > 0) {
      this.telegraphT -= dt;
      this.showTelegraph();
      if (this.telegraphT <= 0) this.resolveAttack();
      return;
    }

    if (this.attackCd > 0) {
      this.attackCd -= dt;
      if (this.attackCd <= 0) this.telegraphT = this.profile.warnTime;
    }
  }

  private search(dt: number): void {
    this.searchT -= dt;
    if (this.seePlayer()) {
      this.fsm.set(EnemyStateName.Chase);
      return;
    }
    this.eye.rotation.y += dt * 2;
    if (this.moveToward(this.lastKnown, this.profile.speed * 0.7, dt) || this.searchT <= 0) {
      this.fsm.set(this.profile.patrol ? EnemyStateName.Patrol : EnemyStateName.Idle);
    }
  }

  private retreat(dt: number): void {
    const toPlayer = this.playerRoot.position.subtract(this.root.position);
    const away = new Vector3(-toPlayer.x, 0, -toPlayer.z).normalize();
    this.root.moveWithCollisions(away.scale(this.profile.speed * 0.9 * dt));
    if (this.horizontalDistToPlayer() > this.profile.attackRange * 1.6) {
      this.fsm.set(EnemyStateName.Chase);
    }
  }

  private stunned(dt: number): void {
    this.stunnedT -= dt;
    if (this.stunnedT <= 0) {
      this.eyeMat.emissiveColor = this.profile.color.clone();
      this.fsm.set(this.seePlayer() ? EnemyStateName.Chase : EnemyStateName.Patrol);
    }
  }

  // ------------------------------------------------------------ perception

  private seePlayer(): boolean {
    const eye = this.eye.getAbsolutePosition();
    const target = this.playerRoot.getAbsolutePosition().add(new Vector3(0, 0.8, 0));
    const dir = target.subtract(eye);
    const dist = dir.length();
    if (dist > this.profile.visionRange * this.mods.vision) return false;
    const ray = new Ray(eye, dir.normalize(), dist);
    const hit = this.scene.pickWithRay(ray, (m) => !isDescendantOf(m, this.root));
    return !!hit && !!hit.pickedMesh && isDescendantOf(hit.pickedMesh, this.playerRoot);
  }

  private facePlayer(): void {
    const d = this.playerRoot.position.subtract(this.root.position);
    const h = new Vector3(d.x, 0, d.z);
    if (h.lengthSquared() > 0.001) this.root.rotation.y = Math.atan2(h.x, h.z);
  }

  private horizontalDistToPlayer(): number {
    const d = this.playerRoot.position.subtract(this.root.position);
    return new Vector3(d.x, 0, d.z).length();
  }

  private moveToward(target: Vector3, speed: number, dt: number): boolean {
    const from = this.root.position;
    const dir = this.nav.nextDir(from, target, 0.85);
    if (dir.lengthSquared() < 0.001) return false;
    this.root.moveWithCollisions(new Vector3(dir.x * speed * dt, 0, dir.z * speed * dt));
    const reached = new Vector3(target.x - from.x, 0, target.z - from.z).length() < 0.8;
    return reached;
  }

  private nextWaypoint(): void {
    this.patrolIdx = (this.patrolIdx + 1) % this.patrolPoints.length;
  }

  private makePatrolPoints(center: Vector3): Vector3[] {
    const pts: Vector3[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      pts.push(new Vector3(center.x + Math.cos(a) * 6, center.y, center.z + Math.sin(a) * 6));
    }
    return pts;
  }

  // ------------------------------------------------------------ attack

  private showTelegraph(): void {
    const eye = this.eye.getAbsolutePosition();
    const aim = this.playerRoot.position.subtract(eye).normalize();
    const len = this.profile.kind === 'turret' ? 24 : this.profile.attackRange + 2;
    this.effects.warningLaser(eye, aim, len, this.profile.color, this.telegraphT > 0 ? this.telegraphT : 0.01);
  }

  private resolveAttack(): void {
    switch (this.profile.kind) {
      case 'security':
      case 'virus':
        this.cb.onStrike(this.playerRoot.position.clone(), this.profile.attackRange + 0.8, this.profile.damage * this.mods.dmg);
        break;
      case 'drone':
        this.fireProjectile();
        break;
      case 'heavy':
        this.fireProjectile(1, 0);
        break;
      case 'turret':
        this.fireProjectile();
        break;
      case 'elite':
        this.eliteAttack();
        break;
    }
    this.attackCd = this.profile.reload / this.mods.rate;
  }

  private eliteAttack(): void {
    this.volleyT -= 1;
    if (this.volleyT <= 0) {
      this.volleyT = 2 + Math.random() * 2;
      for (const off of [-0.12, 0, 0.12]) this.fireProjectile(1, off);
    } else {
      this.fireProjectile(1, 0);
    }
  }

  private fireProjectile(count = 1, yawOffset = 0): void {
    const eye = this.eye.getAbsolutePosition();
    const base = this.playerRoot.position.subtract(eye).normalize();
    for (let i = 0; i < count; i++) {
      const a = Math.atan2(base.z, base.x) + yawOffset;
      const dir = new Vector3(Math.cos(a), 0, Math.sin(a)).normalize();
      this.cb.onShoot(eye, dir, this.profile.projSpeed, this.profile.damage * this.mods.dmg, this.profile.color);
    }
  }

  // ------------------------------------------------------------ misc

  private recordHit(): void {
    this.recentHits.push(this.time);
  }

  private pruneHits(): void {
    while (this.recentHits.length && this.time - this.recentHits[0] > 6) this.recentHits.shift();
  }

  private updateShieldVisual(): void {
    if (this.shieldT > 0) {
      this.eyeMat.emissiveColor.set(0.4, 0.6, 1);
      this.eye.scaling.set(1.4, 1.4, 1.4);
    } else {
      this.eye.scaling.set(1, 1, 1);
    }
  }

  private hover(): void {
    if (this.profile.floaty) {
      this.root.position.y = this.baseY + Math.sin(this.time * 3) * 0.2;
    }
  }
}

function isDescendantOf(mesh: AbstractMesh, root: AbstractMesh): boolean {
  let cur: AbstractMesh | null = mesh;
  while (cur) {
    if (cur === root) return true;
    cur = cur.parent instanceof AbstractMesh ? cur.parent : null;
  }
  return false;
}
