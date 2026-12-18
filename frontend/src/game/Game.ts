import { Color3, Color4, Engine, MeshBuilder, Scene, Vector3 } from '@babylonjs/core';
import { AssetManager } from './AssetManager';
import { CameraManager, CameraMode } from './CameraManager';
import { CombatSystem } from './CombatSystem';
import { EnvironmentManager } from './EnvironmentManager';
import { InputManager } from './InputManager';
import { PALETTE } from './Palette';
import { PlayerController } from './PlayerController';
import { getQualitySettings } from './QualitySettings';
import { LevelManager } from './story/LevelManager';
import type { EndingKind } from './story/LevelManager';
import type { GraphicsLevel } from './QualitySettings';
import type { ZoneName } from './EnvironmentManager';

/**
 * Game — owns the Babylon engine/scene and wires the environment, the player
 * controller, the camera manager, the combat system, and the story director.
 */
export class Game {
  readonly engine: Engine;
  readonly scene: Scene;
  readonly environment: EnvironmentManager;
  readonly player: PlayerController;
  readonly combat: CombatSystem;
  readonly story: LevelManager;

  private readonly cameraMgr: CameraManager;
  private readonly input: InputManager;
  private level: GraphicsLevel = 'high';
  private disposed = false;
  private deathHandled = false;
  private fpsTimer?: ReturnType<typeof setInterval>;

  constructor(container: HTMLCanvasElement) {
    this.engine = new Engine(container, true, {
      adaptToDeviceRatio: true,
      powerPreference: 'low-power',
    });

    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(PALETTE.bg.r, PALETTE.bg.g, PALETTE.bg.b, 1);
    this.scene.collisionsEnabled = true;

    const assets = new AssetManager(this.scene);
    this.input = new InputManager(container);

    this.environment = new EnvironmentManager(this.scene, assets, getQualitySettings(this.level));
    this.environment.loadZone('campus');

    const spawn = this.environment.getSpawn();
    this.player = new PlayerController(this.scene, this.input, this.environment, spawn);
    this.player.setCheckpoint(spawn.clone());

    this.cameraMgr = new CameraManager(this.scene, container, this.player.root, this.input);

    this.combat = new CombatSystem(this.scene, this.input, this.player, this.cameraMgr, this.environment);
    this.player.combatManaged = true;

    this.story = new LevelManager({
      applyZone: (zone) => this.goToZone(zone),
      onMissionComplete: () => {},
      onFailure: () => {},
      onGlitch: () => window.dispatchEvent(new CustomEvent('codequest:glitch')),
      onCapture: () => {
        this.player.stripEquipment();
        this.combat.stripWeapons();
      },
      onWorldState: (ending) => {
        const color =
          ending === 'true_hero'
            ? new Color3(0, 1, 0.5)
            : ending === 'new_villain'
              ? new Color3(0.6, 0.3, 1)
              : new Color3(1, 0.2, 0.2);
        this.combat.setArenaCoreColor(color);
      },
    });
    this.story.startNewGame();

    // Dev hook: ?chapter=N jumps to a chapter (useful for demos/testing the boss).
    const q = new URLSearchParams(window.location.search).get('chapter');
    if (q) {
      const idx = Math.max(0, Math.min(6, parseInt(q, 10) || 0));
      this.story.forceChapter(idx);
    }
    // Dev hook: ?ending= forces an ending screen. Final endings -> phase 'final'.
    const endQ = new URLSearchParams(window.location.search).get('ending');
    if (endQ) {
      const FINAL_ENDINGS = new Set([
        'restore', 'destroy', 'control',
        'true_hero', 'cost_of_victory', 'rise_of_kaal', 'fallen_hero', 'new_villain',
      ]);
      this.story.phase = FINAL_ENDINGS.has(endQ) ? 'final' : 'complete';
      this.story.ending = endQ as EndingKind;
    }
    // Dev hook: ?decision=restore|destroy|control starts that decision mission.
    const decQ = new URLSearchParams(window.location.search).get('decision');
    if (decQ === 'restore' || decQ === 'destroy' || decQ === 'control') {
      this.story.decideFinal(decQ);
    }
    this.combat.onBossDefeated = () => this.story.flags.set('scripted_5_boss');

    // Aim from the active camera's yaw.
    this.player.aimDirProvider = () => {
      const alpha = this.cameraMgr.camera.alpha;
      return new Vector3(-Math.sin(alpha), 0, -Math.cos(alpha)).normalize();
    };

    // Dev hooks: ?fps=1 shows a live FPS counter; ?testglb=1 loads a real GLB
    // to verify the loader pipeline end-to-end.
    const dev = new URLSearchParams(window.location.search);
    if (dev.get('fps') === '1') {
      this.startFpsCounter();
    }
    if (dev.get('testglb') === '1') {
      assets.loadGLB('/assets/models/test/DamagedHelmet.glb').then((meshes) => {
        if (meshes && meshes.length) {
          const model = meshes[0];
          model.position.set(0, 1.6, 6);
          model.scaling.scaleInPlace(2.2);
          console.log(`[codequest] testglb loaded ${meshes.length} root mesh(es) + ${model.getChildMeshes().length} children`);
        } else {
          console.warn('[codequest] testglb returned null (fallback path active)');
        }
      });
    }

    // Replace the capsule's visible body with the Xbot humanoid (keeps the
    // capsule's ellipsoid collision). Falls back to the capsule if load fails.
    this.loadPlayerModel(assets);

    this.engine.runRenderLoop(() => {
      if (this.disposed) return;
      const dt = this.engine.getDeltaTime() / 1000;
      this.tick(dt);
    });
  }

