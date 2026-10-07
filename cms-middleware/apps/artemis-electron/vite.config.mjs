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
        // Conservative splitting — keep React together to avoid __SECRET_INTERNALS error
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'monaco': ['monaco-editor', '@monaco-editor/react'],
          'katex': ['katex'],
          'three': ['three'],
          'codemirror': ['@codemirror/view', '@codemirror/state', '@codemirror/commands'],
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
      // TEMP vendor: real `ogl` package until `pnpm add ogl` runs under pnpm 10
      // (see src/vendor/README.md). Byte-identical to ogl@1.0.11 npm tarball.
      'ogl': path.resolve(__dirname, './src/vendor/ogl/index.js'),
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
