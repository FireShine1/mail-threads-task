import { LinkedMessage } from './types';

/**
 * references (in order), then in_reply_to; walked from end to start,
 * returning the first reference to a message actually present in the feed.
 */
export function resolveParentId(msg: LinkedMessage, existingIds: ReadonlySet<string>): string | null {
  const links = [...msg.references, msg.inReplyTo].filter((x): x is string => Boolean(x));

  for (let i = links.length - 1; i >= 0; i--) {
    const candidate = links[i];
    if (candidate !== msg.externalId && existingIds.has(candidate)) {
      return candidate;
    }
  }

  return null;
}
