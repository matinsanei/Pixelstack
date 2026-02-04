# Phase 26: Quick Start Guide

## 🚀 Getting Started

### 1. Install Dependencies

```bash
cd cms-middleware/apps/artemis-api
pnpm install
```

**New packages added:**
- `ts-morph` - AST parsing for React components
- `chokidar` - File system watching
- `multer` - File upload handling

### 2. Start Services

```bash
# From project root
docker-compose up -d artemis-api web-frontend
```

**What starts:**
- Artemis API on port 3100 (with hot-watcher)
- Web Frontend (Next.js)
- Redis (for caching)
- PostgreSQL (for persistence)

### 3. Verify Hot-Watcher Status

```bash
curl http://localhost:3100/api/plugins/watcher/status
```

**Expected Response:**
```json
{
  "success": true,
  "isRunning": true,
  "pluginCount": 0,
  "pluginsDir": "/app/plugins",
  "timestamp": "2026-02-04T..."
}
```

## 📤 Upload Your First Component

### Method 1: cURL Upload

```bash
# Create a simple Card component
cat > Card.tsx << 'EOF'
/**
 * @component Card
 * @category ui
 * @description A beautiful card component
 */
interface CardProps {
  /** Card title */
  title: string;
  /** Card description */
  description?: string;
}

export const Card: React.FC<CardProps> = ({ title, description }) => {
  return (
    <div className="card">
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
};
EOF

# Upload to Artemis
curl -X POST http://localhost:3100/api/plugins/upload \
  -F "file=@Card.tsx" \
  -F "version=1.0.0" \
  -F "author=YourName" \
  -F "license=MIT"
```

### Method 2: Direct File Drop (Docker Volume)

```bash
# Access Artemis API container
docker exec -it pixelstack_artemis_api bash

# Create plugin directory
mkdir -p /app/plugins/card-plugin

# Copy your component
cat > /app/plugins/card-plugin/Card.tsx << 'EOF'
export const Card = ({ title }) => <div className="card">{title}</div>;
EOF

# Create manifest
cat > /app/plugins/card-plugin/plugin.json << 'EOF'
{
  "name": "card-plugin",
  "version": "1.0.0",
  "displayName": "Card Component",
  "description": "A simple card component",
  "category": "ui",
  "entry": "./Card.tsx"
}
EOF

# Exit container - hot-watcher will detect automatically!
exit
```

## 📊 Verify Plugin Registration

### Check Live Registry

```bash
curl http://localhost:3100/api/plugins/live-registry
```

**Expected Response:**
```json
{
  "success": true,
  "plugins": [
    {
      "id": "card-plugin",
      "manifest": {
        "name": "card-plugin",
        "displayName": "Card Component",
        "version": "1.0.0",
        ...
      },
      "path": "/app/plugins/card-plugin",
      "status": "active",
      "addedAt": "2026-02-04T..."
    }
  ],
  "count": 1
}
```

### Check Redis Cache

```bash
# Access Redis container
docker exec -it pixelstack_redis redis-cli

# List all plugin keys
KEYS artemis:plugin:*

# Get specific plugin
GET artemis:plugin:card-plugin

# Exit Redis
exit
```

## 🔌 Frontend WebSocket Integration

### Connect to WebSocket

```typescript
// In your Admin Panel or Frontend app
import io from 'socket.io-client';

const socket = io('http://localhost:3100');

// Listen for plugin events
socket.on('plugin-event', (event) => {
  console.log('Plugin event:', event);
  
  switch (event.type) {
    case 'PLUGIN_ADDED':
      console.log('New plugin added:', event.plugin.name);
      // Update sidebar, add to component palette, etc.
      addPluginToUI(event.plugin);
      break;
      
    case 'PLUGIN_REMOVED':
      console.log('Plugin removed:', event.plugin.name);
      // Remove from UI
      removePluginFromUI(event.plugin.id);
      break;
      
    case 'PLUGIN_UPDATED':
      console.log('Plugin updated:', event.plugin.name);
      // Refresh plugin data
      refreshPlugin(event.plugin.id);
      break;
  }
});

// Connection status
socket.on('connect', () => {
  console.log('WebSocket connected');
});

socket.on('disconnect', () => {
  console.log('WebSocket disconnected');
});
```

### React Hook Example

```typescript
import { useEffect, useState } from 'react';
import io from 'socket.io-client';

export function usePluginRegistry() {
  const [plugins, setPlugins] = useState([]);
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    // Connect to WebSocket
    const ws = io('http://localhost:3100');
    setSocket(ws);

    // Fetch initial plugins
    fetch('http://localhost:3100/api/plugins/live-registry')
      .then(res => res.json())
      .then(data => setPlugins(data.plugins));

    // Listen for updates
    ws.on('plugin-event', (event) => {
      if (event.type === 'PLUGIN_ADDED') {
        setPlugins(prev => [...prev, event.plugin]);
      } else if (event.type === 'PLUGIN_REMOVED') {
        setPlugins(prev => prev.filter(p => p.id !== event.plugin.id));
      }
    });

    return () => {
      ws.disconnect();
    };
  }, []);

  return { plugins, socket };
}

// Usage in component
function ComponentSidebar() {
  const { plugins } = usePluginRegistry();

  return (
    <div className="sidebar">
      <h3>Available Plugins ({plugins.length})</h3>
      {plugins.map(plugin => (
        <div key={plugin.id} className="plugin-item">
          {plugin.manifest.displayName}
        </div>
      ))}
    </div>
  );
}
```

