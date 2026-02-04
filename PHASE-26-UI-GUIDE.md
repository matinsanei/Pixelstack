# Phase 26 UI Usage Guide

## 🎨 Visual Editor Integration

### 1. Access Plugin Hub

Navigate to the Plugin Dashboard in Artemis Electron:

```
URL: http://localhost:5173/plugins
Route: /plugins
Component: PluginDashboard
```

### 2. Upload Component UI Flow

```
┌────────────────────────────────────────────────────────────┐
│  Plugin Hub                                          [Live] │
│  Manage and configure your Artemis plugins • 12 plugins    │
│                                                             │
│  [Refresh] [Upload Component] [Create Plugin]              │
└────────────────────────────────────────────────────────────┘

Click "Upload Component" →

┌────────────────────────────────────────────────────────────┐
│  Upload React Component                               [×]   │
│  Convert any React component into an Artemis plugin        │
├────────────────────────────────────────────────────────────┤
│                                                             │
│     ╔═══════════════════════════════════════════╗          │
│     ║                                           ║          │
│     ║            📄                             ║          │
│     ║    Drag & Drop React Component            ║          │
│     ║                                           ║          │
│     ║  or click to browse files                 ║          │
│     ║  (.jsx, .tsx, .js, .ts)                   ║          │
│     ║                                           ║          │
│     ║         [Select File]                     ║          │
│     ║                                           ║          │
│     ╚═══════════════════════════════════════════╝          │
│                                                             │
│  What happens next?                                         │
│  • AST parsing extracts component metadata                 │
│  • Props, state, and hooks are analyzed                    │
│  • Plugin manifest is generated automatically              │
│  • Component wrapped with Error Boundary & HOC             │
│  • Saved to Docker shared volume (/app/plugins)            │
│  • Instantly available in Visual Editor                    │
│                                                             │
├────────────────────────────────────────────────────────────┤
│                                        [Cancel]             │
└────────────────────────────────────────────────────────────┘
```

### 3. Upload Success State

```
┌────────────────────────────────────────────────────────────┐
│  Upload React Component                               [×]   │
├────────────────────────────────────────────────────────────┤
│                                                             │
│  ✅ Plugin Created Successfully!                            │
│  Your component has been converted to an Artemis plugin    │
│  and is now available in the Visual Editor                 │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ Plugin Information                                   │  │
│  ├──────────────────────────────────────────────────────┤  │
│  │ Plugin Name:     TestButton                          │  │
│  │ Category:        buttons                             │  │
│  │ Version:         1.0.0                               │  │
│  │ Props Count:     3                                   │  │
│  │                                                      │  │
│  │ Description:                                         │  │
│  │ A simple test button component                      │  │
│  │                                                      │  │
│  │ Props:                                               │  │
│  │   label: string                                      │  │
│  │   onClick: function                                  │  │
│  │   variant: "primary" | "secondary"                   │  │
│  │                                                      │  │
│  │ Saved to:                                            │  │
│  │   /app/plugins/TestButton/index.jsx                  │  │
│  └──────────────────────────────────────────────────────┘  │
│                                                             │
├────────────────────────────────────────────────────────────┤
│                          [Upload Another]  [Done]           │
└────────────────────────────────────────────────────────────┘
```

### 4. Plugin Dashboard with Real-time Updates

```
┌────────────────────────────────────────────────────────────┐
│  📦 Plugin Hub                                   ✓ Live     │
│  Manage and configure your Artemis plugins • 13 plugins    │
│  Watching /app/plugins                                     │
│                                                             │
│  [Refresh] [Upload Component] [Create Plugin]              │
│                                                             │
│  ⚡ PLUGIN_ADDED: TestButton                                │
├────────────────────────────────────────────────────────────┤
│  [Search plugins...]               [Filter: All Status ▼]  │
├────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────┐  ┌─────────────────┐  ┌────────────┐ │
│  │ 🔘 TestButton   │  │ 💳 Stripe       │  │ 🔐 NextAuth│ │
│  │ v1.0.0   ✓     │  │ v1.2.0   ✓     │  │ v2.0.1  ✓  │ │
│  │ Active          │  │ Active          │  │ Active     │ │
│  │                 │  │                 │  │            │ │
│  │ A simple test   │  │ Complete payment│  │ Auth system│ │
│  │ button component│  │ processing      │  │ with OAuth │ │
│  │                 │  │                 │  │            │ │
│  │ Props: 3        │  │ Props: 5        │  │ Props: 8   │ │
│  │ Hooks: 0        │  │ Hooks: 2        │  │ Hooks: 3   │ │
│  │                 │  │                 │  │            │ │
│  │[Configure] [🔌] │  │[Configure] [🔌] │  │[Configure]│ │
│  └─────────────────┘  └─────────────────┘  └────────────┘ │
│                                                             │
└────────────────────────────────────────────────────────────┘
```

---

## 🔌 WebSocket Status Indicators

### Connected State
```
📦 Plugin Hub                                   ✓ Live
                                                 ↑
                                    Green badge with pulse
```

### Disconnected State
```
📦 Plugin Hub                                   ✗ Offline
                                                 ↑
                                           Red badge
```

### Event Notification
```
⚡ PLUGIN_ADDED: TestButton
↑
Blue banner showing last event
```

### Error State
```
❌ WebSocket: Connection failed: ECONNREFUSED
↑
Red banner with error message
```

---

## 📱 Responsive Layout

### Desktop (1920x1080)
- 3 plugin cards per row
- Full sidebar visible
- Large upload modal

