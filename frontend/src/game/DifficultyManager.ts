/**
 * DifficultyManager — rule-based adaptive difficulty. Watches the player's
 * performance (kills, accuracy, damage taken) and adjusts a difficulty level
 * (1–3) that scales enemy stats. Pure client-side rules: no external AI.
 */
export class DifficultyManager {
  level = 1;

  private kills = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private hitsTaken = 0;
  private timer = 0;

  recordKill(): void {
    this.kills += 1;
  }

  recordShot(): void {
    this.shotsFired += 1;
  }

  recordHitOnEnemy(): void {
    this.shotsHit += 1;
  }

  recordPlayerHit(): void {
    this.hitsTaken += 1;
  }

  update(dt: number): void {
    this.timer += dt;
    if (this.timer >= 15) {
      this.timer = 0;
      this.recalibrate();
    }
  }

  private recalibrate(): void {
    const accuracy = this.shotsFired > 0 ? this.shotsHit / this.shotsFired : 0;

    // Snowballing player → raise difficulty.
    if (this.kills >= 6 && accuracy < 0.45 && this.level < 3) {
      this.level += 1;
    } else if (this.kills >= 12 && this.level < 3) {
      this.level += 1;
    }
    // Player taking heavy damage → ease off.
    if (this.hitsTaken >= 9 && this.level > 1) {
      this.level -= 1;
    }

    // Decay counters so difficulty re-evaluates over time.
    this.kills = Math.floor(this.kills * 0.5);
    this.hitsTaken = Math.floor(this.hitsTaken * 0.5);
    this.shotsFired = 0;
    this.shotsHit = 0;
  }

  get hpMult(): number {
    return [1, 1.3, 1.65][this.level - 1];
  }

  get dmgMult(): number {
    return [1, 1.15, 1.35][this.level - 1];
  }

  get speedMult(): number {
    return [1, 1.08, 1.18][this.level - 1];
  }

  get visionMult(): number {
    return [1, 1.1, 1.2][this.level - 1];
  }

  get rateMult(): number {
    return [1, 1.1, 1.22][this.level - 1];
  }
}
