import { Color3, Mesh, MeshBuilder, Scene, StandardMaterial, Vector3 } from '@babylonjs/core';
import { sharedAudio } from './ui/AudioManager';

interface Flash {
  mesh: Mesh;
  t: number;
}

interface Spark {
  mesh: Mesh;
  vel: Vector3;
  t: number;
  life: number;
}

/**
 * EffectsManager — pooled visual FX (muzzle flashes, impact particles,
 * explosions) plus DOM overlays (crosshair, hit marker, defeat screen) and
 * synthesized weapon sounds. Everything is pooled to avoid per-shot garbage.
 */
export class EffectsManager {
  readonly scene: Scene;

  readonly crosshair: HTMLElement;
  readonly hitmarker: HTMLElement;
  readonly defeat: HTMLElement;

  private readonly flashes: Flash[] = [];
  private readonly sparks: Spark[] = [];
  private readonly beams: Flash[] = [];
  private readonly flashPool: Mesh[] = [];
  private readonly sparkPool: Mesh[] = [];
  private readonly beamPool: Mesh[] = [];
  private readonly flashMat: StandardMaterial;
  private readonly sparkMat: StandardMaterial;
  private readonly beamMat: StandardMaterial;

  private audioCtx: AudioContext | null = null;

  constructor(scene: Scene) {
    this.scene = scene;
    this.flashMat = this.makeEmissive();
    this.sparkMat = this.makeEmissive();
    this.beamMat = this.makeEmissive();
    this.crosshair = this.makeDom('crosshair');
    this.hitmarker = this.makeDom('hitmarker');
    this.defeat = this.makeDom('defeat');
    this.crosshair.style.display = 'block';
    this.defeat.textContent = 'DEFEATED — RESPANNING…';
  }

  private makeEmissive(): StandardMaterial {
    const m = new StandardMaterial(`fx-mat-${Math.random()}`, this.scene);
    m.diffuseColor = new Color3(0.02, 0.02, 0.02);
    m.emissiveColor = new Color3(1, 0.9, 0.6);
    m.disableLighting = true;
    return m;
  }

  private makeDom(cls: string): HTMLElement {
    const el = document.createElement('div');
    el.className = cls;
    el.style.display = 'none';
    document.body.appendChild(el);
    return el;
  }

  // ------------------------------------------------------------ FX

  muzzleFlash(position: Vector3, dir: Vector3, color: Color3): void {
    sharedAudio.playWeapon();
    let m = this.flashPool.pop();
    if (!m) {
      m = MeshBuilder.CreateIcoSphere('fx-flash', { radius: 0.14, subdivisions: 0 }, this.scene);
      m.material = this.flashMat;
    }
    m.setEnabled(true);
    m.position.copyFrom(position).addInPlace(dir.scale(0.25));
    this.flashMat.emissiveColor = color;
    const s = 0.5 + Math.random() * 0.5;
    m.scaling.set(s, s, s);
    this.flashes.push({ mesh: m, t: 0.05 });
  }

  impact(position: Vector3, color: Color3, count = 6): void {
    this.spawnSparks(position, color, count);
  }

  explosion(position: Vector3): void {
    sharedAudio.playExplosion();
    this.spawnSparks(position, new Color3(1, 0.5, 0.2), 16);
    this.spawnSparks(position, new Color3(1, 0.9, 0.6), 10);
  }

  /** Public spark burst (used by the boss for impact/armor damage). */
  burstSparks(position: Vector3, color: Color3, count: number): void {
    this.spawnSparks(position, color, count);
  }

  /** Visible attack telegraph: a translucent laser line from `from` along `dir`. */
  warningLaser(from: Vector3, dir: Vector3, length: number, color: Color3, duration: number): void {
    let b = this.beamPool.pop();
    if (!b) {
      b = MeshBuilder.CreateBox('fx-beam', { width: 1, height: 1, depth: 1 }, this.scene);
      b.material = this.beamMat;
    }
    b.setEnabled(true);
    b.rotation.y = Math.atan2(dir.x, dir.z);
    b.position.copyFrom(from).addInPlace(dir.scale(length / 2));
    b.scaling.set(0.06, 0.06, length);
    this.beamMat.emissiveColor = color;
    this.beams.push({ mesh: b, t: Math.max(duration, 0.02) });
  }

  private spawnSparks(position: Vector3, color: Color3, count: number): void {
    for (let i = 0; i < count; i++) {
      let m = this.sparkPool.pop();
      if (!m) {
        m = MeshBuilder.CreateBox('fx-spark', { size: 0.09 }, this.scene);
        m.material = this.sparkMat;
      }
      m.setEnabled(true);
      m.position.copyFrom(position);
      this.sparkMat.emissiveColor = color;
      const vel = new Vector3(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5).normalize().scale(3 + Math.random() * 6);
      vel.y += 2;
      this.sparks.push({ mesh: m, vel, t: 0, life: 0.4 + Math.random() * 0.2 });
    }
  }

  // ------------------------------------------------------------ DOM

  hitMarker(): void {
    this.hitmarker.style.display = 'block';
    window.setTimeout(() => {
      this.hitmarker.style.display = 'none';
    }, 120);
  }

  showDefeat(on: boolean): void {
    this.defeat.style.display = on ? 'block' : 'none';
  }

  // ------------------------------------------------------------ audio

  shootSound(): void {
    const ctx = this.audio();
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = 880;
    g.gain.value = 0.06;
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
    o.stop(ctx.currentTime + 0.13);
  }

  impactSound(): void {
    const ctx = this.audio();
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = 220;
    g.gain.value = 0.08;
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.15);
    o.stop(ctx.currentTime + 0.16);
    this.impactSound2(o, g, ctx);
  }

  private impactSound2(_o: OscillatorNode, g: GainNode, ctx: AudioContext): void {
    // quick second hit
    const o2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    o2.type = 'sawtooth';
    o2.frequency.value = 120;
    g2.gain.value = 0.04;
    o2.connect(g2);
    g2.connect(ctx.destination);
    o2.start(ctx.currentTime + 0.02);
    g2.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
    o2.stop(ctx.currentTime + 0.14);
    void _o;
    void g;
  }

  private audio(): AudioContext | null {
    if (this.audioCtx) return this.audioCtx;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new Ctx();
      return this.audioCtx;
    } catch {
      return null;
    }
  }

  update(dt: number): void {
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.t -= dt;
      if (f.t <= 0) {
        f.mesh.setEnabled(false);
        this.flashPool.push(f.mesh);
        this.flashes.splice(i, 1);
      }
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.t -= dt;
      if (b.t <= 0) {
        b.mesh.setEnabled(false);
        this.beamPool.push(b.mesh);
        this.beams.splice(i, 1);
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.t += dt;
      if (s.t >= s.life) {
        s.mesh.setEnabled(false);
        this.sparkPool.push(s.mesh);
        this.sparks.splice(i, 1);
        continue;
      }
      s.vel.y += -14 * dt;
      s.mesh.position.addInPlace(s.vel.clone().scale(dt));
      const k = 1 - s.t / s.life;
      const sc = 0.1 + k * 0.8;
      s.mesh.scaling.set(sc, sc, sc);
    }
  }
}