### Tablet (768x1024)
- 2 plugin cards per row
- Collapsible sidebar
- Medium upload modal

### Mobile (375x667)
- 1 plugin card per row
- Bottom navigation
- Full-screen upload modal

---

## 🎯 Interactive Elements

### Plugin Card Hover
```
┌─────────────────────────────────┐
│ 🔘 TestButton      v1.0.0   ✓  │  ← Hover: Shadow expands
│ Active                          │     Border glows
│                                 │     Background brightens
│ A simple test button component  │
│                                 │
│ Props: 3    Hooks: 0            │
│                                 │
│ [Configure]  [🔌 Disable]       │  ← Buttons appear on hover
└─────────────────────────────────┘
```

### Upload Drag State
```
╔═════════════════════════════════╗
║ 📄 DROP HERE                    ║  ← Active drag state
║                                 ║     Blue border
║ Release to upload component     ║     Blue background
║                                 ║
╚═════════════════════════════════╝
```

---

## 🎨 Color Scheme (Tailwind CSS)

### Status Colors
- **Success/Active**: `text-success` (green)
- **Error**: `text-destructive` (red)
- **Warning**: `text-warning` (yellow)
- **Info/Primary**: `text-primary` (blue)
- **Muted/Inactive**: `text-muted-foreground` (gray)

### Background Colors
- **Card**: `bg-card`
- **Background**: `bg-background`
- **Muted**: `bg-muted/30`
- **Primary**: `bg-primary`
- **Success**: `bg-success/10`
- **Destructive**: `bg-destructive/10`

---

## 🔄 Animation States

### Loading Spinner
```jsx
<Loader className="animate-spin text-primary" size={48} />
```

### Pulse Effect (Live Badge)
```jsx
<Activity size={16} className="animate-pulse" />
```

### Hover Transitions
```css
transition-all duration-200
hover:shadow-lg
hover:bg-muted
```

---

## 🧩 Component Hierarchy

```
PluginDashboard
├── Header
│   ├── Title + Live Badge
│   ├── Plugin Count
│   ├── Watcher Status
│   └── Action Buttons
│       ├── Refresh
│       ├── Upload Component
│       └── Create Plugin
├── Status Banners
│   ├── WebSocket Error (if any)
│   └── Last Event (if any)
├── Search & Filters
│   ├── Search Input
│   └── Status Filter Dropdown
├── Plugin Grid
│   └── Plugin Cards (map)
│       ├── Header (icon, name, status)
│       ├── Description
│       ├── Metadata (props, hooks)
│       └── Actions (configure, toggle, export)
├── Configuration Modal (if selectedPlugin)
│   ├── Plugin Info Header
│   ├── Config Form (dynamic fields)
│   └── Save/Cancel Buttons
└── ComponentUpload Modal (if uploadModalOpen)
    ├── Drag & Drop Zone
    ├── Upload Progress
    ├── Success State (plugin metadata)
    └── Error State (if upload fails)
```

---

## 📊 Data Flow

```
User Action: Upload Component
       ↓
ComponentUpload Modal Opens
       ↓
File Selected/Dropped
       ↓
artemisAPI.uploadComponent(file)
       ↓
POST /api/plugins/upload (FormData)
       ↓
Backend: reverse-plugin.service.ts
  - Parse with ts-morph
  - Extract metadata
  - Generate manifest
  - Save to /app/plugins
       ↓
hot-watcher detects new file
       ↓
Emit WebSocket: PLUGIN_ADDED
       ↓
Frontend: usePluginWebSocket receives event
       ↓
Update plugins state
       ↓
Plugin Card appears in Dashboard
       ↓
Success! 🎉
```

---

## 🧪 Testing Checklist

- [ ] Upload .jsx component
- [ ] Upload .tsx component
- [ ] Upload invalid file type (should show error)
- [ ] Drag & drop component
- [ ] Browse and select component
- [ ] WebSocket connects on page load
- [ ] "Live" badge shows when connected
- [ ] Upload triggers PLUGIN_ADDED event
- [ ] Plugin appears without refresh
- [ ] Search filters plugins
- [ ] Status filter works (all/active/inactive/error)
- [ ] Refresh button reloads plugins
- [ ] Configure modal opens
- [ ] Upload modal closes on "Done"
- [ ] Upload another component after success
- [ ] Error handling for upload failure
- [ ] WebSocket reconnects after disconnect

---

## 🎓 Code Examples

### Using the WebSocket Hook

```jsx
import { usePluginWebSocket } from '../hooks/usePluginWebSocket';

function MyComponent() {
  const { connected, plugins, error, lastEvent } = usePluginWebSocket({
    autoConnect: true,
    onPluginAdded: (plugin) => {
      console.log('New plugin:', plugin.name);
    }
  });

  return (
    <div>
      {connected ? '✓ Connected' : '✗ Disconnected'}
      {plugins.map(p => <div key={p.id}>{p.name}</div>)}
    </div>
  );
}
```

### Using the API Service

```jsx
import artemisAPI from '../services/api';

async function uploadMyComponent(file) {
  try {
    const result = await artemisAPI.uploadComponent(file);
    console.log('Plugin created:', result.plugin);
  } catch (error) {
    console.error('Upload failed:', error);
  }
}

async function loadPlugins() {
  const response = await artemisAPI.getPluginRegistry();
  console.log('Plugins:', response.plugins);
}
```

---

**Built with ❤️ for Artemis Visual Editor**
