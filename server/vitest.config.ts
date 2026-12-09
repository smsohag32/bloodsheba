import { defineConfig } from 'vitest/config';

// Run through `npm test` (scripts/vitest.mjs), which normalizes the Windows
// drive-letter case before Vitest starts.
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: ['tests/unit/**/*.test.ts'],
          environment: 'node',
        },
      },
      {
        // Needs a reachable MySQL test database (see README).
        test: {
          name: 'db',
          include: ['tests/db/**/*.test.ts'],
          environment: 'node',
          env: { NODE_ENV: 'test' },
          fileParallelism: false,
          testTimeout: 60_000,
          hookTimeout: 120_000,
        },
      },
    ],
  },
});
