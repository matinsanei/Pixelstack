# 🎨 Artemis Reverse-Plugin Engine

> **Transform any React component into an Artemis plugin in under 2 seconds**

## Overview

The Reverse-Plugin Engine automatically converts existing React components (.tsx/.jsx files) into fully-functional Artemis plugins with:

- 🔍 **AST Parsing** - Extracts component metadata automatically
- 🔄 **Hot Sync** - Instant availability via Docker shared volumes
- 📡 **WebSocket Events** - Real-time UI updates without refresh
- 🛡️ **Error Boundaries** - Safe component isolation
- 🎯 **Type Safety** - Full TypeScript support

## Architecture

```
Upload Card.tsx
      ↓
[Artemis API] Parse with ts-morph → Generate manifest → Save to Docker volume
      ↓
[Hot-Watcher] Detect file → Cache in Redis → Emit WebSocket event
      ↓
[Frontend] Receive event → Update sidebar → Next.js hot reload
      ↓
Component ready in Visual Editor! ✨
```

## Quick Start

### 1. Upload Component

```bash
curl -X POST http://localhost:3100/api/plugins/upload \
  -F "file=@Card.tsx" \
  -F "version=1.0.0"
```

### 2. Watch Magic Happen

```bash
# Check live registry
curl http://localhost:3100/api/plugins/live-registry
```

### 3. Listen for Events (Frontend)

```typescript
const socket = io('http://localhost:3100');
socket.on('plugin-event', (event) => {
  if (event.type === 'PLUGIN_ADDED') {
    addPluginToSidebar(event.plugin);
  }
});
```

## What Gets Generated?

### Input: Your Component
```tsx
/**
 * @component Card
 * @category ui
 */
interface CardProps {
  title: string;
  description?: string;
}

export const Card: React.FC<CardProps> = ({ title, description }) => (
  <div className="card">
    <h2>{title}</h2>
    {description && <p>{description}</p>}
  </div>
);
```

### Output: Plugin Structure
```
/app/plugins/card-plugin/
├── Card.tsx (wrapped with ErrorBoundary + HOC)
├── plugin.json (auto-generated manifest)
└── README.md (documentation)
```

### Generated Manifest
```json
{
  "name": "card-plugin",
  "displayName": "Card",
  "version": "1.0.0",
  "category": "ui",
  "schema": {
    "inputs": [
      { "id": "title", "type": "text", "required": true },
      { "id": "description", "type": "text", "required": false }
    ]
  }
}
```

## Key Features

### 🔍 AST-Based Parsing (ts-morph)
- Extracts component name, props, JSDoc
- Detects TypeScript types automatically
- Analyzes imports and dependencies

### 🔥 Hot-Watcher (chokidar)
- Monitors `/app/plugins` directory
- Detects file changes in real-time
- Pushes metadata to Redis cache

### 📡 WebSocket Events
- `PLUGIN_ADDED` - New plugin detected
- `PLUGIN_REMOVED` - Plugin deleted
- `PLUGIN_UPDATED` - Manifest changed

### 🛡️ Error Boundaries
- Catches component errors gracefully
- Shows user-friendly error UI
- Reports to monitoring services

### 🎯 HOC Injection
- `withArtemisData` - Injects runtime context
- `ArtemisProvider` - Global state management
- `useArtemis` - React hook for plugins

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/plugins/live-registry` | Get all plugins (cached) |
| GET | `/api/plugins/:id` | Get specific plugin |
| POST | `/api/plugins/upload` | Upload component file |
| POST | `/api/plugins/parse` | Parse without saving |
| POST | `/api/plugins/refresh-registry` | Force refresh |
| GET | `/api/plugins/categories` | Group by category |
| GET | `/api/plugins/search-live` | Search with filters |
| GET | `/api/plugins/watcher/status` | Hot-watcher status |

## Docker Integration

### Shared Volume
```yaml
volumes:
  plugins-shared:
    # Artemis: /app/plugins (write)
    # Frontend: /app/src/components/plugins (read-only)
