import {
  AbstractMesh,
  Color3,
  Color4,
  DirectionalLight,
  GlowLayer,
  HemisphericLight,
  InstancedMesh,
  Mesh,
  MeshBuilder,
  ParticleSystem,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { AssetManager } from './AssetManager';
import { PALETTE } from './Palette';
import { QualitySettings } from './QualitySettings';

export type ZoneName = 'campus' | 'lab' | 'factory' | 'arena' | 'digital';

interface Emitter {
  system: ParticleSystem;
  baseRate: number;
}

interface InstSpot {
  x: number;
  z: number;
  y?: number;
  ry?: number;
  s?: number;
}

interface Interactable {
  id: string;
  label: string;
  position: Vector3;
  radius: number;
  onInteract: () => string;
}

function clampNum(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * EnvironmentManager — builds the low-poly cyberpunk world (Neo-DAVV, 2099)
 * in self-contained zones that can be loaded one at a time ("load level by
 * level"). All geometry is procedural/low-poly and shared via AssetManager.
 */
export class EnvironmentManager {
  readonly scene: Scene;
  private readonly assets: AssetManager;
  private quality: QualitySettings;

  private readonly zones = new Map<ZoneName, TransformNode>();
  private readonly order: ZoneName[] = ['campus', 'lab', 'factory', 'arena', 'digital'];
  private index = 0;
  private current: ZoneName = 'campus';
  private readonly spawnPoints = new Map<ZoneName, Vector3>();

  /** Updated each frame by Game so the controller/camera share a yaw. */
  cameraYaw = 0;

  private readonly interactables: Interactable[] = [];

  /** Vertical blockers used by the manual AABB horizontal-collision fallback. */
  private readonly blockers: AbstractMesh[] = [];

  /** Damage zones (e.g. factory pylons, arena core). */
  private readonly hazards: Array<{ position: Vector3; radius: number }> = [];

  private glowLayer?: GlowLayer;
  private readonly animators: Array<(t: number) => void> = [];
  private readonly emitters: Emitter[] = [];

  constructor(scene: Scene, assets: AssetManager, quality: QualitySettings) {
    this.scene = scene;
    this.assets = assets;
    this.quality = quality;

    this.setupLights();
    this.applyQuality(quality);

    // Pre-create spawn points.
    this.spawnPoints.set('campus', new Vector3(0, 0.9, -16));
    this.spawnPoints.set('lab', new Vector3(0, 0.9, -8));
    this.spawnPoints.set('factory', new Vector3(0, 0.9, -8));
    this.spawnPoints.set('arena', new Vector3(0, 0.9, -18));
    this.spawnPoints.set('digital', new Vector3(0, 0.9, -8));
  }

  // ---------------------------------------------------------------- public API

  loadZone(zone: ZoneName): void {
    this.current = zone;
    if (!this.zones.has(zone)) {
      const container = new TransformNode(`${zone}-container`, this.scene);
      switch (zone) {
        case 'campus':
          this.buildCampus(container);
          break;
        case 'lab':
          this.buildLab(container);
          break;
        case 'factory':
          this.buildFactory(container);
          break;
        case 'arena':
          this.buildArena(container);
          break;
        case 'digital':
          this.buildDigital(container);
          break;
      }
      this.zones.set(zone, container);
    }
    for (const [name, node] of this.zones) {
      node.setEnabled(name === zone);
    }
  }

  nextZone(): ZoneName {
    this.index = (this.index + 1) % this.order.length;
    const zone = this.order[this.index];
    this.loadZone(zone);
    return zone;
  }

  setZone(zone: ZoneName): void {
    const i = this.order.indexOf(zone);
    if (i >= 0) this.index = i;
    this.loadZone(zone);
  }

  getSpawn(): Vector3 {
    return (this.spawnPoints.get(this.current) ?? new Vector3(0, 0.9, -16)).clone();
  }

  getZoneName(): ZoneName {
    return this.current;
  }

  registerInteractable(it: Interactable): void {
    this.interactables.push(it);
  }

  /**
   * Find the nearest interactable in front of `from` within `maxDist`,
   * trigger it and return its status message (or null).
   */
  tryInteract(from: Vector3, fwd: Vector3, maxDist: number): string | null {
    const fh = new Vector3(fwd.x, 0, fwd.z).normalize();
    let best: Interactable | null = null;
    let bestD = Infinity;

    for (const it of this.interactables) {
      const to = it.position.subtract(from);
      const dh = new Vector3(to.x, 0, to.z);
      const len = dh.length();
      if (len > maxDist) continue;
      if (len > 0.001 && Vector3.Dot(dh.normalize(), fh) < -0.05) continue; // behind player
      if (len < bestD) {
        bestD = len;
        best = it;
      }
    }
    return best ? best.onInteract() : null;
  }

  /** Mark a mesh as a vertical blocker (Babylon collision + AABB fallback). */
  private block(m: AbstractMesh): void {
    m.checkCollisions = true;
    this.blockers.push(m);
  }

  addHazard(position: Vector3, radius: number): void {
    this.hazards.push({ position, radius });
  }

  nearHazard(pos: Vector3): boolean {
    return this.hazards.some((h) => h.position.subtract(pos).lengthSquared() < h.radius * h.radius);
  }

  /**
   * Horizontal AABB collision fallback: push `p` (x/z) out of any vertical
   * blocker so the player never sinks into walls even if Babylon's built-in
   * instanced collision is non-deterministic.
   */
  resolveHorizontalCollision(p: Vector3, radius: number): void {
    for (const m of this.blockers) {
      const bb = m.getBoundingInfo().boundingBox;
      const min = bb.minimumWorld;
      const max = bb.maximumWorld;
      const cx = clampNum(p.x, min.x, max.x);
      const cz = clampNum(p.z, min.z, max.z);
      const dx = p.x - cx;
      const dz = p.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2);
          p.x = cx + (dx / d) * radius;
          p.z = cz + (dz / d) * radius;
        } else {
          const penX = Math.min(p.x - min.x, max.x - p.x);
          const penZ = Math.min(p.z - min.z, max.z - p.z);
          if (penX < penZ) {
            p.x = p.x - min.x < max.x - p.x ? min.x - radius : max.x + radius;
          } else {
            p.z = p.z - min.z < max.z - p.z ? min.z - radius : max.z + radius;
          }
        }
      }
    }
  }

  /** True if a horizontal circle at (x,z) overlaps any vertical blocker AABB. */
  collidesCircle(x: number, z: number, radius: number): boolean {
    const r2 = radius * radius;
    for (const m of this.blockers) {
      const bb = m.getBoundingInfo().boundingBox;
      const min = bb.minimumWorld;
      const max = bb.maximumWorld;
      const cx = clampNum(x, min.x, max.x);
      const cz = clampNum(z, min.z, max.z);
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < r2) return true;
    }
    return false;
  }

  applyQuality(q: QualitySettings): void {
    this.quality = q;

    // Fog
    if (q.fogEnabled) {
      this.scene.fogMode = Scene.FOGMODE_EXP2;
      this.scene.fogColor = PALETTE.bg.clone();
      this.scene.fogDensity = q.fogDensity;
    } else {
      this.scene.fogMode = Scene.FOGMODE_NONE;
    }

    // Glow layer (only when strength > 0)
    if (this.glowLayer) {
      this.glowLayer.dispose();
      this.glowLayer = undefined;
    }
    if (q.glowStrength > 0) {
      this.glowLayer = new GlowLayer('glow', this.scene, { blurKernelSize: 48 });
      this.glowLayer.intensity = q.glowStrength;
      this.glowLayer.customEmissiveColorSelector = (_mesh, _subMesh, material, result) => {
        if (material instanceof StandardMaterial && material.emissiveColor) {
          result.r = material.emissiveColor.r;
          result.g = material.emissiveColor.g;
          result.b = material.emissiveColor.b;
          result.a = 1;
        }
      };
    }

    // Emitter rates
    for (const em of this.emitters) {
      em.system.emitRate = Math.max(1, Math.round(em.baseRate * q.particleMultiplier));
    }
  }

  update(elapsed: number, time: number): void {
    void elapsed;
    for (const fn of this.animators) {
      fn(time / 1000);
    }
  }

  dispose(): void {
    if (this.glowLayer) {
      this.glowLayer.dispose();
    }
    for (const em of this.emitters) {
      em.system.dispose();
    }
    for (const node of this.zones.values()) {
      node.dispose();
    }
  }

  // ---------------------------------------------------------------- setup

  private setupLights(): void {
    // Balanced, bright lighting so the scene is clearly readable.
    const hemi = new HemisphericLight('hemi', new Vector3(0, 1, 0.2), this.scene);
    hemi.intensity = 0.9;
    hemi.diffuse = new Color3(0.5, 0.85, 1);
    hemi.groundColor = new Color3(0.15, 0.16, 0.22);

    const dir = new DirectionalLight('dir', new Vector3(0.4, -1, 0.3), this.scene);
    dir.intensity = 0.95;
    dir.diffuse = new Color3(0.8, 0.92, 1);
    dir.position.set(20, 30, 10);
  }

  // ---------------------------------------------------------------- helpers

  private box(parent: TransformNode, w: number, h: number, d: number, x: number, y: number, z: number, material: unknown, rotY = 0): Mesh {
    const m = MeshBuilder.CreateBox(`box-${parent.name}-${x}-${z}`, { width: w, height: h, depth: d }, this.scene);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    m.parent = parent;
    m.material = material as import('@babylonjs/core').Material;
    return m;
  }

  private cyl(parent: TransformNode, diam: number, height: number, x: number, y: number, z: number, material: unknown, tess = 10): Mesh {
    const m = MeshBuilder.CreateCylinder(`cyl-${parent.name}`, { diameter: diam, height, tessellation: tess }, this.scene);
    m.position.set(x, y, z);
    m.parent = parent;
    m.material = material as import('@babylonjs/core').Material;
    return m;
  }

  /** Mark a mesh as collidable for the player camera. */
  private solid(m: AbstractMesh): void {
    m.checkCollisions = true;
  }

  /** Clone a source mesh many times (cheap, shared geometry/material). */
  private instanced(source: Mesh, spots: InstSpot[], parent: TransformNode, solid = false): InstancedMesh[] {
    const insts = spots.map((s, i) => {
      const inst = source.createInstance(`${source.name}-i${i}`);
      inst.position.set(s.x, s.y ?? 0, s.z);
      if (s.ry) inst.rotation.y = s.ry;
      if (s.s) inst.scaling.setAll(s.s);
      inst.parent = parent;
      if (solid) {
        inst.checkCollisions = true;
        this.blockers.push(inst);
      }
      return inst;
    });
    // Keep the (invisible) source mesh from floating at the origin.
    source.setEnabled(false);
    return insts;
  }

  private registerAnimator(fn: (t: number) => void): void {
    this.animators.push(fn);
  }

  private emitter(position: Vector3, color: Color3, baseRate: number, cap = 120): void {
    const ps = new ParticleSystem(`ps-${this.emitters.length}`, cap, this.scene);
    ps.particleTexture = this.assets.particleDot;
    ps.emitter = position;
    ps.minEmitBox = new Vector3(-0.6, 0, -0.6);
    ps.maxEmitBox = new Vector3(0.6, 1.2, 0.6);
    ps.color1 = new Color4(color.r, color.g, color.b, 1);
    ps.color2 = new Color4(1, 1, 1, 1);
    ps.colorDead = new Color4(color.r, color.g, color.b, 0);
    ps.minSize = 0.12;
    ps.maxSize = 0.5;
    ps.minLifeTime = 0.8;
    ps.maxLifeTime = 2.2;
    ps.direction1 = new Vector3(-0.8, 1, -0.8);
    ps.direction2 = new Vector3(0.8, 1.4, 0.8);
    ps.minEmitPower = 0.2;
    ps.maxEmitPower = 0.7;
    ps.gravity = new Vector3(0, -0.4, 0);
    ps.blendMode = ParticleSystem.BLENDMODE_ADD;
    ps.emitRate = Math.max(1, Math.round(baseRate * this.quality.particleMultiplier));
    ps.start();
    this.emitters.push({ system: ps, baseRate });
  }

  // ---------------------------------------------------------------- zones

  private buildCampus(p: TransformNode): void {
    const steel = this.assets.steel();
    const dark = this.assets.dark();
    const cy = this.assets.effect(PALETTE.cyan);
    const pu = this.assets.effect(PALETTE.purple);
    const gn = this.assets.effect(PALETTE.green);

    // campus ground
    const ground = MeshBuilder.CreateGround('campus-ground', { width: 120, height: 120 }, this.scene);
    ground.parent = p;
    ground.material = dark;
    this.solid(ground);

    // landing pad ring
    const ring = MeshBuilder.CreateTorus('pad-ring', { diameter: 8, thickness: 0.15, tessellation: 32 }, this.scene);
    ring.position.set(0, 0.06, 0);
    ring.rotation.x = Math.PI / 2;
    ring.parent = p;
    ring.material = cy;

    // buildings
    const towerSpots: InstSpot[] = [
      { x: -24, z: -24 }, { x: 24, z: -24 },
      { x: -24, z: 24 }, { x: 24, z: 24 },
    ];
    for (const s of towerSpots) {
      this.box(p, 10, 22, 10, s.x, 11, s.z, steel);
      const shell = this.box(p, 10.4, 23, 10.4, s.x, 11.5, s.z, dark);
      this.block(shell);
      // window strips (emissive)
      for (let i = 0; i < 4; i++) {
        this.box(p, 6, 0.4, 0.2, s.x, 4 + i * 4, s.z - 5, cy);
        this.box(p, 6, 0.4, 0.2, s.x, 4 + i * 4, s.z + 5, cy);
      }
      // rooftop antenna
      this.cyl(p, 0.3, 4, s.x, 25, s.z, cy, 6);
    }

    // neon door on a building
    this.buildNeonDoor(p, -24, 0, -19, cy);

    // holographic terminal
    this.buildTerminal(p, 6, 0, 4, cy, pu, 'NEXUS//TERMINAL');

    // corridor leading north
    this.buildCorridor(p, 0, -32, Math.PI / 2, gn);

    // security cameras row
    const cam = this.buildCameraModel(p, PALETTE.danger);
    this.instanced(cam, [
      { x: -10, z: 0, y: 4, ry: 1.2 },
      { x: -4, z: 0, y: 4, ry: 1.4 },
      { x: 2, z: 0, y: 4, ry: -1.4 },
      { x: 8, z: 0, y: 4, ry: -1.2 },
      { x: -12, z: 8, y: 4, ry: 0.6 },
      { x: 12, z: 8, y: 4, ry: -0.6 },
    ], p);

    // barriers
    const barrier = this.box(p, 3, 1, 0.3, 0, 0.5, 0, steel);
    this.instanced(barrier, [
      { x: -10, z: 14 }, { x: -5, z: 14 }, { x: 0, z: 14 },
      { x: 5, z: 14 }, { x: 10, z: 14 },
    ], p);

    // ---- interactables ----
    const gate = this.box(p, 3, 4, 0.3, 6, 2, -5, steel);
    let gateOpen = false;
    this.registerInteractable({
      id: 'gate',
      label: 'Security Gate',
      position: new Vector3(6, 2, -5),
      radius: 3.5,
      onInteract: () => {
        gateOpen = !gateOpen;
        gate.setEnabled(!gateOpen);
        return gateOpen ? 'SECURITY GATE OPEN' : 'SECURITY GATE CLOSED';
      },
    });

    this.box(p, 3.4, 2, 0.25, -9, 1, -8, this.assets.dark());
    this.box(p, 3, 1.5, 0.12, -9, 1.6, -8, this.assets.effect(PALETTE.green));
    this.registerInteractable({
      id: 'terminal',
      label: 'Terminal',
      position: new Vector3(-9, 2, -8),
      radius: 3.5,
      onInteract: () => 'TERMINAL // ACCESS GRANTED',
    });

    const shard = MeshBuilder.CreateSphere('shard', { diameter: 0.6 }, this.scene);
    shard.position.set(-6, 2, 6);
    shard.parent = p;
    shard.material = this.assets.effect(PALETTE.green);
    this.registerAnimator((t) => {
      if (!shard.isEnabled()) return;
      shard.position.y = 2 + Math.sin(t * 2) * 0.3;
      shard.rotation.y = t * 2;
    });
    this.registerInteractable({
      id: 'shard',
      label: 'Data Shard',
      position: new Vector3(-6, 2, 6),
      radius: 3,
      onInteract: () => {
        shard.setEnabled(false);
        return 'DATA SHARD COLLECTED // +25 ENERGY';
      },
    });

    this.emitter(new Vector3(6, 1, 4), PALETTE.cyan, 14);
    this.emitter(new Vector3(0, 1, -24), PALETTE.purple, 10);
  }

  private buildLab(p: TransformNode): void {
    const dark = this.assets.dark();
    const steel = this.assets.steel();
    const gn = this.assets.effect(PALETTE.green);
    const cy = this.assets.effect(PALETTE.cyan);
    const glass = this.assets.glass(PALETTE.green, 0.3);

    // floor + surrounding walls
    const floor = MeshBuilder.CreateGround('lab-floor', { width: 40, height: 40 }, this.scene);
    floor.parent = p;
    floor.material = dark;
    this.solid(floor);

    const wallMat = dark;
    this.solid(this.box(p, 42, 8, 1, 0, 4, -20, wallMat));
    this.solid(this.box(p, 42, 8, 1, 0, 4, 20, wallMat));
    this.solid(this.box(p, 1, 8, 42, -20, 4, 0, wallMat));
    this.solid(this.box(p, 1, 8, 42, 20, 4, 0, wallMat));

    // energy generators row
    for (let i = 0; i < 3; i++) {
      const x = -8 + i * 8;
      this.box(p, 4, 2.5, 4, x, 1.25, -10, steel);
      const core = this.cyl(p, 1, 2.2, x, 2.6, -10, gn, 8);
      this.registerAnimator((t) => {
        const s = 1 + Math.sin(t * 2 + i) * 0.18;
        core.scaling.set(s, 1, s);
      });
    }

    // containment tanks (glass/emissive)
    for (const s of [{ x: -6, z: 8 }, { x: 6, z: 8 }]) {
      this.cyl(p, 3, 7, s.x, 3.5, s.z, glass, 12);
      this.cyl(p, 0.8, 5, s.x, 3.5, s.z, gn, 8);
    }

    // terminal
    this.buildTerminal(p, 0, 0, 14, gn, cy, 'BIOLAB//SUBSYSTEM');

    // cables (thin emissive tubes)
    this.box(p, 12, 0.15, 0.15, 0, 6, -6, gn);
    this.box(p, 0.15, 0.15, 12, -12, 6, 0, cy);

    this.emitter(new Vector3(0, 1, -10), PALETTE.green, 16);
  }

  private buildFactory(p: TransformNode): void {
    const steel = this.assets.steel();
    const dark = this.assets.dark();
    const danger = this.assets.effect(PALETTE.danger);
    const cy = this.assets.effect(PALETTE.cyan);

    const floor = MeshBuilder.CreateGround('factory-floor', { width: 60, height: 60 }, this.scene);
    floor.parent = p;
    floor.material = dark;
    this.solid(floor);

    // metal platforms
    this.solid(this.box(p, 20, 0.6, 12, 0, 0.3, 0, steel));
    this.solid(this.box(p, 8, 0.6, 6, -16, 2.3, 0, steel));
    this.solid(this.box(p, 8, 0.6, 6, 16, 2.3, 0, steel));

    // converyor strip
    const belt = this.box(p, 16, 0.3, 3, 0, 1.4, 10, steel);
    const marker = this.box(p, 2, 0.12, 2, 0, 1.6, 10, cy);
    this.registerAnimator((t) => {
      marker.position.x = ((t * 3) % 12) - 6;
    });
    void belt;

    // spinning fans
    for (const s of [{ x: -12, z: -8 }, { x: 12, z: -8 }]) {
      const hub = this.cyl(p, 0.5, 0.5, s.x, 3, s.z, cy, 8);
      const blade1 = this.box(p, 4, 0.2, 0.4, s.x, 3, s.z, steel);
      const blade2 = this.box(p, 0.4, 0.2, 4, s.x, 3, s.z, steel);
      const pivot = new TransformNode(`fan-${s.x}`, this.scene);
      pivot.parent = p;
      pivot.position.set(s.x, 3, s.z);
      hub.parent = pivot;
      blade1.parent = pivot;
      blade2.parent = pivot;
      this.registerAnimator((t) => {
        pivot.rotation.y = t * 6;
      });
    }

    // warning pylons
    for (const s of [{ x: -18, z: 14 }, { x: 18, z: 14 }, { x: -18, z: -14 }, { x: 18, z: -14 }]) {
      this.cyl(p, 0.8, 6, s.x, 3, s.z, danger, 8);
      this.emitter(new Vector3(s.x, 5, s.z), PALETTE.danger, 8, 60);
    }

    this.buildTerminal(p, 0, 0, -12, danger, cy, 'FACTORY//CONTROL');
  }

  private buildArena(p: TransformNode): void {
    const steel = this.assets.steel();
    const dark = this.assets.dark();
    const danger = this.assets.effect(PALETTE.danger);
    const pink = this.assets.effect(PALETTE.pink);

    // circular arena floor
    const floor = MeshBuilder.CreateCylinder('arena-floor', { diameter: 60, height: 0.4, tessellation: 48 }, this.scene);
    floor.position.y = 0.2;
    floor.parent = p;
    floor.material = dark;
    this.solid(floor);

    // danger ring
    const ring = MeshBuilder.CreateTorus('arena-ring', { diameter: 40, thickness: 0.3, tessellation: 48 }, this.scene);
    ring.position.y = 0.5;
    ring.rotation.x = Math.PI / 2;
    ring.parent = p;
    ring.material = danger;

    // perimeter pylons
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      this.solid(this.cyl(p, 0.8, 8, Math.cos(a) * 26, 4, Math.sin(a) * 26, pink, 8));
    }

    // cover blocks (instanced)
    const cover = this.box(p, 4, 3, 4, 0, 1.5, 0, steel);
    this.instanced(cover, [
      { x: -10, z: -6, ry: 0.5 },
      { x: 10, z: -6, ry: -0.5 },
      { x: 0, z: 6 },
      { x: -10, z: 10 },
      { x: 10, z: 10 },
    ], p, true);

    // barrier ring segments
    const barrier = this.box(p, 4, 1.2, 0.4, 0, 0.6, 0, steel);
    const spots: InstSpot[] = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      spots.push({ x: Math.cos(a) * 28, z: Math.sin(a) * 28, ry: a });
    }
    this.instanced(barrier, spots, p, true);

    this.emitter(new Vector3(0, 1, 0), PALETTE.pink, 18, 200);
  }

  private buildDigital(p: TransformNode): void {
    const dark = this.assets.dark();
    const pu = this.assets.effect(PALETTE.purple);
    const cy = this.assets.effect(PALETTE.cyan);

    // grid floor (emissive rings)
    const floor = MeshBuilder.CreateGround('digital-floor', { width: 70, height: 70 }, this.scene);
    floor.parent = p;
    floor.material = dark;
    this.solid(floor);
    for (let i = 0; i < 5; i++) {
      const ring = MeshBuilder.CreateTorus(`dgrid-${i}`, { diameter: 6 + i * 7, thickness: 0.1, tessellation: 40 }, this.scene);
      ring.position.y = 0.05;
      ring.rotation.x = Math.PI / 2;
      ring.parent = p;
      ring.material = i % 2 === 0 ? pu : cy;
    }

    // floating data panels
    const panel = this.box(p, 2, 1.2, 0.2, 0, 3, 0, pu);
    const panels = this.instanced(panel, [
      { x: -8, y: 3, z: -4 },
      { x: 8, y: 3, z: -4 },
      { x: -4, y: 4, z: 6 },
      { x: 4, y: 4, z: 6 },
    ], p);
    panels.forEach((pl, i) => {
      this.registerAnimator((t) => {
        pl.position.y = 3 + Math.sin(t + i * 1.5) * 0.4;
        pl.rotation.y = t * 0.4 + i;
      });
    });

    // NEXUS CORE (central octahedron)
    const core = MeshBuilder.CreatePolyhedron('core', { type: 1, size: 3 }, this.scene);
    core.position.y = 4;
    core.parent = p;
    core.material = this.assets.effect(PALETTE.purple);

    // orbiting satellites
    const sat = this.box(p, 0.6, 0.6, 0.6, 0, 0, 0, this.assets.effect(PALETTE.cyan));
    const sats = [sat.createInstance('sat0'), sat.createInstance('sat1'), sat.createInstance('sat2')];
    sats.forEach((s, i) => {
      s.parent = p;
      this.registerAnimator((t) => {
        const a = t * 1.4 + i * ((Math.PI * 2) / 3);
        s.position.set(Math.cos(a) * 6, 4 + Math.sin(t * 2 + i) * 0.6, Math.sin(a) * 6);
      });
    });

    this.buildTerminal(p, 0, 0, 12, pu, cy, 'NEXUS//CORE-LINK');
    this.emitter(new Vector3(0, 2, 0), PALETTE.purple, 16, 160);
  }

  // ---------------------------------------------------------------- props

  private buildNeonDoor(parent: TransformNode, bx: number, by: number, bz: number, neon: unknown): void {
    const frameMat = this.assets.dark();
    const panelMat = this.assets.steel();
    // lintel neon
    this.box(parent, 6, 0.3, 0.4, bx, by + 4.6, bz, neon);
    // frame posts
    this.box(parent, 0.4, 4.6, 0.4, bx - 2.6, by + 2.3, bz, frameMat);
    this.box(parent, 0.4, 4.6, 0.4, bx + 2.6, by + 2.3, bz, frameMat);
    // two sliding door panels
    const doorL = this.box(parent, 2.4, 4.4, 0.25, bx - 1.2, by + 2.2, bz, panelMat);
    const doorR = this.box(parent, 2.4, 4.4, 0.25, bx + 1.2, by + 2.2, bz, panelMat);
    this.registerAnimator((t) => {
      const o = (Math.sin(t * 0.8) + 1) / 2; // 0..1
      doorL.position.x = bx - 1.2 - o * 2.2;
      doorR.position.x = bx + 1.2 + o * 2.2;
    });
  }

  private buildTerminal(parent: TransformNode, x: number, y: number, z: number, accent: unknown, textColor: unknown, label: string): void {
    const stand = this.box(parent, 2.4, 1.4, 0.4, x, y + 0.7, z, this.assets.steel());
    const screen = this.box(parent, 2.0, 1.1, 0.1, x, y + 1.9, z, this.assets.dark());
    const gl = this.box(parent, 1.8, 0.9, 0.06, x, y + 1.9, z, accent);
    // holographic emissive panel (floats above)
    const holo = this.box(parent, 1.6, 1.0, 0.06, x, y + 3.2, z, accent);
    const baseY = y + 3.2;
    this.registerAnimator((t) => {
      holo.position.y = baseY + Math.sin(t * 1.6) * 0.12;
    });
    void stand;
    void screen;
    void gl;
    void textColor;
    void label;
  }

  private buildCameraModel(parent: TransformNode, lensColor: Color3): Mesh {
    // camera body (Box). Instances are created from this source by callers.
    const body = MeshBuilder.CreateBox('camera-body', { width: 0.8, height: 0.5, depth: 0.5 }, this.scene);
    body.parent = parent;
    body.material = this.assets.steel();
    const eye = MeshBuilder.CreateSphere('camera-eye', { diameter: 0.28 }, this.scene);
    eye.position.y = -0.15;
    eye.parent = body;
    const eyeMat = this.assets.effect(lensColor);
    eye.material = eyeMat;
    this.registerAnimator((t) => {
      const on = Math.sin(t * 3) > 0.2;
      eyeMat.emissiveColor.set(on ? 1 : 0.05, on ? 0.12 : 0.02, on ? 0.12 : 0.02);
    });
    return body;
  }

  private buildCorridor(parent: TransformNode, x: number, z: number, rotY: number, accent: unknown): void {
    const steel = this.assets.steel();
    const dark = this.assets.dark();
    const c = new TransformNode('corridor', this.scene);
    c.parent = parent;
    c.position.set(x, 0, z);
    c.rotation.y = rotY;

    this.box(c, 6, 0.6, 28, 0, 0.3, 0, dark);
    this.block(this.box(c, 0.5, 5, 28, -3, 2.5, 0, steel));
    this.block(this.box(c, 0.5, 5, 28, 3, 2.5, 0, steel));
    this.box(c, 7, 0.5, 28, 0, 5.2, 0, dark);
    for (let i = 0; i < 6; i++) {
      this.box(c, 0.2, 0.4, 2, -1.2, 4, -11 + i * 4.5, accent);
      this.box(c, 0.2, 0.4, 2, 1.2, 4, -11 + i * 4.5, accent);
    }
  }
}
