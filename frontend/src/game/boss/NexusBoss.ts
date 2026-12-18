import { Color3, Mesh, MeshBuilder, Scene, StandardMaterial, TransformNode, Vector3 } from '@babylonjs/core';
import { EffectsManager } from '../EffectsManager';
import { BossAttackController, BossAttackKind } from './BossAttackController';
import { BossPhaseInfo, BossPhaseManager } from './BossPhaseManager';

export interface NexusCallbacks {
  onShootProjectile: (from: Vector3, dir: Vector3, speed: number, damage: number, color?: Color3) => void;
  spawnDrone: (pos: Vector3) => void;
  damagePlayer: (amount: number) => void;
  onDefeated: () => void;
}

const NODE_OFFSETS: [number, number, number][] = [
  [4.5, 1.5, 0],
  [-2.2, 1.8, 3.8],
  [-2.2, 1.8, -3.8],
];

/**
 * NexusBoss — the NEXUS boss: a mechanical AI core with three robotic arms, a
 * glowing red eye, rotating energy shields, three external power nodes, and a
 * central AI core. Four phases, telegraphed attacks, visual damage, and a
 * collapse animation. Defeat is never automatic — it must be earned.
 */
export class NexusBoss {
  readonly root: TransformNode;
  readonly phaseManager = new BossPhaseManager();
  readonly attackController = new BossAttackController();

  hp: number;
  maxHp: number;
  alive = true;
  collapsed = false;

  readonly nodeAlive: boolean[] = [true, true, true];
  shieldOn = false;

  private readonly effects: EffectsManager;
  private readonly cb: NexusCallbacks;
  private readonly orbitRadius: number;
  private readonly center: Vector3;

  private phase: BossPhaseInfo;
  private angle = 0;
  private time = 0;

  private action: BossAttackKind | null = null;
  private actionTimer = 0;
  private actionStage: 'windup' | 'active' = 'windup';
  private idleT = 2.5;
  private areaTarget = Vector3.Zero();
  private lastPlayerPos = Vector3.Zero();
  private beamHitTick = 0;

  // visuals
  private readonly shell: Mesh;
  private readonly coreGlow: Mesh;
  private readonly eye: Mesh;
  private readonly eyeMat: StandardMaterial;
  private readonly shellMat: StandardMaterial;
  private readonly rings: Mesh[] = [];
  private readonly nodes: Mesh[] = [];
  private readonly arms: Mesh[] = [];
  private readonly shockRing: Mesh;
  private readonly warnRing: Mesh;
  private readonly beam: Mesh;

