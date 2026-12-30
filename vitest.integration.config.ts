import { defineConfig } from 'vitest/config';

// These tests start real services in Docker, so they run separately from the unit tests.
export default defineConfig({
  test: {
    include: ['apps/*/src/**/*.integration.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
