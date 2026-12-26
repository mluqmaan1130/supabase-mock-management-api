import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // Separate database: the tests wipe it on every run
    env: { DATABASE_URL: 'postgres://postgres:dev@localhost:5432/mini_test' },
  },
});
