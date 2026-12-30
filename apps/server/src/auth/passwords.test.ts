import { expect, it, vi } from 'vitest';
import { hashPassword, verifyPassword } from './passwords.js';

// Hashing is slow on purpose, and slower still on a busy machine.
vi.setConfig({ testTimeout: 30_000 });

it('accepts only the right password', async () => {
  const hash = await hashPassword('correct horse');
  expect(await verifyPassword('correct horse', hash)).toBe(true);
  expect(await verifyPassword('Correct horse', hash)).toBe(false);
});

it('gives the same password a different hash each time', async () => {
  expect(await hashPassword('correct horse')).not.toBe(await hashPassword('correct horse'));
});

it('accepts the same letters typed as different bytes', async () => {
  expect(await verifyPassword('cafe\u0301 au lait', await hashPassword('caf\u00e9 au lait'))).toBe(
    true,
  );
});

it('never accepts a password for an unknown user', async () => {
  expect(await verifyPassword('correct horse', undefined)).toBe(false);
});
