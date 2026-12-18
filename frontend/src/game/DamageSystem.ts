import { EnemyBase } from './EnemyBase';

/**
 * DamageSystem — centralizes damage application, kill detection, and score.
 */
export class DamageSystem {
  score = 0;
  kills = 0;

  onKill: (() => void) | null = null;

  /** Apply damage to an enemy. Returns true if it was destroyed. */
  applyDamage(enemy: EnemyBase, amount: number): boolean {
    if (!enemy.alive) return false;
    const killed = enemy.takeDamage(amount);
    if (killed) {
      this.kills += 1;
      this.score += 100;
      this.onKill?.();
    }
    return killed;
  }
}