  constructor(scene: Scene, center: Vector3, effects: EffectsManager, cb: NexusCallbacks) {
    this.center = center;
    this.effects = effects;
    this.cb = cb;
    this.orbitRadius = 14;
    this.maxHp = 1200;
    this.hp = this.maxHp;
    this.phase = this.phaseManager.compute(1);

    this.root = new TransformNode('nexus-boss', scene);
    this.root.position.set(center.x + this.orbitRadius, 6, center.z);

    this.shellMat = new StandardMaterial('nexus-shell', scene);
    this.shellMat.diffuseColor = new Color3(0.12, 0.13, 0.18);
    this.shellMat.specularColor = new Color3(0.5, 0.55, 0.6);
    this.shellMat.specularPower = 20;

    this.shell = MeshBuilder.CreateSphere('nexus-shell-mesh', { diameter: 5.2, segments: 12 }, scene);
    this.shell.material = this.shellMat;
    this.shell.parent = this.root;

    this.eyeMat = new StandardMaterial('nexus-eye', scene);
    this.eyeMat.diffuseColor = new Color3(0.05, 0, 0);
    this.eyeMat.emissiveColor = new Color3(1, 0.05, 0.05);
    this.eyeMat.disableLighting = true;
    this.eye = MeshBuilder.CreateSphere('nexus-eye-mesh', { diameter: 1.1 }, scene);
    this.eye.position.set(0, 0.3, 2.4);
    this.eye.material = this.eyeMat;
    this.eye.parent = this.root;

    this.coreGlow = MeshBuilder.CreateSphere('nexus-core', { diameter: 2.2 }, scene);
    const coreMat = new StandardMaterial('nexus-core-mat', scene);
    coreMat.emissiveColor = new Color3(0, 0.9, 1);
    coreMat.disableLighting = true;
    this.coreGlow.material = coreMat;
    this.coreGlow.parent = this.root;
    this.coreGlow.setEnabled(false);

    // Mechanical arms.
    const armMat = new StandardMaterial('nexus-arm', scene);
    armMat.diffuseColor = new Color3(0.2, 0.22, 0.28);
    for (let i = 0; i < 3; i++) {
      const arm = MeshBuilder.CreateBox(`nexus-arm-${i}`, { width: 0.7, height: 0.7, depth: 3.6 }, scene);
      const a = (i / 3) * Math.PI * 2;
      arm.position.set(Math.cos(a) * 3.2, 0.2, Math.sin(a) * 3.2);
      arm.rotation.y = a;
      arm.material = armMat;
      arm.parent = this.root;
      this.arms.push(arm);
    }

    // Rotating energy shield rings.
    const ringMat = new StandardMaterial('nexus-ring', scene);
    ringMat.emissiveColor = new Color3(0.1, 0.5, 1);
    ringMat.disableLighting = true;
    for (let i = 0; i < 3; i++) {
      const ring = MeshBuilder.CreateTorus(`nexus-ring-${i}`, { diameter: 7.2, thickness: 0.4, tessellation: 48 }, scene);
      ring.material = ringMat;
      ring.parent = this.root;
      this.rings.push(ring);
    }

    // External power nodes.
    for (let i = 0; i < 3; i++) {
      const mat = new StandardMaterial(`nexus-node-${i}`, scene);
      mat.emissiveColor = new Color3(1, 0.5, 0.1);
      mat.disableLighting = true;
      const node = MeshBuilder.CreateSphere(`nexus-node-${i}`, { diameter: 1.4 }, scene);
      node.position.set(...NODE_OFFSETS[i]);
      node.material = mat;
      node.parent = this.root;
      this.nodes.push(node);
    }

    // Shockwave ring (reused) and warning ring + laser beam (hidden).
    this.shockRing = MeshBuilder.CreateTorus('nexus-shock', { diameter: 1, thickness: 0.6, tessellation: 40 }, scene);
    this.shockRing.material = ringMat;
    this.shockRing.parent = this.root;
    this.shockRing.setEnabled(false);

    const warnMat = new StandardMaterial('nexus-warn', scene);
    warnMat.emissiveColor = new Color3(1, 0.2, 0.15);
    warnMat.disableLighting = true;
    this.warnRing = MeshBuilder.CreateTorus('nexus-warnring', { diameter: 1, thickness: 0.3, tessellation: 40 }, scene);
    this.warnRing.material = warnMat;
    this.warnRing.setEnabled(false);

    this.beam = MeshBuilder.CreateBox('nexus-beam', { width: 0.5, height: 0.5, depth: 40 }, scene);
    const beamMat = new StandardMaterial('nexus-beam-mat', scene);
    beamMat.emissiveColor = new Color3(1, 0.2, 0.1);
    beamMat.disableLighting = true;
    this.beam.material = beamMat;
    this.beam.setEnabled(false);
  }

  // ------------------------------------------------------------ public API

  /** World-space node positions (for the projectile hit test). */
  nodePositions(): Vector3[] {
    return this.nodes.map((n) => n.getAbsolutePosition());
  }

  disableNode(index: number): void {
    if (index < 0 || index > 2 || !this.nodeAlive[index]) return;
    this.nodeAlive[index] = false;
    this.nodes[index].setEnabled(false);
    this.effects.explosion(this.nodes[index].getAbsolutePosition());
  }

  takeDamage(amount: number, nodeHit = false): void {
    if (!this.alive || this.collapsed) return;
    if (nodeHit || this.phase.index >= 3) {
      const deals = nodeHit ? amount * 1.6 : amount;
      this.reduceHp(deals);
      return;
    }
    // Active shield tanking while any node lives.
    if (this.shieldOn && this.nodeAlive.some(Boolean)) {
      this.ringFlash();
      return;
    }
    this.reduceHp(amount);
  }

