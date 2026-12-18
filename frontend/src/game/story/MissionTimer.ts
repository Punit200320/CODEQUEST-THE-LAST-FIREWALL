/**
 * MissionTimer — the global 30-minute activation countdown (and per-chapter
 * time limits). Expiry triggers a failure callback.
 */
export class MissionTimer {
  remaining = 30 * 60;
  running = false;

  private onExpire: (() => void) | null = null;

  start(seconds: number, onExpire?: () => void): void {
    this.remaining = seconds;
    this.running = true;
    this.onExpire = onExpire ?? null;
  }

  update(dt: number): void {
    if (!this.running || this.remaining <= 0) return;
    this.remaining -= dt;
    if (this.remaining <= 0) {
      this.remaining = 0;
      this.running = false;
      this.onExpire?.();
      this.onExpire = null;
    }
  }

  get label(): string {
    const m = Math.floor(this.remaining / 60);
    const s = Math.max(0, Math.ceil(this.remaining % 60));
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
}
