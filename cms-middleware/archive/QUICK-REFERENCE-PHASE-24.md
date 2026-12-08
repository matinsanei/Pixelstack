# ⚡ Phase 24 Quick Reference

**Global Token System & Multi-Tenant Isolation**

---

## 🚀 Quick Start

### 1. Create Project
```bash
curl -X POST http://localhost:3000/api/projects \
  -H "X-User-Id: your-user-id" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "My E-Commerce Store",
    "settings": {
      "domain": "mystore.com",
      "features": {
        "hotReload": true,
        "collaboration": true
      }
    }
  }'
```

### 2. Create Theme
```bash
curl -X POST http://localhost:3000/api/themes \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Brand Theme",
    "projectId": "your-project-id",
    "tokens": {
      "colors": {
        "primary": "#2563eb",
        "secondary": "#8b5cf6",
        "accent": "#f59e0b"
      },
      "radius": 3,
      "typography": {
        "fontFamily": "Inter",
        "scale": 1.2
      }
    }
  }'
```

### 3. Publish Theme
```bash
curl -X POST http://localhost:3000/api/themes/{themeId}/publish
```

---

## 📦 Component Discovery

### Mark Component as Injectable
```tsx
/**
 * @artemis-injectable
 * @artemis-config {
 *   "category": "product",
 *   "description": "Product card component",
 *   "presets": ["default", "featured"]
 * }
 */
export const ProductCard = ({ title, price, image }) => {
  return (
    <div className="bg-[var(--surface)] rounded-[var(--radius)]">
      <img src={image} alt={title} />
      <h3 className="text-[var(--text)]">{title}</h3>
      <p className="text-[var(--primary)]">${price}</p>
    </div>
  );
};
```

### Scan Components
```typescript
import { ComponentDiscoveryService } from './services/component-discovery.service';

const scanner = new ComponentDiscoveryService({
  rootDir: 'ghaem-plastic-project/apps/web/src/components',
});

const components = await scanner.scan();
console.log(`Discovered ${components.length} components`);
```

---

## 🎨 Theme Token Structure

```typescript
{
  "colors": {
    "primary": "#2563eb",
    "secondary": "#8b5cf6",
    "accent": "#f59e0b",
    "surface": "#ffffff",
    "text": "#1f2937",
    "background": "#f9fafb",
    "border": "#e5e7eb",
    "error": "#ef4444",
    "success": "#10b981",
    "warning": "#f59e0b"
  },
  "radius": 3, // 0=none, 1=sm, 2=md, 3=lg, 4=xl, 5=full
  "typography": {
    "fontFamily": "Inter",
    "scale": 1.2,
    "headingWeight": 700,
    "bodyWeight": 400
  },
  "spacing": {
    "unit": 4,
    "scale": 1.5
  },
  "shadows": {
    "sm": "0 1px 2px rgba(0,0,0,0.05)",
    "md": "0 4px 6px rgba(0,0,0,0.1)",
    "lg": "0 10px 15px rgba(0,0,0,0.15)"
  }
}
```

---

## 🔌 API Endpoints

### Projects
```
GET    /api/projects              # List all projects
POST   /api/projects              # Create project
GET    /api/projects/:id          # Get project
PUT    /api/projects/:id          # Update project
DELETE /api/projects/:id          # Archive project
DELETE /api/projects/:id/hard     # Hard delete
GET    /api/projects/:id/canvas   # Get canvas state
POST   /api/projects/:id/canvas   # Save canvas state
GET    /api/projects/:id/theme    # Get active theme
PUT    /api/projects/:id/theme    # Set active theme
```

### Themes
```
GET    /api/themes                    # List themes
POST   /api/themes                    # Create theme
GET    /api/themes/:id                # Get theme
PUT    /api/themes/:id                # Update theme
DELETE /api/themes/:id                # Delete theme
POST   /api/themes/:id/publish        # Publish theme
GET    /api/themes/:id/history        # Get version history
POST   /api/themes/:id/restore/:ver   # Restore version
```

---

## 💻 Code Generation

### Generate Token-Aware TSX
```typescript
import { TokenAwareGenerator } from './generators/token-aware-generator';
import { ThemeRegistryService } from './services/theme-registry.service';

const themeService = new ThemeRegistryService(pool, redis);
const generator = new TokenAwareGenerator(themeService);

const tsx = await generator.generateTokenAwareTSX(element, {
  projectId: 'your-project-id',
  useVariables: true,
});

// Output:
// <PixelButton 
//   className="bg-[var(--primary)] text-[var(--surface)] rounded-[var(--radius)]"
// />
```

