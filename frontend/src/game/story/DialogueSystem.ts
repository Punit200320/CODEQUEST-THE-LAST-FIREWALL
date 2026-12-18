export interface DialogueLine {
  speaker: string;
  text: string;
}

/**
 * DialogueSystem — a simple queue of dialogue lines with a completion callback
 * (used to advance objectives once a conversation finishes).
 */
export class DialogueSystem {
  private readonly queue: DialogueLine[] = [];
  private active = false;
  private onComplete: (() => void) | null = null;

  speak(lines: DialogueLine[], onComplete?: () => void): void {
    this.queue.length = 0;
    this.queue.push(...lines);
    this.active = true;
    this.onComplete = onComplete ?? null;
  }

  /** Advance to the next line; fires the completion callback on the last one. */
  advance(): void {
    if (!this.active) return;
    this.queue.shift();
    if (this.queue.length === 0) {
      this.active = false;
      this.onComplete?.();
      this.onComplete = null;
    }
  }

  get current(): DialogueLine | null {
    return this.active ? this.queue[0] ?? null : null;
  }

  get isActive(): boolean {
    return this.active;
  }

  clear(): void {
    this.queue.length = 0;
    this.active = false;
    this.onComplete = null;
  }
}