  update(dt: number, playerPos: Vector3): void {
    if (this.collapsed) {
      this.updateCollapse(dt);
      return;
    }
    if (!this.alive) return;

    this.time += dt;
    this.phase = this.phaseManager.compute(this.hp / this.maxHp);
    this.shieldOn = this.phase.shieldUp && this.nodeAlive.some(Boolean);

    this.orbit(dt, playerPos);
    this.updateVisuals(dt);
    this.updateShieldBehavior();
    this.lastPlayerPos.copyFrom(playerPos);
    this.updateAttacks(dt, playerPos);
  }

  // ------------------------------------------------------------ internal

  private reduceHp(amount: number): void {
    this.hp -= amount;
    this.effects.burstSparks(this.shell.getAbsolutePosition(), new Color3(1, 0.5, 0.2), 10);
    if (this.hp <= 0) {
      this.hp = 0;
      this.beginCollapse();
    }
  }

  private orbit(dt: number, playerPos: Vector3): void {
    this.angle += dt * 0.16;
    this.root.position.set(
      this.center.x + Math.cos(this.angle) * this.orbitRadius,
      6 + Math.sin(this.time * 0.5) * 0.5,
      this.center.z + Math.sin(this.angle) * this.orbitRadius,
    );
    const toPlayer = playerPos.subtract(this.root.position);
    this.root.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
  }

  private updateVisuals(dt: number): void {
    const pulse = 0.75 + Math.sin(this.time * 6) * 0.25;
    this.eyeMat.emissiveColor.set(pulse, 0.05, 0.05);

    // Rotating rings.
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      r.rotation.x += dt * (0.6 + i * 0.2);
      r.rotation.z += dt * (0.4 + i * 0.15);
      r.setEnabled(this.shieldOn);
    }

    // Expose core in final phase.
    const exposed = this.phase.index >= 3;
    this.coreGlow.setEnabled(exposed);
    this.shellMat.alpha = exposed ? 0.55 : 1;

