# 🏗️ Artemis Architecture – Client-Server Separation

## 📐 New Architecture (Backend/Frontend Split)

```
┌─────────────────────────────────────────────────────────────────┐
│                     Artemis Platform                            │
└─────────────────────────────────────────────────────────────────┘

┌───────────────────────┐          ┌───────────────────────────┐
│   Frontend (React)    │          │   Backend API (Node.js)   │
│   Port: 5173          │ <──────> │   Port: 3100              │
│                       │   REST   │                           │
│  - UI Components      │          │  - Canvas State           │
│  - Visual Editor      │          │  - Code Generation        │
│  - Effect Editor      │          │  - Effects Library        │
│  - Preview System     │          │  - Project Persistence    │
└───────────────────────┘          └───────────────────────────┘
         │                                    │
         │                                    │
         └──────────── API Client ───────────┘
                (artemisAPI service)


┌─────────────────────────────────────────────────────────────────┐
│                   Artemis Core Packages                         │
│   (Shared between Frontend & Backend)                           │
│                                                                  │
│   @artemis/core      - State management & canvas engine         │
│   @artemis/codegen   - React/Vue/Angular code generator         │
│   @artemis/effects   - CSS/GSAP effects system                  │
│   @artemis/shaders   - WebGL shader editor                      │
└─────────────────────────────────────────────────────────────────┘
```

## 🎯 Why This Architecture?

### ❌ Before (Monolithic):
- Frontend and backend were tightly coupled
- State existed only in the browser
- Code generation happened on the client
- Difficult to scale and support collaboration

### ✅ Now (Client-Server):
- **Frontend**: UI and user interaction only
- **Backend**: State management, code generation, persistence
- **Scalable**: Multiple users can work simultaneously
- **Offline-capable**: With service worker support
- **API-first**: Enables CLI, Mobile App, and VS Code Extension

## 📡 API Communication

### Frontend → Backend
```javascript
import { artemisAPI } from './services/api';

// Get canvas state from server
const { data } = await artemisAPI.getCanvasState();

// Add element (server stores it)
await artemisAPI.addElement({
  type: 'div',
  props: { className: 'container' }
});

// Generate code on server
const { data } = await artemisAPI.generateCode(elements, {
  language: 'jsx',
  styleApproach: 'tailwind'
});
```

### Backend APIs

#### 1. Canvas Management
```bash
GET    /api/canvas/state           # Retrieve state
POST   /api/canvas/state           # Save state
POST   /api/canvas/elements        # Add element
PUT    /api/canvas/elements/:id    # Edit element
DELETE /api/canvas/elements/:id    # Delete element
POST   /api/canvas/undo            # Undo
POST   /api/canvas/clear           # Clear canvas
```

#### 2. Code Generation
```bash
POST /api/codegen/generate         # Generate React/Vue code
POST /api/codegen/generate-project # Generate a full project
```

#### 3. Effects
```bash
GET  /api/effects/list             # List effects
GET  /api/effects/:id              # Effect details
POST /api/effects/apply            # Apply effect
POST /api/effects/custom           # Create custom effect
```

#### 4. Projects
```bash
GET    /api/projects               # List projects
GET    /api/projects/:id           # Project details
POST   /api/projects               # Create new project
PUT    /api/projects/:id           # Update project
DELETE /api/projects/:id           # Delete project
GET    /api/projects/:id/export    # Export project
```

## 🚀 Setup

### 1. Install Dependencies
```bash
cd cms-middleware
pnpm install
```

### 2. Run Backend
```bash
# API only
pnpm dev:api

# or from artemis-api folder
cd apps/artemis-api
pnpm dev
```

Backend runs on `http://localhost:3100`

### 3. Run Frontend
```bash
# Frontend only
pnpm dev

# or from artemis-electron folder
cd apps/artemis-electron
pnpm start
```

Frontend runs on `http://localhost:5173`

### 4. Run Both (Full Stack)
```bash
pnpm dev:full
```

## 📦 Project Structure

