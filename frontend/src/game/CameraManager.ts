import {
  AbstractMesh,
  ArcRotateCamera,
  Ray,
  Scene,
  Vector3,
} from '@babylonjs/core';
import { InputManager } from './InputManager';

export enum CameraMode {
  thirdPerson = 'third-person',
  topDown = 'top-down',
  isometric = 'isometric',
  sideScroll = 'side-scroll',
}

interface ModeParams {
  beta: number;
  radius: number;
  alphaOffset: number; // added to player yaw
  targetBetaFollowsMouse: boolean;
}

/**
 * Height above the gameplay root (foot level) that the camera aims at.
 * The root is the collision capsule's base, so we target the chest (~1.4u up).
 */
const TARGET_HEIGHT = 1.4;

const PARAMS: Record<CameraMode, ModeParams> = {
  [CameraMode.thirdPerson]: { beta: 1.05, radius: 4.5, alphaOffset: Math.PI, targetBetaFollowsMouse: true },
  [CameraMode.topDown]: { beta: 0.12, radius: 30, alphaOffset: 0, targetBetaFollowsMouse: false },
  [CameraMode.isometric]: { beta: 0.98, radius: 18, alphaOffset: Math.PI / 4, targetBetaFollowsMouse: false },
  [CameraMode.sideScroll]: { beta: Math.PI / 2 - 0.12, radius: 16, alphaOffset: Math.PI / 2, targetBetaFollowsMouse: false },
};

/**
 * CameraManager — supports four camera styles with smooth transitions,
 * configurable sensitivity, and obstacle avoidance (camera collision).
 */
export class CameraManager {
  readonly camera: ArcRotateCamera;

  mode: CameraMode = CameraMode.thirdPerson;
  sensitivity = 0.0032;
  transitionSpeed = 6;

  private readonly scene: Scene;
  private readonly target: AbstractMesh;
  private readonly input: InputManager;

  private curAlpha = Math.PI;
  private curBeta = 1.05;
  private curRadius = 4.5;

  private tgtAlpha = Math.PI;
  private tgtBeta = 1.05;
  private tgtRadius = 4.5;

  private playerYaw = 0;
  private recoilYaw = 0;
  private recoilPitch = 0;

  constructor(scene: Scene, canvas: HTMLCanvasElement, target: AbstractMesh, input: InputManager) {
    this.scene = scene;
    this.target = target;
    this.input = input;

    this.camera = new ArcRotateCamera('playerCam', this.curAlpha, this.curBeta, this.curRadius, Vector3.Zero(), scene);
    this.camera.attachControl(canvas, true);
    this.camera.minZ = 0.3;
    this.camera.maxZ = 2000;
    this.camera.wheelDeltaPercentage = 0.02;
    this.camera.pinchPrecision = 60;
    // We drive alpha/beta/radius manually; disable built-in orbit inputs.
    this.camera.inputs.clear();
  }

  /** A spoke from the controller that updates with player yaw. */
  setPlayerYaw(yaw: number): void {
    this.playerYaw = yaw;
  }

  setMode(mode: CameraMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    const p = PARAMS[mode];
    this.tgtAlpha = this.playerYaw + p.alphaOffset;
    this.tgtBeta = p.beta;
    this.tgtRadius = p.radius;
  }

  applyRecoil(yaw: number, pitch: number): void {
    this.recoilYaw += yaw;
    this.recoilPitch += pitch;
  }

  cycleMode(): void {
    const order = [CameraMode.thirdPerson, CameraMode.topDown, CameraMode.isometric, CameraMode.sideScroll];
    const i = order.indexOf(this.mode);
    this.setMode(order[(i + 1) % order.length]);
  }

  update(dt: number): void {
    // Mouse look (third person only)
    if (this.mode === CameraMode.thirdPerson && !this.input.paused) {
      const d = this.input.mouseDelta();
      this.tgtAlpha -= d.x * this.sensitivity;
      this.tgtBeta = clamp(this.tgtBeta + d.y * this.sensitivity, 0.1, 1.45);
    }

    const k = 1 - Math.exp(-this.transitionSpeed * dt);
    this.curAlpha = lerp(this.curAlpha, this.tgtAlpha, k);
    this.curBeta = lerp(this.curBeta, this.tgtBeta, k);
    this.curRadius = lerp(this.curRadius, this.tgtRadius, k);

    const rk = Math.exp(-8 * dt);
    this.recoilYaw *= rk;
    this.recoilPitch *= rk;

    this.camera.alpha = this.curAlpha + this.recoilYaw;
    this.camera.beta = clamp(this.curBeta + this.recoilPitch, 0.1, 1.45);

    // Aim at the character's chest, not the feet. The gameplay root sits at the
    // capsule base (foot level); we look ~TARGET_HEIGHT above it so the whole
    // body + weapon + environment are framed.
    const feet = this.target.getAbsolutePosition();
    const target = new Vector3(feet.x, feet.y + TARGET_HEIGHT, feet.z);
    this.camera.target.copyFrom(target);

    // Floor/ceiling guard: keep the camera at a sane height above the player so
    // it can't clip through the floor or float up into a ceiling/fog volume.
    const cosB = Math.cos(this.curBeta);
    let safeRadius = this.curRadius;
    if (Math.abs(cosB) > 1e-4) {
      const h = safeRadius * cosB;
      const minH = 0.6;
      const maxH = 9;
      if (h < minH) safeRadius = Math.max(safeRadius, minH / cosB);
      else if (h > maxH) safeRadius = Math.min(safeRadius, maxH / cosB);
    }

    // Obstacle avoidance: shrink radius if something blocks the view to the chest.
    this.camera.radius = this.computeAvoidanceRadius(target, safeRadius);
  }

  private computeAvoidanceRadius(target: Vector3, radius: number): number {
    const sinB = Math.sin(this.curBeta);
    const cosB = Math.cos(this.curBeta);
    const candidate = new Vector3(
      target.x + radius * sinB * Math.sin(this.curAlpha),
      target.y + radius * cosB,
      target.z + radius * sinB * Math.cos(this.curAlpha),
    );

    // Cast from the chest target toward the desired camera position.
    const origin = target;
    const dir = candidate.subtract(origin).normalize();

    const ray = new Ray(origin, dir);
    const hit = this.scene.pickWithRay(ray, (mesh) => !isDescendantOf(mesh, this.target));
    if (hit && hit.pickedPoint) {
      const dist = hit.pickedPoint.subtract(origin).length();
      const distToCandidate = origin.subtract(candidate).length();
      if (dist < distToCandidate) {
        return Math.max(dist - 0.5, 1.5);
      }
    }
    return radius;
  }

  /** Snap the camera back to the default third-person framing (spawn/respawn/chapter). */
  reset(): void {
    this.mode = CameraMode.thirdPerson;
    const p = PARAMS[this.mode];
    this.tgtAlpha = this.playerYaw + p.alphaOffset;
    this.tgtBeta = p.beta;
    this.tgtRadius = p.radius;
    this.curAlpha = this.tgtAlpha;
    this.curBeta = this.tgtBeta;
    this.curRadius = this.tgtRadius;
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function isDescendantOf(mesh: AbstractMesh, root: AbstractMesh): boolean {
  let cur: AbstractMesh | null = mesh;
  while (cur) {
    if (cur === root) return true;
    cur = cur.parent instanceof AbstractMesh ? cur.parent : null;
  }
  return false;
}
