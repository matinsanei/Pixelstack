# Plugin System - Complete Test Guide

## ✅ Phase 1: Plugin Installation (COMPLETED)

You've successfully:
- Uploaded a React component
- Converted it to Artemis plugin format
- Registered it in the plugin registry
- Displayed it in Plugin Hub

**Current Status:** 3 plugins loaded
- Hero Banner
- Pixel Button  
- renderWithRouter (newly installed)

---

## 🔄 Phase 2: Plugin Instance Creation (NEXT STEP)

### What is a Plugin Instance?

A **Plugin Instance** is a configured version of a plugin for a specific project with:
- Unique ID
- Project association
- Configuration values
- A/B variant assignment

### How to Create an Instance

#### Option 1: Via API (Recommended for testing)

```bash
curl -X POST http://localhost:3100/api/plugins/install \
  -H "Content-Type: application/json" \
  -d '{
    "pluginId": "renderwithrouter",
    "projectId": "test-project-001",
    "config": {},
    "variant": "A"
  }'
```

#### Option 2: Via Plugin Dashboard UI

1. Click "Manage" on the renderWithRouter plugin
2. Click "Create Instance" button
3. Select project
4. Configure settings
5. Choose A/B variant
6. Save

### Expected Response

```json
{
  "success": true,
  "instance": {
    "id": "inst_abc123",
    "pluginId": "renderwithrouter",
    "projectId": "test-project-001",
    "config": {},
    "variant": "A",
    "createdAt": "2026-02-24T..."
  }
}
```

---

## 🎨 Phase 3: Visual Editor Integration

### Using Plugin in Visual Editor

1. **Open Visual Editor**
   - Navigate to `/visual-editor`

2. **Select an Element**
   - Click on any component in the canvas

3. **Inject Plugin**
   - Right-click on the element
   - Select "Inject Logic Plugin"
   - Choose "renderWithRouter"
   - Select hook point (e.g., "onMount", "render")

4. **Configure Plugin**
   - Set plugin-specific options
   - Preview changes in real-time

5. **Save Changes**
   - Plugin binding is saved to element metadata

---

## 🔨 Phase 4: Code Generation

### Generate Code with Plugin

```bash
curl -X POST http://localhost:3100/api/plugins/generate \
  -H "Content-Type: application/json" \
  -d '{
    "canvasState": {
      "elements": [
        {
          "id": "elem_001",
          "type": "div",
          "pluginBindings": [
            {
              "pluginId": "renderwithrouter",
              "hookName": "render"
            }
          ]
        }
      ]
    },
    "projectId": "test-project-001"
  }'
```

### Expected Generated Code

```tsx
import React from 'react';
import { renderWithRouter } from '@artemis/plugins/renderwithrouter';

function MyComponent() {
  return renderWithRouter(
    <div className="container">
      <h1>My Content</h1>
    </div>
  );
}

export default MyComponent;
```

---

## 🧪 Phase 5: A/B Testing

### Create Multiple Variants

```bash
# Variant A
curl -X POST http://localhost:3100/api/plugins/install \
  -H "Content-Type: application/json" \
  -d '{
    "pluginId": "renderwithrouter",
    "projectId": "test-project-001",
    "config": { "theme": "light" },
    "variant": "A"
  }'

# Variant B
curl -X POST http://localhost:3100/api/plugins/install \
  -H "Content-Type: application/json" \
  -d '{
    "pluginId": "renderwithrouter",
    "projectId": "test-project-001",
    "config": { "theme": "dark" },
    "variant": "B"
  }'
```

### Test Variant Selection

```bash
# User 1 (should get consistent variant)
curl "http://localhost:3100/api/plugins/instances/test-project-001?visitorId=user_123"

# User 2 (may get different variant)
curl "http://localhost:3100/api/plugins/instances/test-project-001?visitorId=user_456"
```

### How A/B Selection Works