    // Arm anger as HP drops.
    const frac = this.hp / this.maxHp;
    this.arms.forEach((a, i) => (a.rotation.z = (1 - frac) * 0.4 * (i % 2 === 0 ? 1 : -1)));
  }

  private ringFlash(): void {
    this.rings.forEach((r) => (r.scaling.set(1.6, 1.6, 1.6)));
    setTimeout(() => this.rings.forEach((r) => r.scaling.set(1, 1, 1)), 120);
  }

  private updateShieldBehavior(): void {
    // Exposed-core phase: nodes are offline and the shield is down.
    if (this.phase.index >= 3) {
      this.nodes.forEach((n) => n.setEnabled(false));
    } else {
      this.nodes.forEach((n, i) => n.setEnabled(this.nodeAlive[i]));
    }
  }

  private updateAttacks(dt: number, playerPos: Vector3): void {
    this.attackController.update(dt);

    if (!this.action) {
      this.idleT -= dt;
      if (this.idleT <= 0) {
        const spec = this.attackController.next(this.phase);
        this.action = spec.kind;
        this.actionStage = 'windup';
        this.actionTimer = spec.telegraph;
        this.idleT = 2.5 + Math.random() * 1.5;
        if (spec.kind === 'area') this.areaTarget.copyFrom(playerPos);
      }
      return;
    }

    const spec = this.attackController.specFor(this.action);
    this.actionTimer -= dt;

    if (this.actionStage === 'windup') {
      this.telegraph();
      if (this.actionTimer <= 0) {
        this.actionStage = 'active';
        this.actionTimer = spec.active;
        this.fire(this.action, playerPos);
      }
      return;
    }

    // '
    this.activeTick(this.action, dt, playerPos);
    if (this.actionTimer <= 0) {
      this.endAction();
    }
  }

  private telegraph(): void {
    const from = this.root.position;
    switch (this.action) {
      case 'laser': {
        const tail = this.playerDir();
        this.effects.warningLaser(from.add(new Vector3(0, 1, 0)), tail, 60, new Color3(1, 0.2, 0.1), this.actionTimer);
        break;
      }
      case 'area': {
        this.warnRing.setEnabled(true);
        this.warnRing.position.copyFrom(this.areaTarget).y = 0.3;
        this.warnRing.scaling.set(5, 5, 1);
        break;
      }
      case 'shockwave':
        this.effects.warningLaser(from, this.playerDir(), 8, new Color3(0.3, 0.7, 1), this.actionTimer);
        break;
      default:
        this.effects.muzzleFlash(from.add(new Vector3(0, 1.5, 0)), this.playerDir(), new Color3(1, 0.4, 0.1));
    }
  }

  private fire(kind: BossAttackKind, playerPos: Vector3): void {
    const from = this.root.position.add(new Vector3(0, 1.5, 0));
    switch (kind) {
      case 'volley': {
        const base = this.playerDir();
        for (const off of [-0.25, 0, 0.25]) {
          const a = Math.atan2(base.z, base.x) + off;
          const d = new Vector3(Math.cos(a), 0, Math.sin(a)).normalize();
          this.cb.onShootProjectile(from, d, 30, 14, new Color3(1, 0.3, 0.3));
        }
        break;
      }
      case 'drones': {
        this.cb.spawnDrone(playerPos.add(new Vector3(6, 2, 0)));
        this.cb.spawnDrone(playerPos.add(new Vector3(-6, 2, 0)));
        break;
      }
      case 'area': {
        this.warnRing.setEnabled(false);
        this.effects.explosion(this.areaTarget);
        if (this.horizontalDist(playerPos, this.areaTarget) < 5.5) {
          this.cb.damagePlayer(22);
        }
        break;
      }
    }
  }

  private activeTick(kind: BossAttackKind, dt: number, playerPos: Vector3): void {
    switch (kind) {
      case 'laser': {
        const sweep = Math.sin(this.time * 2);
        const from = this.root.position.add(new Vector3(0, 1, 0));
        const dir = this.playerDir().add(new Vector3(sweep * 0.6, 0, 0)).normalize();
        this.beam.setEnabled(true);
        this.beam.rotation.y = Math.atan2(dir.x, dir.z);
        this.beam.position.copyFrom(from).addInPlace(dir.scale(20));
        this.beamHitTick -= dt;
        if (this.beamHitTick <= 0) {
          const toPlayer = playerPos.subtract(from);
          const align = Vector3.Dot(toPlayer.normalize(), dir);
          if (align > 0.96 && toPlayer.length() < 50) {
            this.cb.damagePlayer(8);
            this.beamHitTick = 0.3;
          }
        }
        break;
      }
      case 'shockwave': {
        const active = this.attackController.specFor('shockwave').active;
        const r = 1 + (1 - this.actionTimer / active) * 22;
        this.shockRing.setEnabled(true);
        this.shockRing.scaling.set(r, r, 1);
        this.shockRing.position.y = 0.4;
        const d = this.horizontalDist(playerPos, this.root.position);
        if (Math.abs(d - r) < 2.2 && playerPos.y < 2) {
          this.cb.damagePlayer(18);
        }
        break;
      }
    }
  }

  private endAction(): void {
    this.action = null;
    this.beam.setEnabled(false);
    this.shockRing.setEnabled(false);
    this.warnRing.setEnabled(false);
  }

  private playerDir(): Vector3 {
    // Horizontal direction from the boss toward the player (last known pos).
    const d = this.lastPlayerPos.subtract(this.root.position);
    return new Vector3(d.x, 0, d.z).normalize();
  }

  private beginCollapse(): void {
    this.alive = false;
    this.collapsed = true;
    this.collapseT = 0;
    this.cb.onDefeated();
  }

  private collapseT = 0;

  private updateCollapse(dt: number): void {
    this.collapseT += dt;
    const k = Math.min(1, this.collapseT / 2.2);
    this.root.scaling.set(1 - k * 0.4, 1 - k * 0.6, 1 - k * 0.4);
    this.root.rotation.z = k * 0.5;
    this.eyeMat.emissiveColor.set(Math.max(0, 1 - k * 4), 0, 0);
    if (k >= 1) {
      this.eye.setEnabled(false);
      this.eyeMat.emissiveColor.set(0, 0, 0);
      this.root.setEnabled(false);
    }
  }

  private horizontalDist(a: Vector3, b: Vector3): number {
    return new Vector3(a.x - b.x, 0, a.z - b.z).length();
  }
}
