import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      // Phase 0–PR1 only have tests in src/lib/simulation/; the rest of the app
      // gets tested as subsequent PRs ship. Use per-file thresholds so an
      // untested file (e.g. a layout.tsx) does NOT poison the global gate,
      // and require 100% on the simulation module per PR 1 Gate.
      thresholds: {
        perFile: true,
        // Default for any file not matched by a pattern below: 0%.
        lines: 0,
        functions: 0,
        branches: 0,
        statements: 0,
        // Locked targets per file glob:
        'src/lib/simulation/**': {
          lines: 100,
          functions: 100,
          branches: 100,
          statements: 100,
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
