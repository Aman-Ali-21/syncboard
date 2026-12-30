import { describe, expect, it } from 'vitest';
import { canApply, operationSchema } from './operation.js';

const opId = '0198a000-0000-7000-8000-000000000001';
const id = '0198a000-0000-7000-8000-000000000002';
const accepts = (type: string, payload: object) =>
  operationSchema.safeParse({ opId, type, payload }).success;

describe('operationSchema', () => {
  it('accepts an edit of one field or both', () => {
    expect(accepts('card.edit', { id, title: 'New' })).toBe(true);
    expect(accepts('card.edit', { id, description: '' })).toBe(true);
    expect(accepts('card.edit', { id, title: 'New', description: 'Text' })).toBe(true);
  });

  it.each([
    ['an edit that changes nothing', 'card.edit', { id }],
    ['a blank title', 'list.rename', { id, title: '  ' }],
    ['a null character', 'card.edit', { id, description: 'a\0b' }],
    ['a position ending in zero', 'list.move', { id, position: 'V0' }],
    ['a payload of another type', 'list.archive', { id, title: 'New' }],
    ['an unknown type', 'card.delete', { id }],
    ['a version chosen by the client', 'card.edit', { id, title: 'New', version: 9 }],
  ])('refuses %s', (_name, type, payload) => {
    expect(accepts(type, payload)).toBe(false);
  });
});

it('lets only owners rename a board, and never lets viewers change anything', () => {
  expect(canApply('owner', 'board.rename')).toBe(true);
  expect(canApply('editor', 'board.rename')).toBe(false);
  expect(canApply('editor', 'card.edit')).toBe(true);
  expect(canApply('viewer', 'card.edit')).toBe(false);
});
