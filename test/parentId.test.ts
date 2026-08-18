import { resolveParentId } from '../src/domain/parentId';

describe('resolveParentId', () => {
  it('prefers in_reply_to when it points to a known message', () => {
    const existing = new Set(['A', 'B', 'C']);
    const parent = resolveParentId(
      { externalId: 'D', inReplyTo: 'C', references: ['A', 'B'] },
      existing,
    );
    expect(parent).toBe('C');
  });

  it('falls back to the last references entry when in_reply_to is missing or unknown', () => {
    const existing = new Set(['A', 'B']);
    const parent = resolveParentId(
      { externalId: 'D', inReplyTo: 'unknown-id', references: ['A', 'B'] },
      existing,
    );
    expect(parent).toBe('B');
  });

  it('skips references to messages not present in the feed, walking from end to start', () => {
    const existing = new Set(['A']);
    const parent = resolveParentId(
      { externalId: 'D', inReplyTo: null, references: ['A', 'ghost-1', 'ghost-2'] },
      existing,
    );
    expect(parent).toBe('A');
  });

  it('returns null when no reference points to a known message', () => {
    const existing = new Set<string>();
    const parent = resolveParentId(
      { externalId: 'D', inReplyTo: 'ghost', references: ['ghost-2'] },
      existing,
    );
    expect(parent).toBeNull();
  });

  it('never returns a message as a reference to itself', () => {
    const existing = new Set(['D']);
    const parent = resolveParentId({ externalId: 'D', inReplyTo: 'D', references: [] }, existing);
    expect(parent).toBeNull();
  });
});