---

## 🌐 WebSocket Real-Time Preview

### Client Setup
```javascript
const ws = new WebSocket('ws://localhost:3000/theme-preview');

ws.onopen = () => {
  console.log('Connected to theme preview');
};

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  
  if (data.type === 'theme-changed') {
    // Apply CSS variables
    Object.entries(data.cssVariables).forEach(([key, value]) => {
      document.documentElement.style.setProperty(key, value);
    });
  }
};

// Send theme update
ws.send(JSON.stringify({
  type: 'theme-update',
  projectId: 'your-project-id',
  tokens: { ... },
}));
```

---

## 🗄️ Database Schema

### Projects Table
```sql
CREATE TABLE projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  owner_id TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  settings JSONB DEFAULT '{}'::jsonb,
  status TEXT DEFAULT 'active'
);
```

### Theme Vault Table
```sql
CREATE TABLE theme_vault (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  tokens JSONB NOT NULL,
  is_published BOOLEAN DEFAULT false,
  version INTEGER DEFAULT 1,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

### Canvas States Table
```sql
CREATE TABLE canvas_states (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  state JSONB NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

---

## 🎯 Common Use Cases

### 1. Switch Theme in Real-Time
```typescript
// Update theme
await themeService.updateTheme(themeId, {
  tokens: {
    colors: {
      primary: '#ef4444', // Change to red
    },
  },
});

// Broadcast to all connected clients
ws.broadcast({
  type: 'theme-changed',
  cssVariables: {
    '--primary': '#ef4444',
  },
});
```

### 2. Create Multi-Tenant Projects
```typescript
// Client 1: Ghaem Plastic
const ghaemProject = await projectService.createProject(
  'Ghaem Plastic',
  'user-123',
  { domain: 'ghaem-plastic.com' }
);

// Client 2: Tech Startup
const techProject = await projectService.createProject(
  'Tech Startup',
  'user-456',
  { domain: 'techstartup.io' }
);

// Each has isolated:
// - canvasState
// - theme registry
// - publish directory
```

### 3. Auto-Discover Components
```typescript
const scanner = new ComponentDiscoveryService();

// Initial scan
const components = await scanner.scan();

// Watch for changes
scanner.watch(async (updatedComponents) => {
  console.log(`Found ${updatedComponents.length} components`);
  await scanner.registerComponents(updatedComponents);
});
```

---

## 🔧 Configuration

### Initialize Services
```typescript
import { Pool } from 'pg';
import Redis from 'ioredis';
import { ThemeRegistryService } from './services/theme-registry.service';
import { ProjectIsolationService } from './services/project-isolation.service';
import { ComponentDiscoveryService } from './services/component-discovery.service';

// Database connections
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const redis = new Redis(process.env.REDIS_URL);

// Initialize services
const themeService = new ThemeRegistryService(pool, redis);
const projectService = new ProjectIsolationService(pool, redis);
const scanner = new ComponentDiscoveryService();

// Initialize database tables
await themeService.initialize();
await projectService.initialize();
```

---

## 📊 Performance Tips

### 1. Use Redis Caching
```typescript
// Themes are cached for 5 minutes
const theme = await themeService.getTheme(themeId);
// Second call hits cache (instant)
```

### 2. Batch Component Scans
```typescript
// Don't scan on every file change
const debounce = (fn, delay) => {
  let timeout;
  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn(...args), delay);
  };
};

const debouncedScan = debounce(() => scanner.scan(), 1000);
```

### 3. Project-Scoped Queries
```typescript
// Always include projectId for efficient queries
const canvasState = await pool.query(
  'SELECT * FROM canvas_states WHERE project_id = $1',
  [projectId]
);
```

---

## 🐛 Troubleshooting

### Theme Not Updating
```bash
# Check Redis cache
redis-cli GET theme:{themeId}

# Clear cache
redis-cli DEL theme:{themeId}
```

### Component Discovery Not Working
```bash
# Check comment tag
grep -r "@artemis-injectable" ./src/components

# Check scanner config
console.log(scanner.config);
```

### WebSocket Not Connecting
```bash
# Check WebSocket port
netstat -an | grep 3000

# Check CORS settings
```

---

## 📚 Resources

- [Full Documentation](PHASE-24-COMPLETE.md)
- [Architecture Guide](ARCHITECTURE.md)
- [Component Discovery Examples](examples/component-discovery/)
- [Theme Token Presets](examples/theme-presets/)

---

**Phase 24: Global Token System & Multi-Tenant Isolation** ✅
