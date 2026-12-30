import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { comparePositioned, keyBetween, positionAt, type Positioned } from './position.js';

const key = fc.stringMatching(/^[0-9A-Za-z]{0,6}[1-9A-Za-z]$/).filter((value) => value.length > 0);

describe('keyBetween', () => {
  it('always finds a valid key strictly between two others', async () => {
    await fc.assert(
      fc.property(key, key, (a, b) => {
        fc.pre(a !== b);
        const [lower, upper] = a < b ? [a, b] : [b, a];
        const middle = keyBetween(lower, upper);
        expect(lower < middle && middle < upper).toBe(true);
        expect(middle).not.toMatch(/0$/);
      }),
      { numRuns: 2_000 },
    );
  });

  it('always finds a key before the first and after the last', async () => {
    await fc.assert(
      fc.property(key, (existing) => {
        expect(keyBetween(null, existing) < existing).toBe(true);
        expect(keyBetween(existing, null) > existing).toBe(true);
        expect(keyBetween(null, existing)).not.toMatch(/0$/);
        expect(keyBetween(existing, null)).not.toMatch(/0$/);
      }),
      { numRuns: 2_000 },
    );
  });

  it('keeps keys short when items are added at one end', () => {
    let last: string | null = null;
    let first: string | null = null;
    for (let i = 0; i < 1_000; i += 1) {
      last = keyBetween(last, null);
      first = keyBetween(null, first);
    }
    expect(last?.length).toBeLessThan(20);
    expect(first?.length).toBeLessThan(20);
  });

  it.each([
    ['equal keys', 'V', 'V'],
    ['keys in the wrong order', 'b', 'a'],
    ['a key ending in zero', 'V0', null],
    ['an empty key', null, ''],
    ['other characters', 'V-', null],
  ])('refuses %s', (_name, lower, upper) => {
    expect(() => keyBetween(lower, upper)).toThrow(RangeError);
  });
});

describe('positionAt', () => {
  it('places every item exactly where it was asked to go', async () => {
    await fc.assert(
      fc.property(fc.array(fc.nat(), { maxLength: 60 }), (choices) => {
        const items: Positioned[] = [];
        choices.forEach((choice, i) => {
          const index = choice % (items.length + 1);
          items.splice(index, 0, { id: String(i), position: positionAt(items, index) });
        });
        expect([...items].sort(comparePositioned)).toEqual(items);
      }),
    );
  });

  it('places an item after neighbours that share a position', () => {
    const items = [
      { id: 'a', position: 'V' },
      { id: 'b', position: 'V' },
      { id: 'c', position: 'W' },
    ];
    const position = positionAt(items, 1);
    expect(position > 'V' && position < 'W').toBe(true);
  });
});

it('orders equal positions by id, whatever order they arrive in', () => {
  const a = { id: 'a', position: 'V' };
  const b = { id: 'b', position: 'V' };
  expect([b, a].sort(comparePositioned)).toEqual([a, b]);
  expect([a, b].sort(comparePositioned)).toEqual([a, b]);
});