```
cms-middleware/
├── apps/
│   ├── artemis-electron/         # Frontend React App
│   │   ├── src/
│   │   │   ├── services/
│   │   │   │   └── api.js        # ⭐ API Client
│   │   │   ├── pages/            # UI pages
│   │   │   ├── components/       # Components
│   │   │   └── App.pixelstack.jsx
│   │   └── package.json
│   │
│   └── artemis-api/              # ⭐ Backend API (new)
│       ├── src/
│       │   ├── server.js         # Express server
│       │   └── routes/
│       │       ├── canvas.js     # Canvas APIs
│       │       ├── codegen.js    # Code generation
│       │       ├── effects.js    # Effects management
│       │       └── project.js    # Project persistence
│       ├── package.json
│       └── README.md
│
└── packages/
    ├── artemis-core/             # Core engine (shared)
    ├── artemis-codegen/          # Code generation (shared)
    ├── artemis-effects/          # Effects (shared)
    └── artemis-shaders/          # Shaders (shared)
```

## 🔄 Data Flow

```
User Action (Frontend)
    ↓
React Component
    ↓
artemisAPI.method()
    ↓
HTTP Request → Backend API
    ↓
Express Route Handler
    ↓
Business Logic (uses @artemis/core)
    ↓
State Update / Database
    ↓
JSON Response → Frontend
    ↓
React State Update
    ↓
UI Re-render
```

## 🎨 Practical Example: Adding an Element

### Frontend (React):
```jsx
import { artemisAPI } from '@/services/api';

function AddButton() {
  const handleAdd = async () => {
    try {
      const result = await artemisAPI.addElement({
        type: 'button',
        props: {
          text: 'Click Me',
          className: 'px-4 py-2 bg-blue-500 text-white rounded'
        }
      });
      
      console.log('Element added:', result.data);
    } catch (error) {
      console.error('Failed to add element:', error);
    }
  };

  return <button onClick={handleAdd}>Add Button</button>;
}
```

### Backend (Express):
```javascript
// apps/artemis-api/src/routes/canvas.js
router.post('/elements', (req, res) => {
  const element = req.body;
  
  canvasState.elements.push({
    ...element,
    id: `element-${Date.now()}`,
    createdAt: new Date().toISOString()
  });

  res.json({
    success: true,
    data: canvasState.elements[canvasState.elements.length - 1]
  });
});
```

## 🔮 Future (Roadmap)

### Phase 1: ✅ Backend Separation (Current)
- [x] Express API server
- [x] REST endpoints
- [x] API client
- [x] In-memory storage

### Phase 2: 🔄 Persistence (Next)
- [ ] PostgreSQL integration
- [ ] Redis caching
- [ ] File storage (S3/MinIO)
- [ ] Database migrations

### Phase 3: 🚀 Advanced Features
- [ ] WebSocket (real-time collaboration)
- [ ] Authentication & Authorization (JWT)
- [ ] Multi-user projects
- [ ] Version control (Git-like)
- [ ] API rate limiting
- [ ] GraphQL API

### Phase 4: 🌐 Ecosystem
- [ ] CLI tool (`artemis-cli`)
- [ ] VS Code extension
- [ ] Mobile app (React Native)
- [ ] Desktop app (Tauri)

## 📊 Before/After Comparison

| Feature | Before (Monolithic) | After (Client-Server) |
|-------|-----------------|---------------------|
| State | Browser only | Server + Sync |
| Code Gen | Client-side | Server-side |
| Collaboration | ❌ | ✅ (Future) |
| Mobile Support | ❌ | ✅ (via API) |
| CLI Tool | ❌ | ✅ (Possible) |
| Scaling | Limited | Horizontal |
| Offline | ✅ | ✅ (with sync) |

## 🔧 Environment Variables

### Frontend (.env)
```env
VITE_API_URL=http://localhost:3100
```

### Backend (.env)
```env
PORT=3100
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
```

## ✨ Advantages of This Architecture

1. **Separation of Concerns**: Frontend handles UI, backend handles logic  
2. **Scalability**: Backend can be scaled independently  
3. **Security**: Sensitive logic remains on the server  
4. **Multi-platform**: One API, multiple clients (Web, Mobile, CLI)  
5. **Team Collaboration**: Frontend and backend teams can work independently  
6. **Testing**: Backend testing becomes easier when isolated  
7. **Future-proof**: Ready for large features (collaboration, auth, etc.)

---

**Done! 🎉 Artemis now has an enterprise-grade architecture!**