import { find, union } from '../src/dsu/unionFind';
import { MemoryDsuStore } from '../src/dsu/memoryStore';

describe('union-find thread merging', () => {
  it('merges two independent threads once a later message links them (example from the spec)', async () => {
    const store = new MemoryDsuStore();

    // B references A
    await union(store, 'B', 'A');
    // C references D
    await union(store, 'C', 'D');

    expect(await find(store, 'A')).toBe(await find(store, 'B'));
    expect(await find(store, 'C')).toBe(await find(store, 'D'));
    expect(await find(store, 'A')).not.toBe(await find(store, 'C'));

    // E references both B and D
    await union(store, 'E', 'B');
    await union(store, 'E', 'D');

    const root = await find(store, 'A');
    for (const id of ['A', 'B', 'C', 'D', 'E']) {
      expect(await find(store, id)).toBe(root);
    }
  });

  it('union of nodes already in the same set is a no-op', async () => {
    const store = new MemoryDsuStore();
    await union(store, 'X', 'Y');
    await union(store, 'Y', 'X');
    expect(await find(store, 'X')).toBe(await find(store, 'Y'));
  });

  it('a reference to a message never present in the feed still creates a node and merges later', async () => {
    const store = new MemoryDsuStore();
    // message A references ghost, which will never appear in the feed
    await union(store, 'A', 'ghost');
    // message B also references ghost — A and B should end up in the same conversation
    await union(store, 'B', 'ghost');

    expect(await find(store, 'A')).toBe(await find(store, 'B'));
  });
});
