import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import tagger from "@dhiwise/component-tagger";

// https://vitejs.dev/config/
export default defineConfig({
  // base path must match nginx location /admin-panel/
  base: '/admin-panel/',
  // This changes the out put dir from dist to build
  // comment this out if that isn't relevant for your project
  build: {
    outDir: "build",
    chunkSizeWarningLimit: 2000,
  },
  plugins: [tsconfigPaths(), react(), tagger()],
  server: {
    port: "4028",
    host: "0.0.0.0",
    strictPort: true,
    // Allow local development hostnames + production/test hostnames used by IgniteStack
    allowedHosts: [
      'admin.ignitestack.cloud',
      'ignitestack.cloud',
      'all',
      '.amazonaws.com',
      '.builtwithrocket.new',
    ],
    // Proxy configuration to handle CORS issues
    proxy: {
      '/graphql': {
        target: 'http://api-saleor.ignitestack.cloud',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/graphql/, '/graphql')
      },
      '/api': {
        target: 'http://api.ignitestack.cloud',
        changeOrigin: true,
        secure: false
      }
    }
  }
});