## 🧪 Test the Complete Flow

### Step 1: Upload Component
```bash
curl -X POST http://localhost:3100/api/plugins/upload \
  -F "file=@Card.tsx"
```

### Step 2: Check Logs (Watch Real-time)
```bash
# Artemis API logs
docker logs -f pixelstack_artemis_api

# Look for:
# 🔍 Parsing component file
# ✅ Component parsed successfully
# 📦 New plugin detected
# 💾 Plugin cached in Redis
# 📡 WebSocket event emitted
```

### Step 3: Verify in Browser
```javascript
// Open browser console
// Connect to WebSocket
const socket = io('http://localhost:3100');
socket.on('plugin-event', console.log);

// Upload component via UI or API
// Watch console for real-time events!
```

### Step 4: Verify File System
```bash
# List plugins directory
docker exec pixelstack_artemis_api ls -la /app/plugins

# Should see:
# drwxr-xr-x card-plugin/
#   - Card.tsx
#   - plugin.json
#   - README.md
```

### Step 5: Verify Next.js
```bash
# Check if Next.js detected the file
docker logs pixelstack_web_frontend | grep -i "compiling"

# Should see:
# Compiling /src/components/plugins/card-plugin/Card.tsx
```

## 📋 API Endpoints Quick Reference

```bash
# Get all plugins (live)
GET /api/plugins/live-registry

# Get plugin by ID
GET /api/plugins/:pluginId

# Upload component
POST /api/plugins/upload
  - Form-data: file, version, author, license

# Parse component (preview)
POST /api/plugins/parse
  - Body: { code, fileName }

# Refresh registry
POST /api/plugins/refresh-registry

# Search plugins
GET /api/plugins/search-live?q=button&category=ui

# Get categories
GET /api/plugins/categories

# Hot-watcher status
GET /api/plugins/watcher/status
```

## 🔍 Debugging

### Hot-Watcher Not Detecting Files?

```bash
# Check hot-watcher logs
docker logs pixelstack_artemis_api | grep -i "hot-watcher"

# Manually trigger refresh
curl -X POST http://localhost:3100/api/plugins/refresh-registry

# Check file permissions
docker exec pixelstack_artemis_api ls -la /app/plugins
```

### WebSocket Not Connecting?

```bash
# Test WebSocket endpoint
curl -i -N \
  -H "Connection: Upgrade" \
  -H "Upgrade: websocket" \
  -H "Sec-WebSocket-Version: 13" \
  -H "Sec-WebSocket-Key: test" \
  http://localhost:3100/ws/hmr

# Check WebSocket service
docker exec pixelstack_artemis_api cat /app/logs/server.log | grep -i websocket
```

### Redis Cache Issues?

```bash
# Check Redis connection
docker exec pixelstack_artemis_api curl -f http://localhost:6379/ping

# Clear Redis cache
docker exec pixelstack_redis redis-cli FLUSHDB

# Refresh registry
curl -X POST http://localhost:3100/api/plugins/refresh-registry
```

### Component Not Parsing?

```bash
# Try parse endpoint (returns detailed error)
curl -X POST http://localhost:3100/api/plugins/parse \
  -H "Content-Type: application/json" \
  -d '{
    "code": "YOUR_COMPONENT_CODE_HERE",
    "fileName": "Test.tsx"
  }'

# Check syntax errors in component
# Ensure valid TypeScript/React syntax
```

## 📦 Example Components

### Button Component
```tsx
/**
 * @component Button
 * @category ui
 * @description A customizable button component
 */
interface ButtonProps {
  /** Button label */
  label: string;
  /** Button variant */
  variant?: 'primary' | 'secondary' | 'danger';
  /** Click handler */
  onClick?: () => void;
}

export const Button: React.FC<ButtonProps> = ({
  label,
  variant = 'primary',
  onClick
}) => {
  return (
    <button 
      className={`btn btn-${variant}`}
      onClick={onClick}
    >
      {label}
    </button>
  );
};
```

### Alert Component
```tsx
/**
 * @component Alert
 * @category feedback
 * @description Display important messages
 */
interface AlertProps {
  /** Alert message */
  message: string;
  /** Alert type */
  type?: 'success' | 'warning' | 'error' | 'info';
  /** Show close button */
  closable?: boolean;
}

export const Alert: React.FC<AlertProps> = ({
  message,
  type = 'info',
  closable = false
}) => {
  const [visible, setVisible] = React.useState(true);

  if (!visible) return null;

  return (
    <div className={`alert alert-${type}`}>
      <span>{message}</span>
      {closable && (
        <button onClick={() => setVisible(false)}>×</button>
      )}
    </div>
  );
};
```

## 🎉 Success!

If you've made it this far and:
- ✅ Hot-watcher is running
- ✅ Component uploaded successfully
- ✅ Plugin appears in live registry
- ✅ WebSocket events received
- ✅ Next.js detected file change

**Congratulations! Phase 26 is working perfectly! 🚀**

---

## 📚 Next Steps

1. **Build Admin UI:** Create drag-and-drop interface for plugins
2. **Component Marketplace:** Share plugins across teams
3. **Version Control:** Integrate with Git
4. **Analytics:** Track plugin usage
5. **AI Enhancement:** Auto-generate descriptions

---

**Need Help?** Check [PHASE-26-COMPLETE.md](./PHASE-26-COMPLETE.md) for detailed documentation.
