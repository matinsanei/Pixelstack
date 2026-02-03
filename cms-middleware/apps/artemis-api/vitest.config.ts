import { defineConfig } from 'vitest/config';
import path from 'path';

/**
 * Vitest Configuration for Artemis API Testing
 * 
 * High-Performance Testing Setup:
 * - Isolated unit tests (no database/Redis required)
 * - Snapshot testing for AST output
 * - Coverage target: 90%+
 * - Security & performance benchmarks
 */
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./test/setup.ts'],
    include: [
      'src/**/*.test.ts',
      'test/**/*.test.ts',
    ],
    exclude: [
      'node_modules/',
      'dist/',
      'build/',
      '.artemis/',
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      reportsDirectory: './coverage',
      include: [
        'src/codegen/**/*.ts',
        'src/services/transformer.service.ts',
        'src/utils/sanitize.ts',
      ],
      exclude: [
        'node_modules/',
        'dist/',
        'test/',
        '**/*.test.ts',
        '**/*.d.ts',
        'src/types/',
        'src/schemas/',
      ],
      thresholds: {
        lines: 90,
        functions: 90,
        branches: 85,
        statements: 90,
      },
    },
    testTimeout: 30000,
    hookTimeout: 30000,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@test': path.resolve(__dirname, './test'),
    },
  },
});
