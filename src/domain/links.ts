import { LinkedMessage } from './types';

/** All ids the message must be merged with into a single conversation (references + in_reply_to, unordered). */
export function linksOf(msg: LinkedMessage): string[] {
  const set = new Set<string>();
  for (const ref of msg.references) {
    if (ref) set.add(ref);
  }
  if (msg.inReplyTo) set.add(msg.inReplyTo);
  set.delete(msg.externalId);
  return [...set];
}
