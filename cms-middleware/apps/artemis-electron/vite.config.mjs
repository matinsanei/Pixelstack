import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
// import tsconfigPaths from "vite-tsconfig-paths";
// import tagger from "@dhiwise/component-tagger";
import path from "path";
import fs from "fs";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Single source of truth: DOMAIN_NAME in root .env
  const rootEnvPath = path.resolve(__dirname, '../../../.env');
  let domain = 'ghaemplast.com';
  try {
    if (fs.existsSync(rootEnvPath)) {
      const c = fs.readFileSync(rootEnvPath, 'utf-8');
      const m = c.match(/^DOMAIN_NAME\s*=\s*(.+)$/m);
      if (m) domain = m[1].trim();
    }
  } catch {}
  const env = loadEnv(mode, process.cwd(), '');
  const derivedApi = env.VITE_API_URL || '';
  const derivedCustom = env.VITE_CUSTOM_API_URL || `https://api.${domain}`;
  const derivedAdmin = env.VITE_ADMIN_URL || `https://admin.${domain}`;

  return {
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
    chunkSizeWarningLimit: 600,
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
        // Fine-grained code splitting — keeps main bundle < 300kb
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react-dom') || id.includes('react-router')) return 'react-vendor';
            if (id.includes('react') && !id.includes('react-')) return 'react-vendor';
            if (id.includes('monaco-editor') || id.includes('@monaco-editor')) return 'monaco';
            if (id.includes('@codemirror') || id.includes('codemirror')) return 'codemirror';
            if (id.includes('framer-motion')) return 'framer';
            if (id.includes('tldraw') || id.includes('perfect-freehand') || id.includes('@artemis/canvas') || id.includes('@artemis/editor')) return 'canvas';
            if (id.includes('three') || id.includes('@react-three')) return 'three';
            if (id.includes('recharts') || id.includes('d3')) return 'charts';
            if (id.includes('katex')) return 'katex';
            if (id.includes('lucide')) return 'icons';
            if (id.includes('reactflow') || id.includes('react-virtuoso') || id.includes('react-resizable')) return 'ui-heavy';
            if (id.includes('@radix-ui') || id.includes('sonner') || id.includes('react-hot-toast')) return 'ui';
            if (id.includes('zustand') || id.includes('redux') || id.includes('@reduxjs')) return 'state';
            if (id.includes('artemis-core') || id.includes('@artemis/core')) return 'artemis-core';
            if (id.includes('axios') || id.includes('socket.io')) return 'network';
            return 'vendor';
          }
          // Split large local pages into own chunks via dynamic import (lazy)
          if (id.includes('src/pages/ai-generator')) return 'ai-generator';
          if (id.includes('src/pages/component-vault')) return 'vault';
          if (id.includes('src/pages/plugin-dashboard')) return 'plugins';
          if (id.includes('src/pages/instructions')) return 'docs';
          if (id.includes('src/pages/project-dashboard')) return 'dashboard';
          if (id.includes('src/pages/settings')) return 'settings';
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
  
  // Define global variables for browser compatibility + dynamic domain
  define: {
    'process.env': {},
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'development'),
    'import.meta.env.VITE_API_URL': JSON.stringify(derivedApi),
    'import.meta.env.VITE_CUSTOM_API_URL': JSON.stringify(derivedCustom),
    'import.meta.env.VITE_ADMIN_URL': JSON.stringify(derivedAdmin),
    'import.meta.env.VITE_DOMAIN_NAME': JSON.stringify(domain),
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
        target: "http://localhost:3100",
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
  };
});
