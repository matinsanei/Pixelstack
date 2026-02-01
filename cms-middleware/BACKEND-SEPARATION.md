# 🎯 Artemis - Client-Server Architecture Complete!

## ✅ انجام شد:

### 1️⃣ Backend API (Node.js + Express)
```
📦 apps/artemis-api/
├── src/
│   ├── server.js           ✅ Express server با helmet, cors, compression
│   └── routes/
│       ├── canvas.js       ✅ Canvas state management
│       ├── codegen.js      ✅ Code generation service
│       ├── effects.js      ✅ Effects library
│       └── project.js      ✅ Project persistence
└── package.json            ✅ Dependencies configured
```

**Port:** 3100  
**Health:** http://localhost:3100/health

### 2️⃣ Frontend API Client
```
📦 apps/artemis-electron/src/services/
└── api.js                  ✅ Artemis API client class
```

### 3️⃣ Shared Packages (هسته مشترک)
```
📦 packages/
├── artemis-core/           ✅ Core engine (workspace package)
├── artemis-codegen/        ✅ Code generator (workspace package)
├── artemis-effects/        ✅ Effects system (workspace package)
└── artemis-shaders/        ✅ Shader editor (workspace package)
```

---

## 🚀 راه‌اندازی

### فقط Backend:
\`\`\`bash
pnpm dev:api
\`\`\`
→ http://localhost:3100

### فقط Frontend:
\`\`\`bash
pnpm dev
\`\`\`
→ http://localhost:5173

### هر دو همزمان:
\`\`\`bash
pnpm dev:full
\`\`\`

---

## 📡 API Endpoints

### Canvas
- `GET /api/canvas/state` - دریافت state
- `POST /api/canvas/state` - ذخیره state  
- `POST /api/canvas/elements` - افزودن element
- `PUT /api/canvas/elements/:id` - ویرایش
- `DELETE /api/canvas/elements/:id` - حذف
- `POST /api/canvas/undo` - Undo
- `POST /api/canvas/clear` - Clear

### Code Generation
- `POST /api/codegen/generate` - تولید کد React/Vue
- `POST /api/codegen/generate-project` - تولید پروژه کامل

### Effects
- `GET /api/effects/list` - لیست effects
- `GET /api/effects/:id` - جزئیات effect
- `POST /api/effects/apply` - اعمال effect
- `POST /api/effects/custom` - ساخت custom effect

### Projects
- `GET /api/projects` - لیست پروژه‌ها
- `GET /api/projects/:id` - جزئیات پروژه
- `POST /api/projects` - ساخت پروژه
- `PUT /api/projects/:id` - ویرایش
- `DELETE /api/projects/:id` - حذف
- `GET /api/projects/:id/export` - Export

---

## 💻 استفاده در Frontend

\`\`\`javascript
import { artemisAPI } from '@/services/api';

// دریافت canvas state
const { data } = await artemisAPI.getCanvasState();

// افزودن element
await artemisAPI.addElement({
  type: 'div',
  props: { className: 'container' }
});

// تولید کد
const result = await artemisAPI.generateCode(elements, {
  language: 'jsx',
  styleApproach: 'tailwind'
});
\`\`\`

---

## 🏗️ معماری

\`\`\`
┌─────────────────┐         ┌──────────────────┐
│  Frontend       │   REST  │  Backend API     │
│  React (5173)   │ ◄─────► │  Node.js (3100)  │
│                 │         │                  │
│  - UI           │         │  - State Mgmt    │
│  - Components   │         │  - Code Gen      │
│  - Editor       │         │  - Persistence   │
└─────────────────┘         └──────────────────┘
         │                          │
         └────────────┬─────────────┘
                      │
         ┌────────────▼─────────────┐
         │   Shared Packages        │
         │  (@artemis/core, etc)    │
         └──────────────────────────┘
\`\`\`

---

## 🎯 مزایا

✅ **جداسازی کامل**: Frontend و Backend جدا  
✅ **Scalable**: Backend را می‌شود scale کرد  
✅ **API-First**: آماده برای CLI, Mobile, VS Code Extension  
✅ **Team Collaboration**: Frontend و Backend teams جدا  
✅ **Security**: Business logic در server  
✅ **Testable**: Backend را می‌شود جدا test کرد  

---

## 📚 مستندات

- [ARCHITECTURE.md](./ARCHITECTURE.md) - معماری کامل
- [apps/artemis-api/README.md](./apps/artemis-api/README.md) - Backend docs

---

## 🔮 آینده

- [ ] PostgreSQL integration
- [ ] Redis caching
- [ ] WebSocket (real-time collaboration)
- [ ] Authentication (JWT)
- [ ] Rate limiting
- [ ] GraphQL API
- [ ] CLI tool
- [ ] VS Code extension

---

**🎉 Backend و Frontend کاملاً جدا شدند!**
