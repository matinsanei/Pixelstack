import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './setupTests.ts',
    css: true,
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/e2e/**',
      '**/.{idea,git,cache,output,temp}/**',
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'setupTests.ts',
        '**/*.config.*',
        '**/dist/**',
        '**/*.d.ts',
      ],
    },
  },
  server: {
    host: '0.0.0.0',
    port: 51204,
  },
  preview: {
    host: '0.0.0.0',
    port: 51204,
  },
});
