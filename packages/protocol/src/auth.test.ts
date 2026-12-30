import { describe, expect, it } from 'vitest';
import { signInSchema, signUpSchema } from './auth.js';

const valid = { email: 'ann@example.com', name: 'Ann', password: 'correct horse' };

describe('signUpSchema', () => {
  it('normalises the email and name', () => {
    expect(signUpSchema.parse({ ...valid, email: ' Ann@Example.COM ', name: ' Ann ' })).toEqual(
      valid,
    );
  });

  it.each([
    ['an invalid email', { email: 'ann' }],
    ['a blank name', { name: '   ' }],
    ['a short password', { password: 'x'.repeat(11) }],
    ['a very long password', { password: 'x'.repeat(129) }],
    ['an unknown field', { role: 'owner' }],
  ])('rejects %s', (_name, change) => {
    expect(signUpSchema.safeParse({ ...valid, ...change }).success).toBe(false);
  });
});

it('keeps spaces in passwords', () => {
  const input = { email: valid.email, password: ' spaced ' };
  expect(signInSchema.parse(input).password).toBe(' spaced ');
});
