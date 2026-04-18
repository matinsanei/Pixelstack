import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// import tsconfigPaths from "vite-tsconfig-paths";
// import tagger from "@dhiwise/component-tagger";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig({
  // PixelStack SDUI - Web only (no Electron)
  base: '/',

  // Test configuration (vitest)
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'src/**/__tests__/**/*.{ts,tsx}'],
  },
  
  // Build configuration optimized for production
  build: {
    outDir: "dist",
    chunkSizeWarningLimit: 1000,
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
      },
    },
    // Generate sourcemaps only in development
    sourcemap: process.env.NODE_ENV === 'development',
    rollupOptions: {
      output: {
        // Aggressive code splitting for better caching
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'monaco-editor': ['monaco-editor'],
          'artemis-core': ['artemis-core'],
        },
        // Optimize chunk file names
        chunkFileNames: 'assets/js/[name]-[hash].js',
        entryFileNames: 'assets/js/[name]-[hash].js',
        assetFileNames: 'assets/[ext]/[name]-[hash].[ext]',
      },
    },
  },
  
  // Resolve aliases
  resolve: {
    alias: {
      'components': path.resolve(__dirname, './src/components'),
      'pages': path.resolve(__dirname, './src/pages'),
      'hooks': path.resolve(__dirname, './src/hooks'),
      'utils': path.resolve(__dirname, './src/utils'),
      'styles': path.resolve(__dirname, './src/styles'),
      '@artemis/codegen': path.resolve(__dirname, '../../packages/artemis-codegen/src'),
      '@artemis/core': path.resolve(__dirname, '../../packages/artemis-core/src'),
      '@artemis/canvas': path.resolve(__dirname, '../../packages/artemis-canvas/src'),
      '@artemis/editor': path.resolve(__dirname, '../../packages/artemis-editor/src'),
    }
  },
  
  // Plugins
  plugins: [react()], // tsconfigPaths(), tagger() commented out for dev mode
  
  // Define global variables for browser compatibility
  define: {
    'process.env': {},
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'development'),
  },
  
  // Dev server configuration (optimized for PixelStack)
  server: {
    port: 5173,
    host: "0.0.0.0",
    strictPort: false, // Allow fallback to other ports
    open: false, // Don't auto-open browser
    cors: true,
    hmr: {
      overlay: true,
    },
    proxy: {
      "/api": {
        target: "http://localhost:3100",
        changeOrigin: true,
        secure: false,
      },
      "/ws/hmr": {
        target: "ws://localhost:3100",
        ws: true,
      },
    },
  },
  
  // Optimize dependencies for faster cold start
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-router-dom',
      'monaco-editor',
    ],
    exclude: ['electron'],
  },
});