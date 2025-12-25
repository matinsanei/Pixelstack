import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Keep config minimal and tolerant if vitest types not available in editor
export default defineConfig({
  plugins: [react() as any],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './test/setup.ts',
    passWithNoTests: true,
  },
});
