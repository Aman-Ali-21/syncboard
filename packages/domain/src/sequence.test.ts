import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { classifySeq } from './sequence.js';

describe('classifySeq', () => {
  it('recognises the next, a repeated and a skipped sequence number', () => {
    expect(classifySeq(4, 5)).toBe('next');
    expect(classifySeq(4, 4)).toBe('duplicate');
    expect(classifySeq(4, 2)).toBe('duplicate');
    expect(classifySeq(4, 6)).toBe('gap');
  });

  it('applies every operation once, in order, despite duplicates and reordering', async () => {
    const deliveries = fc.integer({ min: 1, max: 30 }).chain((count) => {
      const all = Array.from({ length: count }, (_, i) => i + 1);
      return fc
        .tuple(
          fc.shuffledSubarray(all, { minLength: count }),
          fc.array(fc.integer({ min: 1, max: count })),
        )
        .map(([shuffled, repeats]) => ({ all, received: [...shuffled, ...repeats] }));
    });

    await fc.assert(
      fc.property(deliveries, ({ all, received }) => {
        const applied: number[] = [];
        const receive = (seq: number) => {
          const last = applied.at(-1) ?? 0;
          const position = classifySeq(last, seq);
          if (position === 'next') applied.push(seq);
          // On a gap the client fetches everything it missed, up to this operation.
          if (position === 'gap') applied.push(...all.slice(last, seq));
        };
        received.forEach(receive);
        expect(applied).toEqual(all);
      }),
    );
  });
});
