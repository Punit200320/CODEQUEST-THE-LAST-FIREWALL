import { Color3, Mesh, MeshBuilder, Scene, StandardMaterial, TransformNode, Vector3 } from '@babylonjs/core';

export type PickupKind = 'ammo' | 'health';

interface Pickup {
  pos: Vector3;
  kind: PickupKind;
  active: boolean;
  mesh: Mesh;
}

const COVER = [
  [-12, 6], [12, 6], [-12, -6], [12, -6], [0, 14], [0, -14],
];
const GENERATORS = [
  [-8, -8], [8, 8], [-8, 8], [8, -8],
];
const PLATFORMS = [
  [0, 9], [9, 0], [-9, 0],
];

/**
 * BossArena — the futuristic NEXUS laboratory arena: floor, cover barriers,
 * energy generators, elevated platforms, emergency lights, a central AI core
 * terminal, and floating ammo/health pickups. Compact and reusable.
 */
export class BossArena {
  readonly pickups: Pickup[] = [];
  readonly center = Vector3.Zero();
  readonly radius = 38;

  private readonly container: TransformNode;
  private readonly lights: StandardMaterial[] = [];
  private readonly scene: Scene;
  private coreMat: StandardMaterial | null = null;
  private time = 0;

  constructor(scene: Scene) {
    this.scene = scene;
    this.container = new TransformNode('nexus-arena', scene);

    const floorMat = new StandardMaterial('arena-floor', scene);
    floorMat.diffuseColor = new Color3(0.06, 0.08, 0.12);
    floorMat.specularColor = new Color3(0.2, 0.25, 0.3);
    const floor = MeshBuilder.CreateDisc('arena-floor-mesh', { radius: this.radius, tessellation: 64 }, scene);
    floor.rotation.x = Math.PI / 2;
    floor.material = floorMat;
    floor.parent = this.container;

    // Outer containment wall ring.
    const wallMat = new StandardMaterial('arena-wall', scene);
    wallMat.diffuseColor = new Color3(0.12, 0.16, 0.22);
    wallMat.emissiveColor = new Color3(0.01, 0.02, 0.04);
    const n = 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const x = Math.cos(a) * this.radius;
      const z = Math.sin(a) * this.radius;
      const wall = MeshBuilder.CreateBox('arena-wall-mesh', { width: 6, height: 6, depth: 2 }, scene);
      wall.position.set(x, 3, z);
      wall.rotation.y = -a - Math.PI / 2;
      wall.material = wallMat;
      wall.parent = this.container;
    }

    // Cover barriers.
    const coverMat = new StandardMaterial('arena-cover', scene);
    coverMat.diffuseColor = new Color3(0.2, 0.28, 0.34);
    coverMat.emissiveColor = new Color3(0.01, 0.02, 0.03);
    for (const [x, z] of COVER) {
      const c = MeshBuilder.CreateBox('arena-cover-mesh', { width: 4, height: 3, depth: 1.4 }, scene);
      c.position.set(x, 1.5, z);
      c.material = coverMat;
      c.parent = this.container;
    }

    // Energy generators.
    const genMat = new StandardMaterial('arena-gen', scene);
    genMat.diffuseColor = new Color3(0.1, 0.12, 0.16);
    genMat.emissiveColor = new Color3(0.1, 0.6, 1);
    for (const [x, z] of GENERATORS) {
      const g = MeshBuilder.CreateCylinder('arena-gen-mesh', { diameter: 2, height: 2.4, tessellation: 8 }, scene);
      g.position.set(x, 1.2, z);
      g.material = genMat;
      g.parent = this.container;
    }

    // Elevated platforms (low steps).
    const platMat = new StandardMaterial('arena-plat', scene);
    platMat.diffuseColor = new Color3(0.16, 0.2, 0.26);
    for (const [x, z] of PLATFORMS) {
      const p = MeshBuilder.CreateBox('arena-plat-mesh', { width: 6, height: 1.2, depth: 6 }, scene);
      p.position.set(x, 0.6, z);
      p.material = platMat;
      p.parent = this.container;
    }

