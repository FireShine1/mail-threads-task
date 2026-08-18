import { DsuStore } from './store';

export class MemoryDsuStore implements DsuStore {
  private readonly parent = new Map<string, string>();
  private readonly rank = new Map<string, number>();
  private readonly dirty = new Set<string>();

  async ensure(id: string): Promise<void> {
    if (!this.parent.has(id)) {
      this.parent.set(id, id);
      this.rank.set(id, 0);
      this.dirty.add(id);
    }
  }

  async getParent(id: string): Promise<string> {
    return this.parent.get(id) ?? id;
  }

  async getRank(id: string): Promise<number> {
    return this.rank.get(id) ?? 0;
  }

  async setParent(id: string, parent: string): Promise<void> {
    this.parent.set(id, parent);
    this.dirty.add(id);
  }

  async setRank(id: string, rank: number): Promise<void> {
    this.rank.set(id, rank);
    this.dirty.add(id);
  }

  loadFrom(rows: Array<{ id: string; parent: string; rank: number }>): void {
    for (const row of rows) {
      this.parent.set(row.id, row.parent);
      this.rank.set(row.id, row.rank);
    }
  }

  /** Nodes changed since the last dirty-flag reset (new, or with a changed parent/rank). */
  peekDirty(): Array<{ id: string; parent: string; rank: number }> {
    return [...this.dirty].map((id) => ({
      id,
      parent: this.parent.get(id) as string,
      rank: this.rank.get(id) as number,
    }));
  }

  /** Clear the "changed" flag on the given nodes. Call only after the DB write has been confirmed. */
  clearDirty(ids: Iterable<string>): void {
    for (const id of ids) this.dirty.delete(id);
  }
}
