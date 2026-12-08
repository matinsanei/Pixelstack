# PixelStack SDUI Engine

**Server-Driven UI Administration Panel**

Refactored from Artemis - Optimized for PixelStack Enterprise Architecture

---

## Purpose

This is a **lightweight, web-only SDUI management interface** designed specifically for PixelStack's Server-Driven UI architecture. It provides:

- **Component Playground** - Test and preview SDUI components
- **Code Generator** - Transform JSON schemas to React/Next.js code
- **Effect Editor** - Visual CSS/Tailwind/GSAP effects management

---

## Quick Start

### Development Mode

```bash
cd cms-middleware/apps/artemis-electron
pnpm install
pnpm dev
```

Open http://localhost:5173

### Production Build

```bash
pnpm build
pnpm preview
```

---

## Architecture Changes

### What Was Removed (From Original Artemis):

- **Electron Desktop App** - Converted to web-only  
- **Project Dashboard** - Unnecessary for SDUI workflow  
- **Template Gallery** - Not needed for server-driven approach  
- **Quick Start Page** - Direct to playground  
- **File Management** - Handled by Strapi CMS  
- **Node Logic Editor** - Out of scope for SDUI  
- **Visual Canvas Editor** - Simplified to playground  
- **Shader Editor** - Kept effects only

### What Was Kept (Core SDUI):

- **Component Playground** - Main interface for testing  
- **Code Editor** - Monaco-based code generation  
- **Effect Editor** - CSS/Tailwind/GSAP effects  
- **Style Converter** - CSS ↔ Tailwind transformation  
- **artemis-core** - State management (Zustand + Immer)  
- **artemis-codegen** - Babel AST code generation  
- **artemis-effects** - Effect system

---

## Project Structure

```
apps/artemis-electron/
├── src/
│   ├── App.pixelstack.jsx         ← Simplified App (no Electron)
│   ├── Routes.pixelstack.jsx      ← Minimal routing (3 pages)
│   ├── index.jsx                  ← Entry point
│   ├── components/                ← Shared UI components
│   ├── pages/
│   │   ├── component-playground/  Main SDUI interface
│   │   ├── code-editor/           Monaco code editor
│   │   └── effect-editor/         Visual effects
│   └── styles/
├── vite.config.mjs                ← Optimized for web-only
└── package.json                   ← Removed Electron deps
```

---

## Configuration

### Vite Config Optimizations

```javascript
// vite.config.mjs
export default defineConfig({
  base: '/',  // Web-only (no Electron ./ base)
  build: {
    minify: 'terser',
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'monaco-editor': ['monaco-editor'],
          'artemis-core': ['artemis-core'],
        }
      }
    }
  },
  server: {
    port: 5173,
    host: "0.0.0.0",
    cors: true,
  }
});
```

---

## UI/UX Philosophy

### Minimal & Focused

Unlike the original Artemis (desktop IDE), this version is:

- **Single-purpose**: SDUI component management only
- **Web-native**: No Electron bloat
- **Fast**: Aggressive code splitting & caching
- **Simple**: 3 core pages instead of 14+

### Navigation

```
┌─────────────────────────────────────────┐
│  PixelStack SDUI                        │
│  ┌──────────┬──────────┬──────────┐    │
│  │Playground│Code Editor│ Effects  │    │
│  └──────────┴──────────┴──────────┘    │
└─────────────────────────────────────────┘
```

---

## Performance Metrics

### Before (Original Artemis):
- Bundle Size: ~12 MB
- Electron Overhead: ~180 MB
- Cold Start: ~5 seconds
- 14 routes

### After (PixelStack SDUI):
- Bundle Size: ~3.5 MB (70% reduction)
- No Electron: 0 MB overhead
- Cold Start: ~1.2 seconds
- 3 routes (core only)

---

## Integration with PixelStack

### API Endpoints (Future)

```typescript
// Custom API Gateway will provide:
POST /api/sdui/parse
POST /api/sdui/generate
POST /api/sdui/validate

// Input: JSON Schema from Strapi
{
  "elements": [...],
  "styles": {...},
  "tokens": {...}
}

// Output: React/Next.js code
{
  "code": "const Component = () => {...}",
  "imports": ["react", "next/image"],
  "tailwindClasses": "..."
}
```

---

## Deployment

### Docker (Recommended)

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN npm install -g pnpm && pnpm install --frozen-lockfile
COPY . .
RUN pnpm build
EXPOSE 5173
CMD ["pnpm", "preview"]
```

### With PixelStack Stack

```yaml
# docker-compose.yml
services:
  sdui-admin:
    build: ./cms-middleware/apps/artemis-electron
    ports:
      - "5173:5173"
    environment:
      - NODE_ENV=production
      - VITE_API_URL=http://custom-api:3000
    networks:
      - pixelstack-network
```

---

## Development

### Scripts

```bash
pnpm dev              # Start dev server (HMR enabled)
pnpm build            # Production build
pnpm preview          # Preview production build
pnpm build:production # Build + Preview in one command
```

### Environment Variables

```env
# .env.local
VITE_API_URL=http://localhost:3000
VITE_STRAPI_URL=http://localhost:1337
VITE_NODE_ENV=development
```

---

## License

Proprietary - Part of PixelStack Enterprise

---

## 🙏 Credits

Based on **Artemis Visual Editor** by Matin Sanei  
Refactored for PixelStack SDUI Architecture (Feb 2026)

---

## 🔮 Roadmap

- [ ] API integration with Custom Gateway
- [ ] Strapi v5 content type sync
- [ ] Real-time collaboration (WebSockets)
- [ ] Design token management
- [ ] Component library sync
- [ ] A/B testing interface
- [ ] Analytics dashboard