    // Emergency light posts (flicker in update).
    const lightMat = new StandardMaterial('arena-light', scene);
    lightMat.emissiveColor = new Color3(1, 0.25, 0.1);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.5;
      const x = Math.cos(a) * (this.radius - 4);
      const z = Math.sin(a) * (this.radius - 4);
      const post = MeshBuilder.CreateBox('arena-light-post', { width: 0.4, height: 4, depth: 0.4 }, scene);
      post.position.set(x, 2, z);
      post.material = floorMat;
      post.parent = this.container;
      const bulb = MeshBuilder.CreateSphere('arena-light-bulb', { diameter: 0.8 }, scene);
      bulb.position.set(x, 4.2, z);
      bulb.material = lightMat;
      bulb.parent = this.container;
      this.lights.push(lightMat);
    }

    // Central AI core terminal.
    const termBase = MeshBuilder.CreateCylinder('arena-termin', { diameter: 4, height: 1.4, tessellation: 20 }, scene);
    termBase.position.y = 0.7;
    termBase.material = coverMat;
    termBase.parent = this.container;
    const coreMat = new StandardMaterial('arena-core', scene);
    coreMat.emissiveColor = new Color3(0, 0.8, 1);
    this.coreMat = coreMat;
    const core = MeshBuilder.CreateSphere('arena-core-sphere', { diameter: 1.4 }, scene);
    core.position.y = 1.6;
    core.material = coreMat;
    core.parent = this.container;

    // ---- Visual-only neon accents (kept separate from gameplay collision) ----
    const neonCyan = new StandardMaterial('arena-neon-cyan', scene);
    neonCyan.emissiveColor = new Color3(0, 0.898, 1);
    neonCyan.disableLighting = true;
    const neonPink = new StandardMaterial('arena-neon-pink', scene);
    neonPink.emissiveColor = new Color3(1, 0, 0.498);
    neonPink.disableLighting = true;

    // Radial neon floor ring.
    const RING = 24;
    const N = 72;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const bar = MeshBuilder.CreateBox('arena-neon-bar', { width: 0.18, height: 0.04, depth: 2.2 }, scene);
      bar.position.set(Math.cos(a) * RING, 0.03, Math.sin(a) * RING);
      bar.rotation.y = -a - Math.PI / 2;
      bar.material = i % 3 === 0 ? neonPink : neonCyan;
      bar.parent = this.container;
    }
    // Inner glowing floor disc under the core.
    const glowDisc = MeshBuilder.CreateDisc('arena-neon-disc', { radius: 7, tessellation: 48 }, scene);
    glowDisc.rotation.x = Math.PI / 2;
    glowDisc.position.y = 0.02;
    glowDisc.material = neonCyan;
    glowDisc.parent = this.container;

    // Floating pickups.
    this.addPickup(new Vector3(-6, 2, 12), 'ammo', new Color3(0.2, 1, 0.4));
    this.addPickup(new Vector3(6, 2, -12), 'ammo', new Color3(0.2, 1, 0.4));
    this.addPickup(new Vector3(14, 2, 4), 'ammo', new Color3(0.2, 1, 0.4));
    this.addPickup(new Vector3(0, 2, 16), 'health', new Color3(1, 0.3, 0.3));
    this.addPickup(new Vector3(-14, 2, -8), 'health', new Color3(1, 0.3, 0.3));
  }

  private addPickup(pos: Vector3, kind: PickupKind, color: Color3): void {
    const mat = new StandardMaterial('pickup', this.scene);
    mat.emissiveColor = color;
    mat.disableLighting = true;
    const m = MeshBuilder.CreateBox('pickup-mesh', { width: 0.8, height: 0.8, depth: 0.8 }, this.scene);
    m.position.copyFrom(pos);
    m.material = mat;
    m.parent = this.container;
    this.pickups.push({ pos, kind, active: true, mesh: m });
  }

  update(dt: number, playerPos: Vector3, onPickup: (kind: PickupKind) => void): void {
    this.time += dt;
    // Emergency lights flicker.
    const flicker = Math.random() < 0.06 ? 0.25 : 1;
    for (const mat of this.lights) {
      mat.emissiveColor.set(1 * flicker, 0.25 * flicker, 0.1 * flicker);
    }
    for (const p of this.pickups) {
      p.mesh.rotation.y += dt * 2;
      p.mesh.position.y = p.pos.y + Math.sin(this.time * 3) * 0.3;
      if (!p.active) {
        p.mesh.setEnabled(false);
        continue;
      }
      const d = new Vector3(playerPos.x - p.pos.x, 0, playerPos.z - p.pos.z).length();
      if (d < 2.2) {
        p.active = false;
        p.mesh.setEnabled(false);
        onPickup(p.kind);
      }
    }
  }

  /** Recolor the central AI core (e.g. green on Restore, purple on Control). */
  setCoreColor(color: Color3): void {
    if (this.coreMat) this.coreMat.emissiveColor = color;
  }

  dispose(): void {
    this.container.dispose();
  }
}
