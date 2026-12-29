export type SeqPosition = 'next' | 'duplicate' | 'gap';

/**
 * Compares an incoming operation's sequence number with the last one applied.
 * A gap means at least one operation was missed and the client must resync.
 */
export function classifySeq(lastSeq: number, incomingSeq: number): SeqPosition {
  if (incomingSeq <= lastSeq) return 'duplicate';
  return incomingSeq === lastSeq + 1 ? 'next' : 'gap';
}
