import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  resolve: { alias: { '@': path.resolve(__dirname, 'apps/web/src') } },
  test: {
    include: ['packages/**/*.test.ts', 'apps/web/src/**/*.test.ts', 'apps/web/src/**/*.test.tsx'],
    environment: 'node',
    testTimeout: 30000,
    hookTimeout: 60000,
    env: { SIMULATION_MODE: 'true', NODE_ENV: 'test', ENABLED_CATEGORIES: 'blocking,lights,window,alarm,safety,other', AUTO_MIGRATE: 'false' },
  },
});
