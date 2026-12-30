import { defineConfig } from 'vitest/config';

// These tests start real services in Docker, so they run separately from the unit tests.
export default defineConfig({
  test: {
    globalSetup: ['apps/server/src/testing/global-setup.ts'],
    include: ['apps/*/src/**/*.integration.test.ts'],
    // Files share one Postgres and one Redis. Two at a time keeps small machines responsive.
    maxWorkers: 2,
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
