import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: [
      'tests/**/*.test.ts',
      'apps/api/tests/**/*.test.ts',
      'apps/api/evals/**/*.test.ts',
    ],
  },
});
