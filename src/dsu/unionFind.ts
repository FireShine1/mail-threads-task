import { DsuStore } from './store';

/** Finds the root of the set, path-compressing visited nodes directly under the root along the way. */
export async function find(store: DsuStore, id: string): Promise<string> {
  await store.ensure(id);

  const path: string[] = [];
  let current = id;
  let isRoot: boolean;
  do {
    const parent = await store.getParent(current);
    isRoot = parent === current;
    if (!isRoot) {
      path.push(current);
      current = parent;
    }
  } while (!isRoot);
  const root = current;

  for (const node of path) {
    await store.setParent(node, root);
  }

  return root;
}

/** Merges the sets that a and b belong to (union by rank). Idempotent. */
export async function union(store: DsuStore, a: string, b: string): Promise<void> {
  const rootA = await find(store, a);
  const rootB = await find(store, b);
  if (rootA === rootB) return;

  const rankA = await store.getRank(rootA);
  const rankB = await store.getRank(rootB);

  if (rankA < rankB) {
    await store.setParent(rootA, rootB);
  } else if (rankA > rankB) {
    await store.setParent(rootB, rootA);
  } else {
    await store.setParent(rootB, rootA);
    await store.setRank(rootA, rankA + 1);
  }
}
