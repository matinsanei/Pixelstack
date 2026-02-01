# 🏗️ Artemis Architecture - Client-Server Separation

## 📐 معماری جدید (Backend/Frontend Split)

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

## 🎯 چرا این معماری؟

### ❌ قبلاً (Monolithic):
- Frontend و backend توی هم بودند
- State فقط در browser
- Code generation در client
- مشکل برای scaling و collaboration

### ✅ حالا (Client-Server):
- **Frontend**: فقط UI و interaction
- **Backend**: State management، code gen، persistence
- **Scalable**: می‌شود چندین کاربر همزمان کار کنند
- **Offline-capable**: با service worker
- **API-first**: می‌شود CLI، Mobile App، VS Code Extension بسازیم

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
GET    /api/canvas/state           # دریافت state
POST   /api/canvas/state           # ذخیره state
POST   /api/canvas/elements        # افزودن element
PUT    /api/canvas/elements/:id    # ویرایش element
DELETE /api/canvas/elements/:id    # حذف element
POST   /api/canvas/undo            # Undo
POST   /api/canvas/clear           # پاک کردن canvas
```

#### 2. Code Generation
```bash
POST /api/codegen/generate         # تولید کد React/Vue
POST /api/codegen/generate-project # تولید پروژه کامل
```

#### 3. Effects
```bash
GET  /api/effects/list             # لیست effects
GET  /api/effects/:id              # جزئیات effect
POST /api/effects/apply            # اعمال effect
POST /api/effects/custom           # ساخت custom effect
```

#### 4. Projects
```bash
GET    /api/projects               # لیست پروژه‌ها
GET    /api/projects/:id           # جزئیات پروژه
POST   /api/projects               # ساخت پروژه جدید
PUT    /api/projects/:id           # ویرایش پروژه
DELETE /api/projects/:id           # حذف پروژه
GET    /api/projects/:id/export    # Export پروژه
```

## 🚀 راه‌اندازی

### 1. نصب Dependencies
```bash
cd cms-middleware
pnpm install
```

### 2. اجرای Backend
```bash
# فقط API
pnpm dev:api

# یا از پوشه artemis-api
cd apps/artemis-api
pnpm dev
```

Backend روی `http://localhost:3100` اجرا می‌شود

### 3. اجرای Frontend
```bash
# فقط Frontend
pnpm dev

# یا از پوشه artemis-electron
cd apps/artemis-electron
pnpm start
```

Frontend روی `http://localhost:5173` اجرا می‌شود

### 4. اجرای همزمان (Full Stack)
```bash
pnpm dev:full
```

## 📦 ساختار پروژه

```
cms-middleware/
├── apps/
│   ├── artemis-electron/         # Frontend React App
│   │   ├── src/
│   │   │   ├── services/
│   │   │   │   └── api.js        # ⭐ API Client
│   │   │   ├── pages/            # صفحات UI
│   │   │   ├── components/       # کامپوننت‌ها
│   │   │   └── App.pixelstack.jsx
│   │   └── package.json
│   │
│   └── artemis-api/              # ⭐ Backend API (جدید)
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
    ├── artemis-core/             # هسته اصلی (مشترک)
    ├── artemis-codegen/          # تولید کد (مشترک)
    ├── artemis-effects/          # افکت‌ها (مشترک)
    └── artemis-shaders/          # شیدرها (مشترک)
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

## 🎨 مثال عملی: افزودن Element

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

## 🔮 آینده (Roadmap)

### فاز 1: ✅ جدا کردن Backend (الان)
- [x] Express API server
- [x] REST endpoints
- [x] API client
- [x] In-memory storage

### فاز 2: 🔄 Persistence (بعدی)
- [ ] PostgreSQL integration
- [ ] Redis caching
- [ ] File storage (S3/MinIO)
- [ ] Database migrations

### فاز 3: 🚀 Advanced Features
- [ ] WebSocket (real-time collaboration)
- [ ] Authentication & Authorization (JWT)
- [ ] Multi-user projects
- [ ] Version control (Git-like)
- [ ] API rate limiting
- [ ] GraphQL API

### فاز 4: 🌐 Ecosystem
- [ ] CLI tool (`artemis-cli`)
- [ ] VS Code extension
- [ ] Mobile app (React Native)
- [ ] Desktop app (Tauri)

## 📊 مقایسه قبل/بعد

| ویژگی | قبل (Monolithic) | بعد (Client-Server) |
|-------|-----------------|---------------------|
| State | فقط browser | Server + Sync |
| Code Gen | Client-side | Server-side |
| Collaboration | ❌ | ✅ (آینده) |
| Mobile Support | ❌ | ✅ (با API) |
| CLI Tool | ❌ | ✅ (ممکن) |
| Scaling | محدود | Horizontal |
| Offline | ✅ | ✅ (با sync) |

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

## ✨ مزایای این معماری

1. **Separation of Concerns**: Frontend فقط UI، Backend فقط logic
2. **Scalability**: Backend را می‌شود scale کرد
3. **Security**: Logic حساس در server
4. **Multi-platform**: یک API، چندین client (Web, Mobile, CLI)
5. **Team Collaboration**: Frontend و Backend teams جدا کار می‌کنند
6. **Testing**: Backend را جدا test کردن آسان‌تر است
7. **Future-proof**: آماده برای features بزرگ (collaboration، auth، ...)

---

**تمام! 🎉 حالا Artemis یک معماری enterprise-grade داره!**
