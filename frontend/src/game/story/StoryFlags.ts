/**
 * StoryFlags — a lightweight registry of story flags used to gate chapters,
 * endings, and content. Persists for the run (not across reloads).
 */
export class StoryFlags {
  private readonly flags = new Set<string>();

  has(key: string): boolean {
    return this.flags.has(key);
  }

  set(key: string): void {
    this.flags.add(key);
  }

  clear(): void {
    this.flags.clear();
  }
}
