import { defineConfig } from 'vitest/config';
import path from 'node:path';
import { viteGradeContentPlugin } from './scripts/viteGradeContentPlugin.mjs';

export default defineConfig({
  plugins: [viteGradeContentPlugin(import.meta.dirname)],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, '.'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/__tests__/**/*.test.ts'],
  },
});
