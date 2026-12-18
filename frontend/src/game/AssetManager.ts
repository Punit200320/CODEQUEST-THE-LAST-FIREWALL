import { AbstractMesh, AnimationGroup, Color3, DynamicTexture, Scene, SceneLoader, StandardMaterial, Texture } from '@babylonjs/core';
import '@babylonjs/loaders'; // registers the GLTF/GLB loader
import { PALETTE } from './Palette';

/**
 * AssetManager — central cache for reusable materials and procedural textures.
 * Everything is generated procedurally (no external asset dependencies), so
 * meshes can share materials and be instanced cheaply.
 */
export class AssetManager {
  readonly scene: Scene;
  readonly particleDot: DynamicTexture;

  private readonly materials = new Map<string, StandardMaterial>();
  private readonly screens = new Map<string, DynamicTexture>();
  private readonly glbCache = new Map<string, Promise<AbstractMesh[] | null>>();
  private readonly glbAnims = new Map<string, AnimationGroup[]>();

  /** Cumulative async-load progress (for loading screens / HUD). */
  readonly progress = { loaded: 0, total: 0 };

  constructor(scene: Scene) {
    this.scene = scene;
    this.particleDot = this.makeRadialTexture(64, '#ffffff', 'rgba(255,255,255,0)');
  }

  /**
   * Load a GLB/glTF model with caching, progress reporting and a safe fallback
   * (resolves null on failure so gameplay never breaks). Returns root meshes.
   */
  loadGLB(url: string, onProgress?: (pct: number) => void): Promise<AbstractMesh[] | null> {
    if (!url) return Promise.resolve(null);
    const cached = this.glbCache.get(url);
    if (cached) return cached;

    const load = SceneLoader.ImportMeshAsync('', '', url, this.scene, (ev) => {
      this.progress.total = ev.total || this.progress.total;
      this.progress.loaded = ev.loaded;
      if (onProgress && ev.total > 0) onProgress(ev.loaded / ev.total);
    }).then(
      (result) => {
        this.glbAnims.set(url, result.animationGroups.slice());
        return result.meshes.filter((m) => !m.parent) as AbstractMesh[];
      },
      () => null,
    );
    this.glbCache.set(url, load);
    return load;
  }

  /** Animation groups captured from the most recent successful load of `url`. */
  getLoadedAnimationGroups(url: string): AnimationGroup[] {
    return this.glbAnims.get(url) ?? [];
  }

  /**
   * Async image texture with a procedural fallback on load error (so the game
   * keeps running even if a texture file is missing).
   */
  loadImageTexture(url: string, fallbackKey: string, size = 256): Promise<Texture> {
    return new Promise((resolve) => {
      const tex = new Texture(url, this.scene, false, true, Texture.TRILINEAR_SAMPLINGMODE,
        () => resolve(tex),
        () => {
          const key = fallbackKey || 'missing-image';
          let dt = this.screens.get(key);
          if (!dt) {
            dt = this.makeRadialTexture(size, '#ff007f', '#0B1020');
            this.screens.set(key, dt);
          }
          resolve(dt);
        });
    });
  }

  /** Soft radial gradient (used for particles). */
  private makeRadialTexture(size: number, inner: string, outer: string): DynamicTexture {
    const key = `radial-${size}-${inner}-${outer}`;
    const cached = this.screens.get(key);
    if (cached) return cached;
    const tex = new DynamicTexture(key, { width: size, height: size }, this.scene, false);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    const half = size / 2;
    const g = ctx.createRadialGradient(half, half, 1, half, half, half);
    g.addColorStop(0, inner);
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    tex.update(false);
    this.screens.set(key, tex);
    return tex;
  }

  /** Bright self-lit material (neon, holograms, energy). */
  effect(emissive: Color3, options?: { alpha?: number }): StandardMaterial {
    const key = `effect|${emissive.toHexString()}|${options?.alpha ?? 1}`;
    let mat = this.materials.get(key);
    if (mat) return mat;
    mat = new StandardMaterial(key, this.scene);
    mat.diffuseColor = new Color3(0.01, 0.01, 0.04);
    mat.emissiveColor = emissive.clone();
    mat.specularColor = new Color3(0, 0, 0);
    mat.disableLighting = true;
    if (options?.alpha !== undefined && options.alpha < 1) {
      mat.alpha = options.alpha;
      mat.transparencyMode = 2;
    }
    this.materials.set(key, mat);
    return mat;
  }

  /** Dark brushed metal. */
  steel(): StandardMaterial {
    const key = 'steel';
    let mat = this.materials.get(key);
    if (mat) return mat;
    mat = new StandardMaterial(key, this.scene);
    mat.diffuseColor = PALETTE.metal.clone();
    mat.specularColor = new Color3(0.35, 0.4, 0.5);
    mat.specularPower = 28;
    this.materials.set(key, mat);
    return mat;
  }

  /** Near-black architectural surface. */
  dark(): StandardMaterial {
    const key = 'dark';
    let mat = this.materials.get(key);
    if (mat) return mat;
    mat = new StandardMaterial(key, this.scene);
    mat.diffuseColor = new Color3(0.03, 0.035, 0.055);
    mat.specularColor = new Color3(0.05, 0.08, 0.1);
    mat.specularPower = 12;
    this.materials.set(key, mat);
    return mat;
  }

  /** Tinted translucent panel. */
  glass(tint: Color3, alpha = 0.22): StandardMaterial {
    const key = `glass|${tint.toHexString()}|${alpha}`;
    let mat = this.materials.get(key);
    if (mat) return mat;
    mat = new StandardMaterial(key, this.scene);
    mat.diffuseColor = tint.scale(0.4);
    mat.emissiveColor = tint.scale(0.25);
    mat.specularColor = new Color3(0.5, 0.6, 0.7);
    mat.specularPower = 64;
    mat.alpha = alpha;
    mat.transparencyMode = 2;
    this.materials.set(key, mat);
    return mat;
  }

  /** Holographic terminal screen / banner texture. */
  screenTexture(label: string, color: Color3, width = 256, height = 160): DynamicTexture {
    const key = `screen|${label}|${color.toHexString()}|${width}x${height}`;
    const cached = this.screens.get(key);
    if (cached) return cached;
    const tex = new DynamicTexture(key, { width, height }, this.scene, false);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    const hex = color.toHexString();

    ctx.fillStyle = '#03050b';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = hex;
    ctx.lineWidth = 2;
    ctx.strokeRect(3, 3, width - 6, height - 6);

    // scanlines
    ctx.fillStyle = 'rgba(0,229,255,0.08)';
    for (let y = 8; y < height; y += 10) {
      ctx.fillRect(4, y, width - 8, 2);
    }

    ctx.fillStyle = hex;
    ctx.font = `bold ${Math.max(18, Math.floor(height * 0.28))}px "Courier New", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, width / 2, height / 2);

    // accent bar
    ctx.fillStyle = hex;
    ctx.fillRect(0, height - 6, width, 6);

    tex.update(false);
    this.screens.set(key, tex);
    return tex;
  }
}
