export type ItemId = 'access_card' | 'keycard_lab' | 'circuit' | 'power_cell' | 'equipment' | 'memory_fragment';

/**
 * Inventory — simple item counts (equipment, key items, memory fragments).
 */
export class Inventory {
  private readonly counts = new Map<string, number>();

  add(id: ItemId, n = 1): void {
    this.counts.set(id, (this.counts.get(id) ?? 0) + n);
  }

  remove(id: ItemId, n = 1): boolean {
    const c = this.counts.get(id) ?? 0;
    if (c < n) return false;
    if (c === n) this.counts.delete(id);
    else this.counts.set(id, c - n);
    return true;
  }

  has(id: ItemId): boolean {
    return (this.counts.get(id) ?? 0) > 0;
  }

  count(id: ItemId): number {
    return this.counts.get(id) ?? 0;
  }

  get fragments(): number {
    return this.count('memory_fragment');
  }

  loseAllEquipment(): void {
    // Aryan is captured (Chapter 3): strip combat-relevant items.
    this.counts.delete('power_cell');
    this.counts.delete('circuit');
  }
}
