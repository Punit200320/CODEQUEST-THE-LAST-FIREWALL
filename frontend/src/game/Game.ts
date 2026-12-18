import {
  Color3,
  Color4,
  Engine,
  HemisphericLight,
  MeshBuilder,
  Scene,
  StandardMaterial,
  UniversalCamera,
  Vector3,
} from '@babylonjs/core';

/**
 * Game — owns the Babylon engine + scene lifecycle.
 *
 * Phase 0 scaffold: creates a minimal 3D scene with ground, lighting,
 * a universal camera, and a placeholder player mesh.
 */
export class Game {
  readonly engine: Engine;
  readonly scene: Scene;
  private disposed = false;

  constructor(container: HTMLCanvasElement) {
    // Conservative defaults for integrated Radeon graphics.
    this.engine = new Engine(container, true, {
      adaptToDeviceRatio: true,
      powerPreference: 'low-power',
    });

    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(0.02, 0.03, 0.06, 1);

    this.buildLighting();
    this.buildWorld();
    this.buildCamera(container);
    this.buildPlayer();

    this.engine.runRenderLoop(() => {
      if (!this.disposed) {
        this.scene.render();
      }
    });
  }

  private buildLighting(): void {
    const hemi = new HemisphericLight('mainLight', new Vector3(0, 1, 0), this.scene);
    hemi.intensity = 0.9;
    hemi.diffuse = new Color3(0.2, 0.8, 1);
    hemi.specular = new Color3(0, 0.5, 0.6);
  }

  private buildWorld(): void {
    // Grid floor.
    const ground = MeshBuilder.CreateGround('ground', { width: 100, height: 100 }, this.scene);
    const groundMat = new StandardMaterial('groundMat', this.scene);
    groundMat.diffuseColor = new Color3(0.04, 0.06, 0.1);
    groundMat.specularColor = new Color3(0, 0, 0);
    ground.material = groundMat;

    // A few neon "building" placeholder boxes to give spatial reference.
    const wallMat = new StandardMaterial('wallMat', this.scene);
    wallMat.diffuseColor = new Color3(0.08, 0.1, 0.18);
    wallMat.emissiveColor = new Color3(0.03, 0.12, 0.2);

    const offsets: [number, number, number][] = [
      [0, 0, -8],
      [8, 0, 0],
      [-8, 0, 4],
      [4, 0, 10],
    ];
    for (const [x, _y, z] of offsets) {
      const box = MeshBuilder.CreateBox('wall', { width: 2, height: 4, depth: 2 }, this.scene);
      box.position = new Vector3(x, 2, z);
      box.material = wallMat;
    }
  }

  private buildCamera(container: HTMLCanvasElement): void {
    const camera = new UniversalCamera(
      'camera',
      new Vector3(0, 10, -14),
      this.scene,
    );
    camera.setTarget(new Vector3(0, 1, 0));
    camera.minZ = 0.1;
    camera.maxZ = 500;
    camera.speed = 0.4;

    // Basic pointer look for navigation with left mouse button.
    camera.inputs.addMouseWheel();
    camera.detachControl();
    camera.attachControl(container, true);
  }

  private buildPlayer(): void {
    const player = MeshBuilder.CreateSphere('player', { diameter: 1 }, this.scene);
    player.position = new Vector3(0, 0.5, 0);
    const mat = new StandardMaterial('playerMat', this.scene);
    mat.diffuseColor = new Color3(0.1, 0.8, 0.9);
    mat.emissiveColor = new Color3(0.05, 0.5, 0.6);
    player.material = mat;
  }

  dispose(): void {
    this.disposed = true;
    this.engine.stopRenderLoop();
    this.scene.dispose();
    this.engine.dispose();
  }
}
