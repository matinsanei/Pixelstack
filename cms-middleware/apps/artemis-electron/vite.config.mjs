import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import tagger from "@dhiwise/component-tagger";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig({
  // Base path for Electron
  base: process.env.ELECTRON === 'true' ? './' : '/',
  
  // Build configuration
  build: {
    outDir: "dist",
    chunkSizeWarningLimit: 2000,
    // Generate sourcemaps for debugging
    sourcemap: process.env.NODE_ENV === 'development',
    rollupOptions: {
      output: {
        manualChunks: {
          'monaco-editor': ['monaco-editor'],
        },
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
  plugins: [tsconfigPaths(), react(), tagger()],
  
  // Define global variables for browser compatibility
  define: {
    'process.env': {},
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'development'),
  },
  
  // Dev server configuration
  server: {
    port: 5173,
    host: "0.0.0.0",
    strictPort: true,
    allowedHosts: ['.amazonaws.com', '.builtwithrocket.new']
  },
  
  // Optimize dependencies
  optimizeDeps: {
    include: ['monaco-editor'],
  },
});