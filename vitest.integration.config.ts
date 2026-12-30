import { defineConfig } from 'vitest/config';

// These tests start real services in Docker, so they run separately from the unit tests.
export default defineConfig({
  test: {
    globalSetup: ['apps/server/src/testing/global-setup.ts'],
    include: ['apps/*/src/**/*.integration.test.ts'],
    // One file at a time: starting many containers at once can overwhelm a small machine.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
