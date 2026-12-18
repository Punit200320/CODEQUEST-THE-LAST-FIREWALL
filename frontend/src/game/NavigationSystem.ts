import { Vector3 } from '@babylonjs/core';
import { EnvironmentManager } from './EnvironmentManager';

/**
 * NavigationSystem — obstacle avoidance for ground/air units. Works with the
 * environment's AABB blockers; no navigation graphs or external services, so
 * it runs fully offline and cheaply on integrated graphics.
 */
export class NavigationSystem {
  constructor(private readonly environment: EnvironmentManager) {}

  /**
   * Return a horizontal steering direction from `from` toward `to`, avoiding
   * nearby obstacles. Falls back to an alternative heading if the direct path
   * is blocked; returns zero if everything is blocked (enemy stalls).
   */
  nextDir(from: Vector3, to: Vector3, radius = 0.85): Vector3 {
    const delta = to.subtract(from);
    const h = new Vector3(delta.x, 0, delta.z);
    const len = h.length();
    if (len < 0.01) return Vector3.Zero();

    const desired = h.normalize();
    if (!this.environment.collidesCircle(from.x + desired.x * (radius + 0.4), from.z + desired.z * (radius + 0.4), radius)) {
      return desired;
    }

    // Try progressively wider steering angles.
    const base = Math.atan2(desired.z, desired.x);
    for (const a of [0.5, -0.5, 1.0, -1.0, 1.6, -1.6]) {
      const ang = base + a;
      const sx = Math.cos(ang);
      const sz = Math.sin(ang);
      if (!this.environment.collidesCircle(from.x + sx * (radius + 0.5), from.z + sz * (radius + 0.5), radius)) {
        return new Vector3(sx, 0, sz);
      }
    }
    return Vector3.Zero();
  }
}