  /** Live FPS badge (dev tool). Real measured engine framerate. */
  private startFpsCounter(): void {
    const el = document.createElement('div');
    el.id = 'codequest-fps';
    el.style.cssText =
      'position:fixed;bottom:8px;right:10px;z-index:60;' +
      'font:12px/1 "Courier New",monospace;color:#00e5ff;' +
      'background:rgba(0,0,0,.55);padding:2px 8px;border:1px solid rgba(0,229,255,.4);border-radius:4px;';
    document.body.appendChild(el);
    this.fpsTimer = setInterval(() => {
      el.textContent = `FPS ${this.engine.getFps().toFixed(0)}`;
    }, 500);
  }

  /**
   * Load the Xbot humanoid as the visible player body. The gameplay capsule is
   * kept (invisible) as the transform + ellipsoid collision root. The model is
   * scaled to ~1.8u, parented to the root, and its first available animation
   * group (idle/run) is played. A visible procedural rifle is attached to the
   * right side. Everything is optional: if the GLB fails to load, the capsule
   * remains (gameplay is unaffected).
   */
  private loadPlayerModel(assets: AssetManager): void {
    assets.loadGLB('/assets/models/characters/Xbot.glb').then((meshes) => {
      if (!meshes || !meshes.length) return;
      const model = meshes[0];
      const root = this.player.root;

      // Hide the capsule + procedural sub-meshes (keep for collision/transform).
      root.getChildMeshes(true).forEach((m) => {
        m.isVisible = false;
        m.isPickable = false;
      });

      // Scale to target height.
      const bb = model.getHierarchyBoundingVectors(true);
      const height = Math.max((bb.max.y - bb.min.y), 0.001);
      const s = 1.8 / height;
      model.scaling.set(s, s, s);
      // Drop the model so its feet sit at the capsule's base (ground), not the
      // capsule center: the root capsule is 1.8 tall, so its bottom is -0.9.
      model.position.set(0, -bb.min.y * s - 0.9, 0);
      model.parent = root;
      model.alwaysSelectAsActiveMesh = true;

      const groups = assets.getLoadedAnimationGroups('/assets/models/characters/Xbot.glb');
      console.log(`[codequest] Xbot rendered (${groups.length} animation groups)`);
      if (groups.length) {
        const idle = groups.find((g) => /idle/i.test(g.name)) || groups[0];
        idle.play(true);
      }

      // Visible procedural rifle attached near the right hand.
      const gun = MeshBuilder.CreateBox('aryan-rifle', { width: 0.12, height: 0.14, depth: 0.9 }, this.scene);
      gun.material = assets.steel();
      gun.position.set(0.3, 1.15, 0.15);
      gun.rotation.x = -0.35;
      gun.parent = model;
      const barrel = MeshBuilder.CreateBox('aryan-rifle-barrel', { width: 0.07, height: 0.07, depth: 1.1 }, this.scene);
      barrel.material = assets.effect(new Color3(0, 0.898, 1));
      barrel.position.set(0.3, 1.15, 0.72);
      barrel.parent = model;
      const mag = MeshBuilder.CreateBox('aryan-rifle-mag', { width: 0.09, height: 0.3, depth: 0.16 }, this.scene);
      mag.material = assets.steel();
      mag.position.set(0.3, 0.98, 0.18);
      mag.parent = model;
    });
  }

  private tick(dt: number): void {
    this.input.update();

    if (!this.input.paused) {
      this.environment.cameraYaw = this.cameraMgr.camera.alpha;
      this.cameraMgr.setPlayerYaw(this.player.getFacingYaw());
      this.player.update(dt);
      this.combat.update(dt);
      this.cameraMgr.update(dt);
      this.story.update(dt, {
        playerPos: this.player.root.position,
        aliveEnemies: this.combat.enemies.alive.length,
        zone: this.environment.getZoneName(),
      });
      // Boss encounter is the Chapter 5 (index 4) content.
      this.combat.bossEnabled = this.story.currentChapter === 4;

      // Defeat → retry via checkpoint restoration.
      if (this.player.stats.health <= 0 && !this.deathHandled) {
        this.deathHandled = true;
        window.setTimeout(() => {
          this.player.respawnAtCheckpoint();
          this.cameraMgr.reset();
          this.deathHandled = false;
        }, 1600);
      } else if (this.player.stats.health > 0) {
        this.deathHandled = false;
      }
    }

    this.scene.render();
  }

  /** Scene transition: switch the environment zone and teleport the player. */
  private goToZone(zone: ZoneName): void {
    this.environment.setZone(zone);
    const spawn = this.environment.getSpawn();
    this.player.root.position.copyFrom(spawn);
    this.player.setCheckpoint(spawn.clone());
    this.cameraMgr.reset();
  }

  setQuality(level: GraphicsLevel): void {
    this.level = level;
    this.environment.applyQuality(getQualitySettings(level));
  }

  cycleZone(): string {
    const zone = this.environment.nextZone();
    const spawn = this.environment.getSpawn();
    this.player.root.position.copyFrom(spawn);
    this.player.setCheckpoint(spawn.clone());
    return zone;
  }

  cycleCamera(): CameraMode {
    this.cameraMgr.cycleMode();
    return this.cameraMgr.mode;
  }

  get isPaused(): boolean {
    return this.input.paused;
  }

  lockPointer(): void {
    this.input.requestPointerLock();
  }

  setPaused(p: boolean): void {
    this.input.paused = p;
  }

  restartStory(): void {
    this.deathHandled = false;
    this.story.startNewGame();
  }

  dispose(): void {
    this.disposed = true;
    if (this.fpsTimer) clearInterval(this.fpsTimer);
    this.engine.stopRenderLoop();
    this.player.dispose();
    this.environment.dispose();
    this.cameraMgr.camera.dispose();
    this.scene.dispose();
    this.engine.dispose();
  }
}
