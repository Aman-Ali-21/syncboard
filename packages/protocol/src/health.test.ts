import { describe, expect, it } from 'vitest';
import { readinessSchema } from './health.js';

describe('readinessSchema', () => {
  it('accepts a complete readiness report', () => {
    const report = { status: 'unavailable', checks: { postgres: 'up', redis: 'down' } };
    expect(readinessSchema.parse(report)).toEqual(report);
  });

  it.each([
    ['a missing check', { status: 'ok', checks: { postgres: 'up' } }],
    ['an unknown status', { status: 'fine', checks: { postgres: 'up', redis: 'up' } }],
    ['an extra field', { status: 'ok', checks: { postgres: 'up', redis: 'up' }, host: 'db' }],
  ])('rejects %s', (_name, value) => {
    expect(readinessSchema.safeParse(value).success).toBe(false);
  });
});