1. System hashes `visitorId` using FNV-1a algorithm
2. Hash determines variant (A or B) deterministically
3. Same user always gets same variant
4. ~50% split between variants

---

## 📊 Phase 6: Monitoring & Analytics

### Check Plugin Stats

```bash
curl http://localhost:3100/api/plugins/registry/stats
```

### Expected Response

```json
{
  "success": true,
  "stats": {
    "totalPlugins": 3,
    "totalInstances": 2,
    "byCategory": {
      "ui": 3
    },
    "byStatus": {
      "active": 3
    }
  }
}
```

### View Plugin Instances

```bash
curl http://localhost:3100/api/plugins/instances/test-project-001
```

---

## 🔍 Phase 7: Testing Checklist

### Plugin Installation ✅
- [x] Upload component file
- [x] Component parsed successfully
- [x] Manifest generated
- [x] Plugin registered
- [x] Appears in Plugin Hub

### Plugin Instance Creation ⏳
- [ ] Create instance via API
- [ ] Instance appears in dashboard
- [ ] Config values saved correctly
- [ ] Variant assignment works

### Visual Editor Integration ⏳
- [ ] Plugin appears in inject menu
- [ ] Can bind plugin to element
- [ ] Preview shows plugin effect
- [ ] Binding saved to element

### Code Generation ⏳
- [ ] Generate code with plugin
- [ ] Import statements correct
- [ ] Plugin usage syntax correct
- [ ] Code compiles without errors

### A/B Testing ⏳
- [ ] Create multiple variants
- [ ] Variant selection is deterministic
- [ ] Same user gets same variant
- [ ] Different users get distributed

### Hot-Watcher ⏳
- [ ] New plugin detected automatically
- [ ] Registry updated in real-time
- [ ] WebSocket notification sent
- [ ] Dashboard refreshes automatically

---

## 🐛 Troubleshooting

### Plugin Not Appearing

```bash
# Check hot-watcher status
curl http://localhost:3100/api/plugins/watcher/status

# Refresh registry manually
curl -X POST http://localhost:3100/api/plugins/refresh-registry

# Check logs
docker-compose logs -f artemis-api
```

### Permission Errors

```bash
# Fix permissions
chmod -R 777 cms-middleware/apps/artemis-api/plugins

# Check inside container
docker exec -it pixelstack_artemis_api ls -la /app/plugins
```

### Plugin Not Loading

```bash
# Verify plugin structure
ls -la cms-middleware/apps/artemis-api/plugins/renderwithrouter/

# Check manifest
cat cms-middleware/apps/artemis-api/plugins/renderwithrouter/manifest.json
```

---

## 🎯 Next Steps

1. **Create Plugin Instance** (immediate next step)
   ```bash
   curl -X POST http://localhost:3100/api/plugins/install \
     -H "Content-Type: application/json" \
     -d '{
       "pluginId": "renderwithrouter",
       "projectId": "test-project-001",
       "config": {},
       "variant": "A"
     }'
   ```

2. **Test in Visual Editor**
   - Open visual editor
   - Try injecting the plugin

3. **Generate Code**
   - Create a simple component
   - Bind the plugin
   - Generate and review code

4. **Test A/B Variants**
   - Create variant B
   - Test with different user IDs

5. **Monitor Performance**
   - Check plugin stats
   - Review usage analytics

---

## 📚 Documentation References

- [CMD_AB_README.md](./CMD_AB_README.md) - Full APP specification
- [PHASE-26-COMPLETE.md](./cms-middleware/apps/artemis-electron/PHASE-26-COMPLETE.md) - Plugin Installer docs
- [Plugin Dashboard](./cms-middleware/apps/artemis-electron/src/pages/plugin-dashboard/index.jsx)
- [Plugin Installer](./cms-middleware/apps/artemis-electron/src/pages/plugin-installer/index.tsx)

---

**Current Progress:** Phase 1 Complete ✅  
**Next Phase:** Phase 2 - Plugin Instance Creation 🔄