```

### File Permissions
- Artemis API: Read + Write
- Web Frontend: Read-only
- Shared across containers

## Performance

- ⚡ Parse Time: ~50-100ms
- 💾 Save Time: ~10-20ms
- 👀 Watch Detection: ~500-1000ms
- 🚀 Redis Cache: ~5ms
- 📡 WebSocket: ~10-50ms
- **Total: < 2 seconds from upload to sidebar**

## Use Cases

### 1. Component Library Migration
Convert your entire React component library to Artemis plugins:
```bash
for file in components/*.tsx; do
  curl -X POST http://localhost:3100/api/plugins/upload -F "file=@$file"
done
```

### 2. Third-Party Components
Import components from npm packages:
```bash
# Download component from npm
npm pack @company/design-system
tar -xf company-design-system-1.0.0.tgz
cd package/src/Button

# Upload to Artemis
curl -X POST http://localhost:3100/api/plugins/upload -F "file=@Button.tsx"
```

### 3. Rapid Prototyping
Drop components during development and see them immediately:
```bash
# Create component
echo 'export const Widget = () => <div>Widget</div>' > Widget.tsx

# Upload
curl -X POST http://localhost:3100/api/plugins/upload -F "file=@Widget.tsx"

# Available in 2 seconds!
```

## Frontend Integration

### React Hook
```typescript
import { usePluginRegistry } from '@/hooks/usePluginRegistry';

function ComponentPalette() {
  const { plugins, loading } = usePluginRegistry();

  return (
    <div className="palette">
      {plugins.map(plugin => (
        <PluginCard 
          key={plugin.id}
          plugin={plugin}
          onDragStart={() => handleDrag(plugin)}
        />
      ))}
    </div>
  );
}
```

### WebSocket Listener
```typescript
useEffect(() => {
  const socket = io(process.env.NEXT_PUBLIC_API_URL);

  socket.on('plugin-event', (event) => {
    switch (event.type) {
      case 'PLUGIN_ADDED':
        toast.success(`New plugin: ${event.plugin.name}`);
        refetchPlugins();
        break;
      case 'PLUGIN_REMOVED':
        toast.info(`Plugin removed: ${event.plugin.name}`);
        refetchPlugins();
        break;
    }
  });

  return () => socket.disconnect();
}, []);
```

## Files Created

### Core Services
- `src/services/reverse-plugin.service.ts` (600+ lines)
- `src/services/hot-watcher.service.ts` (550+ lines)

### API Routes
- `src/routes/plugin.routes.ts` (extended with 8 new endpoints)

### Core Components
- `src/core/index.tsx` (ErrorBoundary + HOC, 500+ lines)

### Configuration
- `docker-compose.yml` (updated with shared volume)
- `package.json` (added ts-morph, chokidar, multer)

### Documentation
- `PHASE-26-COMPLETE.md` (comprehensive guide)
- `PHASE-26-QUICK-START.md` (quick start guide)
- `REVERSE-PLUGIN-README.md` (this file)

## Benefits

✅ **Zero Configuration** - No manual manifest creation  
✅ **Type Safety** - TypeScript types preserved  
✅ **Real-time** - WebSocket events for instant updates  
✅ **Error Resilient** - Error boundaries prevent crashes  
✅ **Hot Reload** - Next.js automatically recompiles  
✅ **Scalable** - Redis cache for fast lookups  
✅ **Developer Friendly** - Drop file, it works  

## Troubleshooting

### Hot-Watcher Not Running?
```bash
# Check status
curl http://localhost:3100/api/plugins/watcher/status

# Check logs
docker logs pixelstack_artemis_api | grep -i "hot-watcher"
```

### WebSocket Not Connecting?
```bash
# Test connection
curl -i -N -H "Connection: Upgrade" -H "Upgrade: websocket" \
  http://localhost:3100/ws/hmr
```

### Component Not Parsing?
```bash
# Test parse endpoint
curl -X POST http://localhost:3100/api/plugins/parse \
  -H "Content-Type: application/json" \
  -d '{"code": "export const Test = () => <div>Test</div>", "fileName": "Test.tsx"}'
```

## Next Steps

1. **Admin UI** - Build drag-and-drop interface
2. **Marketplace** - Share plugins across teams
3. **Versioning** - Git integration for plugins
4. **Analytics** - Track plugin usage
5. **AI Enhancement** - Auto-generate descriptions

## Resources

- 📚 [Complete Documentation](./PHASE-26-COMPLETE.md)
- 🚀 [Quick Start Guide](./PHASE-26-QUICK-START.md)
- 🔧 [API Reference](./cms-middleware/apps/artemis-api/README.md)

---

**Built with ❤️ by the Artemis Team**  
*Making component integration magical since 2026*
