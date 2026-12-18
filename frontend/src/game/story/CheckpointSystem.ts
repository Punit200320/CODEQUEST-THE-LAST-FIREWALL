import { Vector3 } from '@babylonjs/core';

/**
 * CheckpointSystem — a list of respawn points with a current pointer.
 */
export class CheckpointSystem {
  private points: Vector3[] = [];
  private currentIdx = 0;

  add(p: Vector3): void {
    this.points.push(p.clone());
  }

  set(index: number): void {
    if (index >= 0 && index < this.points.length) this.currentIdx = index;
  }

  current(): Vector3 | null {
    return this.points[this.currentIdx]?.clone() ?? null;
  }

  reset(): void {
    this.points = [];
    this.currentIdx = 0;
  }
}
