# 🎨 تحلیل جامع پروژه Artemis

<div align="center">

**پلتفرم توسعه بصری نسل بعد**  
*Next-Generation Visual Development Platform*

تاریخ تحلیل: 13 نوامبر 2025  
نسخه فعلی: v0.1.0 (Alpha Stage)

</div>

---

## 📋 فهرست مطالب

1. [نگاه کلی به پروژه](#نگاه-کلی-به-پروژه)
2. [چه چیزی می‌سازیم؟](#چه-چیزی-میسازیم)
3. [معماری پروژه](#معماری-پروژه)
4. [پکیج‌ها و Dependencies](#پکیجها-و-dependencies)
5. [وضعیت کنونی پروژه](#وضعیت-کنونی-پروژه)
6. [تاریخچه توسعه](#تاریخچه-توسعه)
7. [Roadmap و برنامه آینده](#roadmap-و-برنامه-آینده)

---

## 🎯 نگاه کلی به پروژه

### کجا هستیم؟

**Artemis** در مرحله **Alpha Development** قرار دارد. این یک پروژه **Electron-based Desktop Application** است که هدف آن ساخت یک **Visual Development Platform** (مشابه Webflow، Framer، Figma) برای طراحی و توسعه رابط‌های کاربری است.

### آمار کلی:

```
📦 Type:           Monorepo (pnpm workspaces)
🏗️ Architecture:  Electron + React + TypeScript
📊 Packages:       3 (core, canvas, codegen)
🧪 Tests:          83 unit tests + 11 E2E tests passing
📝 Lines of Code:  ~15,000+ LOC
🔄 Git Commits:    10+ commits (Nov 13, 2025)
👨‍💻 Developer:      Matin Sanei (@matinsanei)
```

---

## 🚀 چه چیزی می‌سازیم؟

### هدف اصلی:
**یک Visual Editor قدرتمند برای ساخت وب‌سایت‌ها بدون کد نویسی (No-Code / Low-Code Platform)**

### قابلیت‌های اصلی که در حال ساخت هستند:

#### 1️⃣ **Main Visual Editor** (Canvas)
```
✅ Canvas تعاملی با Zoom/Pan
✅ Artboard قابل تنظیم (1920×1080)
✅ Grid Background با تم Dark/Light
✅ Selection و Manipulation المان‌ها
✅ Drag & Drop کامپوننت‌ها
🔄 Undo/Redo System (در حال توسعه)
```

#### 2️⃣ **Component Library Panel**
```
✅ کتابخانه کامپوننت‌های آماده (100+ component)
✅ دسته‌بندی: Layout, Form, Data Display, Navigation
✅ جستجو و فیلتر پیشرفته
✅ پیش‌نمایش زنده
✅ Drag to Canvas
```

#### 3️⃣ **Node Logic Editor**
```
✅ سیستم Node-based برای منطق برنامه
✅ Visual Programming با ReactFlow
✅ اتصال و مدیریت Node‌ها
🔄 Code Generation از Node Graph (در حال توسعه)
```

#### 4️⃣ **Property Panel**
```
✅ کنترل دقیق خصوصیات المان‌ها
✅ Layout Properties (Width, Height, Position)
✅ Styling Properties (Colors, Typography, Spacing)
✅ Advanced Properties (Transform, Effects)
```

#### 5️⃣ **Preview Mode**
```
✅ پیش‌نمایش لحظه‌ای
✅ Responsive Preview (Desktop, Tablet, Mobile)
✅ کنترل Viewport
🔄 Share & Feedback Panel (در حال توسعه)
```

#### 6️⃣ **Project Structure Panel**
```
✅ مدیریت صفحات و کامپوننت‌ها
✅ Tree View ساختار پروژه
✅ Connection Visualization
✅ Project Settings
```

#### 7️⃣ **File Management Interface**
```
✅ مدیریت Asset‌ها و Media
✅ Grid View و Tree View
✅ Preview Panel
✅ Storage Indicator
```

#### 8️⃣ **Code Generation** (آینده)
```
🔄 Export به React Components
🔄 Export به Vue Components
🔄 Export به Angular Components
🔄 Export به HTML/CSS
🔄 TypeScript Support
```

---

## 🏗️ معماری پروژه

### ساختار Monorepo:

```
artemis-project/                      ← Root پروژه
│
├── apps/                             ← Applications
│   └── artemis-electron/             ← اپلیکیشن اصلی Electron
│       ├── electron/                 ← Electron Main Process
│       │   ├── main.js               ← Entry Point (فرآیند اصلی)
│       │   └── preload.js            ← Context Bridge
│       │
│       ├── src/                      ← React Application
│       │   ├── components/           ← کامپوننت‌های مشترک
│       │   │   ├── ui/               ← UI Components (Button, Input, etc.)
│       │   │   │   ├── CustomTitleBar.jsx      ← Title Bar سفارشی
│       │   │   │   ├── SidebarToggleSystem.jsx ← سیستم Sidebar
│       │   │   │   ├── WorkspaceHeader.jsx     ← Header
│       │   │   │   └── ...
│       │   │   ├── AppIcon.jsx       ← Icon Wrapper (Lucide)
│       │   │   ├── AppImage.jsx      ← Image Wrapper
│       │   │   ├── ErrorBoundary.tsx ← Error Handler (TypeScript)
│       │   │   └── ScrollToTop.jsx   ← Scroll Manager
│       │   │
│       │   ├── pages/                ← صفحات اصلی
│       │   │   ├── main-visual-editor/
│       │   │   │   ├── index.jsx
│       │   │   │   └── components/
│       │   │   │       ├── DesignCanvas.jsx       ← Canvas اصلی (Optimized)
│       │   │   │       ├── ComponentLibrary.jsx   ← کتابخانه کامپوننت
│       │   │   │       ├── PropertyPanel.jsx      ← پنل Properties
│       │   │   │       └── CanvasToolbar.jsx      ← Toolbar
│       │   │   │
│       │   │   ├── component-library-panel/
│       │   │   │   ├── index.jsx
│       │   │   │   └── components/
│       │   │   │       ├── CategorySection.jsx
│       │   │   │       ├── ComponentCard.jsx
│       │   │   │       ├── ComponentPreview.jsx
│       │   │   │       └── SearchAndFilters.jsx
│       │   │   │
│       │   │   ├── node-logic-editor/
│       │   │   │   ├── index.jsx
│       │   │   │   └── components/
│       │   │   │       ├── NodeCanvas.jsx      ← ReactFlow Canvas
│       │   │   │       ├── CustomNode.jsx      ← Custom Node Types
│       │   │   │       ├── NodePalette.jsx     ← Node Library
│       │   │   │       └── NodeToolbar.jsx
│       │   │   │
│       │   │   ├── preview-mode/
│       │   │   ├── project-structure-panel/
│       │   │   ├── file-management-interface/
│       │   │   └── NotFound.jsx
│       │   │
│       │   ├── hooks/                ← Custom Hooks
│       │   │   └── useDarkMode.js    ← Dark Mode Manager
│       │   │
│       │   ├── styles/               ← Styles
│       │   │   ├── index.css         ← Global Styles
│       │   │   └── tailwind.css      ← Tailwind Base
│       │   │
│       │   ├── utils/                ← Utilities
│       │   │   └── cn.js             ← ClassNames Helper
│       │   │
│       │   ├── App.jsx               ← Root Component
│       │   ├── Routes.jsx            ← Router Config
│       │   └── index.jsx             ← Entry Point
│       │
│       ├── public/                   ← Static Assets
│       ├── dist/                     ← Build Output
│       ├── package.json              ← Dependencies
│       ├── vite.config.mjs           ← Vite Config (با Aliases)
│       ├── tailwind.config.js        ← Tailwind Config
│       ├── postcss.config.js         ← PostCSS Config
│       └── tsconfig.json             ← TypeScript Config
│
├── packages/                         ← Shared Packages
│   │
│   ├── artemis-core/                 ← Core Engine Package
│   │   ├── src/
│   │   │   ├── types.ts              ← Type Definitions (665 lines)
│   │   │   │   ├── ElementId, ElementType
│   │   │   │   ├── Transform, Layout, Spacing
│   │   │   │   ├── Typography, Border, Shadow
│   │   │   │   ├── Animation, Interaction
│   │   │   │   └── CanvasState, ElementMetadata
│   │   │   │
│   │   │   ├── store.ts              ← Zustand Store (635 lines)
│   │   │   │   ├── Global State Management
│   │   │   │   ├── Undo/Redo History (Max 100 steps)
│   │   │   │   ├── Event Emission
│   │   │   │   └── Batch Updates
│   │   │   │
│   │   │   ├── events.ts             ← Event Bus System
│   │   │   │   ├── 33 Event Types
│   │   │   │   ├── Type-safe EventPayloadMap
│   │   │   │   ├── Subscribe/Emit
│   │   │   │   └── React Hook (useEventBus)
│   │   │   │
│   │   │   ├── validation.ts         ← Zod Schemas (NEW - Day 6)
│   │   │   │   ├── 15+ Validation Schemas
│   │   │   │   ├── CSSLengthSchema, CSSColorSchema
│   │   │   │   ├── TransformSchema, LayoutSchema
│   │   │   │   └── Element Schemas
│   │   │   │
│   │   │   ├── error-handler.ts      ← Error Management (NEW - Day 6)
│   │   │   │   ├── TypedArtemisError Class
│   │   │   │   ├── handleError(), asyncErrorHandler()
│   │   │   │   ├── tryCatch(), retry()
│   │   │   │   └── Helper Functions
│   │   │   │
│   │   │   ├── immer-utils.ts        ← Immer Utilities (NEW - Day 7-8)
│   │   │   │   ├── produce wrappers
│   │   │   │   ├── createState(), updateState()
│   │   │   │   ├── batch()
│   │   │   │   └── createReducer()
│   │   │   │
│   │   │   ├── utils.ts              ← Utility Functions
│   │   │   │   ├── UUID v7 Generator
│   │   │   │   ├── classNames()
│   │   │   │   └── debounce(), throttle()
│   │   │   │
│   │   │   ├── ArtemisCanvas.tsx     ← Main Canvas Component
│   │   │   │
│   │   │   ├── store.test.ts         ← Unit Tests (47 tests)
│   │   │   └── events.test.ts        ← Unit Tests
│   │   │
│   │   ├── index.ts                  ← Public API
│   │   └── package.json              ← Package Config
│   │
│   ├── artemis-canvas/               ← Canvas Rendering Package
│   │   └── (Canvas implementations)
│   │
│   └── artemis-codegen/              ← Code Generation Package
│       └── (Code generators)
│
├── tests/                            ← E2E Tests
│   └── *.spec.ts                     ← Playwright Tests
│
├── .vscode/                          ← VS Code Settings
│   └── settings.json                 ← TypeScript & Editor Config
│
├── node_modules/                     ← Dependencies
├── package.json                      ← Root Package Config
├── pnpm-workspace.yaml               ← Workspace Config
├── pnpm-lock.yaml                    ← Lock File
├── tsconfig.json                     ← Root TypeScript Config
├── playwright.config.ts              ← Playwright Config
├── vite.config.mjs                   ← Vitest Config
├── setupTests.ts                     ← Test Setup
├── README.md                         ← Main Documentation
├── TESTING.md                        ← Testing Documentation
├── LICENSE                           ← Proprietary License
└── .gitignore                        ← Git Ignore
```

---

## 📦 پکیج‌ها و Dependencies

### Root Level Dependencies:

#### Production Dependencies:
```json
{
  "zod": "^4.1.12"              // Runtime validation (Day 6)
}
```

#### Dev Dependencies:
```json
{
  "@playwright/test": "^1.56.1",        // E2E Testing
  "@testing-library/dom": "^10.4.1",    // DOM Testing Utils
  "@testing-library/jest-dom": "^5.17.0", // Jest DOM Matchers
  "@testing-library/react": "^16.3.0",  // React Testing Library
  "@types/react": "^19.2.4",            // React Type Definitions
  "@types/react-dom": "^19.2.2",        // React DOM Types
  "@vitejs/plugin-react": "4.3.4",      // Vite React Plugin
  "@vitest/ui": "^4.0.8",               // Vitest UI Dashboard
  "jsdom": "^27.2.0",                   // DOM Implementation for Tests
  "playwright": "^1.56.1",              // Browser Automation
  "react": "^19.2.0",                   // React 19
  "react-dom": "^19.2.0",               // React DOM 19
  "tsconfig-paths": "^4.2.0",           // TypeScript Path Mapping
  "typescript": "^5.9.3",               // TypeScript 5.9
  "vite": "5.0.0",                      // Build Tool
  "vitest": "^4.0.8"                    // Unit Testing Framework
}
```

### Electron App Dependencies:

#### Production Dependencies (33 packages):
```json
{
  // Core Framework
  "artemis-core": "workspace:*",         // Internal Package Link
  "react": "^18.3.1",                    // React 18.3
  "react-dom": "^18.3.1",                // React DOM 18.3
  
  // Routing
  "react-router-dom": "6.0.2",           // Client-side Routing
  "react-router-hash-link": "^2.4.3",    // Hash Link Navigation
  
  // State Management
  "@reduxjs/toolkit": "^2.10.1",         // Redux Toolkit (برای آینده)
  "redux": "^5.0.1",                     // Redux Core
  
  // UI Components & Styling
  "@radix-ui/react-slot": "^1.2.4",      // Radix UI Primitives
  "class-variance-authority": "^0.7.1",  // CVA for Component Variants
  "clsx": "^2.1.1",                      // ClassNames Utility
  "tailwind-merge": "^3.3.1",            // Merge Tailwind Classes
  "lucide-react": "^0.484.0",            // Icon Library (1000+ icons)
  
  // Tailwind Plugins
  "@tailwindcss/forms": "^0.5.10",       // Form Styles
  "tailwindcss-animate": "^1.0.7",       // Animation Utilities
  "tailwindcss-elevation": "^2.0.0",     // Material Elevation
  "tailwindcss-fluid-type": "^2.0.7",    // Responsive Typography
  
  // Data Visualization
  "d3": "^7.9.0",                        // D3.js for Advanced Viz
  "recharts": "^2.15.4",                 // Chart Library
  
  // Node Editor
  "reactflow": "^11.11.4",               // Node-based Editor
  
  // Forms & Validation
  "react-hook-form": "^7.66.0",          // Form Management
  
  // Animation
  "framer-motion": "^10.18.0",           // Animation Library
  
  // Utilities
  "axios": "^1.13.2",                    // HTTP Client
  "date-fns": "^4.1.0",                  // Date Manipulation
  "dotenv": "^16.6.1",                   // Environment Variables
  "react-helmet": "^6.1.0",              // Document Head Manager
  
  // Development Tools
  "@dhiwise/component-tagger": "^1.0.10", // Component Metadata
  
  // Testing (در dev بهتره ولی اینجا production هست)
  "@testing-library/jest-dom": "^5.17.0",
  "@testing-library/react": "^11.2.7",
  "@testing-library/user-event": "^12.8.3"
}
```

#### Dev Dependencies (19 packages):
```json
{
  // Build Tools
  "@vitejs/plugin-react": "4.3.4",      // Vite React Plugin
  "vite": "5.0.0",                      // Build Tool
  "vite-tsconfig-paths": "^3.6.0",     // Path Resolution
  
  // Tailwind Ecosystem
  "tailwindcss": "^3.4.6",              // Tailwind CSS
  "autoprefixer": "^10.4.2",            // CSS Autoprefixer
  "postcss": "^8.4.8",                  // CSS Processor
  "@tailwindcss/aspect-ratio": "^0.4.2",
  "@tailwindcss/container-queries": "^0.1.1",
  "@tailwindcss/line-clamp": "^0.1.0",
  "@tailwindcss/typography": "^0.5.19",
  
  // TypeScript
  "@types/d3": "^7.4.3",                // D3 Types
  "@types/lodash": "^4.17.20",          // Lodash Types
  "@types/react": "^19.2.2",            // React Types
  "@types/react-dom": "^19.2.2",        // React DOM Types
  "@types/react-helmet": "^6.1.11",     // React Helmet Types
  "@types/react-router-hash-link": "^2.4.9",
  
  // Electron
  "electron": "^39.1.1",                // Electron Framework
  "electron-builder": "^26.0.12",       // Package & Distribute
  
  // Development Utilities
  "concurrently": "^9.2.1",             // Run Multiple Commands
  "cross-env": "^10.1.0",               // Cross-platform Env Vars
  "wait-on": "^9.0.3"                   // Wait for Services
}
```

### artemis-core Package Dependencies:

```json
{
  // Peer Dependencies (باید در app نصب شوند)
  "react": "^18.3.1",
  "react-dom": "^18.3.1",
  "zustand": "^4.5.0",      // State Management
  "immer": "^10.0.0",       // Immutable Updates
  
  // Dependencies
  "zustand": "^4.5.0",
  "immer": "^10.0.0"
}
```

---

## 🎯 وضعیت کنونی پروژه

### ✅ کارهای انجام شده (Completed):

#### Phase 1: Initial Setup (Nov 7-12, 2025)
```
✅ Monorepo Setup با pnpm workspaces
✅ Electron App با Custom Title Bar
✅ React 18.3 + Vite 5.0
✅ Tailwind CSS 3.4 + Dark Mode
✅ 7 صفحه اصلی (Pages) با Layout کامل
✅ Component Library با 100+ component
```

#### Phase 2: Testing Infrastructure (Nov 12, 2025)
```
✅ Vitest Setup برای Unit Tests
✅ Playwright Setup برای E2E Tests
✅ 83 Unit Tests (100% passing)
✅ 11 E2E Tests (42% passing, 15 skipped)
✅ Coverage Configuration
✅ Test Documentation (TESTING.md)
```

#### Phase 3: TypeScript Migration (Nov 13, 2025 - Days 1-5)
```
✅ TypeScript 5.9.3 در strict mode
✅ tsconfig.json برای monorepo
✅ artemis-core/types.ts (665 lines)
✅ Generic Types برای Store & Events
✅ EventPayloadMap با 33 event
✅ Canvas Component با React.memo
✅ Build موفق (2.06 MB → 368 KB gzipped)
✅ Commit: 75f718f
```

#### Phase 4: Error Handling & Validation (Nov 13, 2025 - Day 6)
```
✅ Zod 4.1.12 برای Runtime Validation
✅ validation.ts با 15+ schemas
✅ error-handler.ts با TypedArtemisError
✅ ErrorBoundary.tsx migrated to TypeScript
✅ Event emission در ErrorBoundary
✅ tsconfig.json path mappings فیکس شد
✅ jsconfig.json حذف شد (conflict resolution)
✅ Build موفق (2.06 MB → 368 KB gzipped)
✅ Commits: f4ba319, 07760e5
```

#### Phase 5: Performance Optimization (Nov 13, 2025 - Day 7-8)
```
✅ immer-utils.ts با produce wrappers
✅ DesignCanvas.jsx با useCallback/useMemo
   - 10+ event handlers optimized
   - 4 expensive computations memoized
✅ vite.config.mjs با manual path aliases
✅ Routes.jsx import path فیکس شد
✅ Build موفق (2.07 MB → 372 KB gzipped)
✅ Electron running در dev mode
✅ Commit: b70c711
```

### 🔄 در حال انجام (In Progress):

```
⏳ Day 9-10: Testing Coverage
   - RTL for UI components
   - Playwright for full user flows
   - 80% coverage target
   
⏳ Day 11-14: Polish & Alpha Release
   - ESLint + Prettier config
   - 1000 elements stress test
   - React DevTools profiling
   - 9/10 score target for alpha
```

### ❌ هنوز انجام نشده (Not Started):

```
❌ Code Generation Engine
❌ Export to React/Vue/Angular
❌ Real-time Collaboration
❌ Plugin System
❌ AI-powered Design Suggestions
❌ Advanced Undo/Redo با History Timeline
❌ Asset Management System
❌ Responsive Design Tools
❌ Component Marketplace
```

---

## 📊 آمار تکنیکال

### Code Metrics:

```
📝 Total Lines of Code:   ~15,000+
📁 Total Files:           ~150+
🧩 Components:            ~50+
🔧 Utility Functions:     ~30+
📋 Type Definitions:      665 lines (types.ts)
🧪 Unit Tests:            83 tests (6 files)
🎭 E2E Tests:             26 tests (11 passing)
```

### Build Metrics:

```
📦 Bundle Size:           2.07 MB
🗜️ Gzipped:               372 KB
⚡ Build Time:            ~5.2s
🚀 Dev Server Startup:    ~559ms
```

### Performance Metrics:

```
✅ React.memo optimization در Canvas
✅ useCallback برای 10+ event handlers
✅ useMemo برای 4 expensive computations
✅ Immer برای immutable updates
✅ Zustand برای efficient state management
```

---

## 📈 تاریخچه توسعه

### Git Commit History (آخرین 10):

```bash
b70c711 (HEAD->main) perf(ts): Day 7-8 - Performance optimization
07760e5              chore: Remove jsconfig.json and add VS Code settings
f4ba319              feat(ts): Day 6 - Add error handling, validation and ErrorBoundary
75f718f              feat(ts): Complete TypeScript migration Days 1-5
57cd279              test(e2e): Fix E2E tests and improve test coverage
49e9a3f              test(codegen): Add comprehensive unit tests (17 tests)
5a01639              docs: Add comprehensive testing documentation
695233b              test(canvas): Add unit tests for KonvaCanvas and WebGLCanvas
eaf246d              test(core): Add comprehensive unit tests for store and events
0f47dd7              fix(core): Fix UUID v7 timestamp encoding
```

### Development Timeline:

```
📅 Nov 7-12, 2025:  Initial Setup & Core Features
📅 Nov 12, 2025:    Testing Infrastructure
📅 Nov 13, 2025:    TypeScript Migration (Days 1-8 کامل شد)
   ├─ Days 1-5:     TypeScript setup, types, generics
   ├─ Day 6:        Error handling & validation
   └─ Day 7-8:      Performance optimization
📅 Nov 21-22:       Testing Coverage (Planned)
📅 Nov 23-26:       Polish & Alpha Release (Planned)
```

---

## 🎯 Roadmap و برنامه آینده

### Short-term (این هفته - Nov 13-20):

#### Day 9-10: Testing Coverage
```
📋 Tasks:
- نصب RTL dependencies
- نوشتن component tests (coverage 80%+)
- Playwright flows برای user journeys
- تست error boundaries و validation schemas
- Coverage report generation

🎯 Goal: 80% test coverage
```

#### Day 11-14: Polish & Alpha Release
```
📋 Tasks:
- ESLint + Prettier config
- Code formatting در کل پروژه
- Manual stress test با 1000 elements
- React DevTools profiling
- Performance optimizations
- Bug fixes
- Documentation updates

🎯 Goal: نمره 9/10 برای alpha release
```

### Mid-term (ماه آینده):

```
🚀 Alpha Release v0.1.0
   - کار با Canvas stability
   - Component Library functional
   - Basic Property Panel
   - Dark/Light Mode
   - Save/Load Projects

📦 Code Generation Engine
   - Export به React Components
   - Export به HTML/CSS
   - TypeScript support
   - Styled Components support

🔧 Advanced Features
   - Undo/Redo با History Timeline
   - Component Variants
   - Responsive Breakpoints
   - CSS Grid/Flexbox Tools
```

### Long-term (3-6 ماه):

```
🌐 Real-time Collaboration
   - WebSocket integration
   - Multi-user editing
   - Live cursors
   - Comments & Feedback

🤖 AI Integration
   - Auto-layout suggestions
   - Component recommendations
   - Color palette generation
   - Accessibility checks

🔌 Plugin System
   - Third-party integrations
   - Custom component libraries
   - Export adapters
   - Build pipeline hooks

📈 Enterprise Features
   - Team workspaces
   - Version control integration
   - Design system management
   - Component marketplace
```

---

## 🔍 نکات مهم فنی

### چرا Electron؟
```
✅ Cross-platform (Windows, macOS, Linux)
✅ دسترسی به File System
✅ Native Performance
✅ Offline-first
✅ Custom UI بدون محدودیت browser
```

### چرا Monorepo؟
```
✅ Code Sharing بین packages
✅ Type Safety across packages
✅ Single Build Pipeline
✅ Unified Testing
✅ Easy Refactoring
```

### چرا TypeScript؟
```
✅ Type Safety
✅ Better IDE Support
✅ Refactoring Confidence
✅ Documentation via Types
✅ Catch Errors Early
```

### چرا Zustand + Immer؟
```
✅ Simple API (کمتر از Redux boilerplate)
✅ Immutable Updates (با Immer)
✅ No Context Provider needed
✅ Easy Testing
✅ DevTools Support
```

### چرا Vite؟
```
✅ Fast HMR (Hot Module Replacement)
✅ ESM-based
✅ Optimized Build
✅ Plugin Ecosystem
✅ TypeScript Support
```

---

## 📚 چگونه کار می‌کند؟

### 1. Electron Process Model:

```
┌─────────────────────────────────────┐
│     Main Process (Node.js)          │
│  electron/main.js                   │
│  - Window Management                │
│  - File System Access               │
│  - IPC Handler                      │
└─────────────┬───────────────────────┘
              │
              │ IPC Communication
              │
┌─────────────▼───────────────────────┐
│   Renderer Process (Chromium)       │
│  src/index.jsx → App.jsx            │
│  - React Application                │
│  - UI Rendering                     │
│  - User Interactions                │
└─────────────────────────────────────┘
```

### 2. React Component Tree:

```
<App>                                ← Root (Dark Mode, Title Bar)
  └─ <ErrorBoundary>                ← Error Handler
       └─ <BrowserRouter>           ← Router
            └─ <CustomTitleBar>     ← Window Controls
            └─ <Routes>             ← Page Router
                 ├─ /                → MainVisualEditor
                 │    ├─ DesignCanvas      (useCallback, useMemo)
                 │    ├─ ComponentLibrary
                 │    ├─ PropertyPanel
                 │    └─ CanvasToolbar
                 │
                 ├─ /component-library-panel
                 │    ├─ CategorySection
                 │    ├─ ComponentCard
                 │    └─ SearchAndFilters
                 │
                 ├─ /node-logic-editor
                 │    ├─ NodeCanvas         (ReactFlow)
                 │    ├─ CustomNode
                 │    └─ NodePalette
                 │
                 └─ /preview-mode
                      ├─ PreviewFrame
                      └─ PreviewControlBar
```

### 3. State Management Flow:

```
┌──────────────────────────────────────────────────┐
│  artemis-core/store.ts (Zustand + Immer)        │
│  ┌────────────────────────────────────────────┐ │
│  │ Global State:                              │ │
│  │  - elements: Map<ElementId, AnyElement>   │ │
│  │  - selectedIds: ElementId[]               │ │
│  │  - history: HistoryState                  │ │
│  │  - canvasState: CanvasState               │ │
│  └────────────────────────────────────────────┘ │
│                                                  │
│  Actions:                                        │
│  - addElement()    → Event: ELEMENT_ADDED       │
│  - updateElement() → Event: ELEMENT_UPDATED     │
│  - deleteElement() → Event: ELEMENT_DELETED     │
│  - undo() / redo() → Event: HISTORY_CHANGED     │
│                                                  │
│  ↓ (با Immer produce wrapper)                   │
│  ↓                                               │
│  eventBus.emit() → Components listen            │
└──────────────────────────────────────────────────┘
```

### 4. Event Bus System:

```typescript
// 33 Event Types:
EventType.ELEMENT_ADDED
EventType.ELEMENT_UPDATED
EventType.ELEMENT_DELETED
EventType.SELECTION_CHANGED
EventType.CANVAS_ZOOM_CHANGED
EventType.HISTORY_CHANGED
// ... و 27 event دیگر

// Usage:
eventBus.on(EventType.ELEMENT_ADDED, (payload) => {
  console.log('Element added:', payload.element);
});

eventBus.emit(EventType.ELEMENT_ADDED, {
  id: 'uuid-v7',
  element: {...}
});
```

### 5. Validation Flow (Zod):

```typescript
// Runtime Validation
import { schemas } from 'artemis-core';

// Validate element
const result = schemas.element(data);
if (result.success) {
  // ✅ Valid
  const element = result.data;
} else {
  // ❌ Invalid
  console.error(result.error);
}

// Safe parsing
const { success, data, error } = schemas.safeParse('element', data);
```

### 6. Error Handling:

```typescript
// Try-Catch Wrapper
import { tryCatch } from 'artemis-core';

const result = await tryCatch(async () => {
  return await fetchData();
});

if (result.success) {
  console.log(result.data);
} else {
  console.error(result.error);
}

// Retry with Exponential Backoff
import { retry } from 'artemis-core';

await retry(
  async () => await apiCall(),
  { maxRetries: 3, delay: 1000 }
);
```

---

## 🎨 UI/UX Architecture

### Design System:

```
🎨 Tailwind CSS 3.4
   ├─ Custom Theme
   │  ├─ Colors: primary, secondary, accent, neutral
   │  ├─ Dark Mode: class-based (dark:*)
   │  └─ Spacing: fluid scale
   │
   ├─ Plugins:
   │  ├─ @tailwindcss/forms        → Form styling
   │  ├─ tailwindcss-animate       → Animations
   │  ├─ tailwindcss-elevation     → Material shadows
   │  └─ tailwindcss-fluid-type    → Responsive text
   │
   └─ Components:
      ├─ Button (variants: default, primary, destructive)
      ├─ Input (variants: text, number, email)
      ├─ Select (custom dropdown)
      ├─ Checkbox (styled)
      └─ ContextualActionPanel (floating panel)
```

### Icons:

```
💡 Lucide React (1000+ icons)
   - Tree-shakeable
   - Consistent design
   - Customizable size & color
   - Used in: AppIcon wrapper
```

---

## 🧪 Testing Strategy

### Unit Tests (Vitest):

```
📦 artemis-core:        47 tests
   ├─ store.test.ts:    Element CRUD, Selection, Undo/Redo
   ├─ events.test.ts:   Event emission, Subscription
   └─ utils.test.ts:    UUID generation, Utilities

📦 artemis-canvas:      5 tests
   ├─ KonvaCanvas.test: Canvas rendering
   └─ WebGLCanvas.test: WebGL rendering

📦 artemis-codegen:     31 tests
   └─ Code generation for React/Vue/Angular

Total: 83 tests (100% passing)
```

### E2E Tests (Playwright):

```
🎭 Scenarios:
   ✅ App launches successfully
   ✅ Canvas renders
   ✅ Zoom in/out works
   ✅ Pan canvas works
   ✅ Panels toggle
   ✅ Keyboard shortcuts
   ⏭️ Element manipulation (skipped - UI not ready)
   ⏭️ Component library (skipped - UI not ready)
   ⏭️ Integration flows (skipped - features pending)

Total: 26 tests (11 passing, 15 skipped)
```

---

## 🚀 چگونه پروژه را اجرا کنیم؟

### Development Mode:

```bash
# 1. Clone repository
git clone https://github.com/matinsanei/Artemis.git
cd artemis-project

# 2. Install dependencies
pnpm install

# 3. Run Electron app
pnpm electron:dev
# یا
pnpm --filter artemis electron:dev

# این دو process رو همزمان اجرا می‌کند:
# - Vite Dev Server (http://localhost:5173)
# - Electron App (window)
```

### Production Build:

```bash
# Build web app
pnpm --filter artemis build
# Output: apps/artemis-electron/dist/

# Build Electron app (with installer)
pnpm --filter artemis electron:build
# Output: apps/artemis-electron/release/
```

### Testing:

```bash
# Unit tests (watch mode)
pnpm test

# Unit tests (run once)
pnpm test:run

# Unit tests (with UI)
pnpm test:ui
# Dashboard: http://0.0.0.0:51204/__vitest__/

# E2E tests
pnpm test:e2e

# E2E tests (with UI)
pnpm test:e2e:ui

# Coverage
pnpm test:coverage
```

---

## 💡 نکات مهم برای توسعه‌دهندگان

### Best Practices:

```typescript
// ✅ DO: Use TypeScript
interface Props {
  id: ElementId;
  onUpdate: (id: ElementId) => void;
}

// ✅ DO: Use Zod validation
const result = schemas.element(data);

// ✅ DO: Use immer for state updates
const newState = produce(state, draft => {
  draft.elements.set(id, element);
});

// ✅ DO: Use useCallback for event handlers
const handleClick = useCallback(() => {
  // ...
}, [deps]);

// ✅ DO: Use useMemo for expensive computations
const filteredElements = useMemo(() => {
  return elements.filter(predicate);
}, [elements, predicate]);

// ❌ DON'T: Mutate state directly
state.elements.set(id, element); // ❌ Bad

// ❌ DON'T: Inline functions in JSX
<button onClick={() => handleClick()} /> // ❌ Bad
```

### Performance Tips:

```
⚡ React.memo برای components با props سنگین
⚡ useCallback برای event handlers
⚡ useMemo برای محاسبات گران
⚡ Lazy loading برای routes
⚡ Code splitting برای chunks بزرگ
⚡ Debounce/Throttle برای frequent events
```

---

## 📝 خلاصه نهایی

### Artemis چیست؟
یک **Visual Development Platform** مدرن برای طراحی و توسعه رابط‌های کاربری بدون نیاز به کد نویسی (یا با کد نویسی کمتر).

### کجا هستیم؟
در مرحله **Alpha Development**. تا الان:
- ✅ Infrastructure کامل شده (Electron, React, TypeScript)
- ✅ Core Engine آماده (Store, Events, Types)
- ✅ UI Components ساخته شده (7 pages)
- ✅ Testing Setup کامل (83 unit + 11 E2E)
- ✅ Error Handling & Validation اضافه شد
- ✅ Performance Optimization انجام شد
- 🔄 Testing Coverage در حال انجام (Day 9-10)
- 🔄 Polish برای Alpha Release (Day 11-14)

### چیکار می‌کنه؟
1. **Canvas** برای طراحی visual
2. **Component Library** با drag & drop
3. **Property Panel** برای کنترل دقیق
4. **Node Editor** برای منطق برنامه
5. **Preview Mode** برای تست
6. **Code Generation** (آینده) برای export

### چی داریم می‌سازیم؟
یک **Webflow/Framer Alternative** که:
- 🎯 Desktop-first (با Electron)
- 🚀 Performance-focused (با React + Vite)
- 🔒 Type-safe (با TypeScript)
- 🧪 Test-covered (با Vitest + Playwright)
- 🎨 Modern UI/UX (با Tailwind)
- 🔌 Extensible (با Plugin System در آینده)

### هدف نهایی:
**تبدیل طراحی به کد production-ready در چند کلیک!**

---

<div align="center">

**Made with ❤️ by Matin Sanei**

[GitHub](https://github.com/matinsanei/Artemis) | [Email](mailto:saneimatin33@gmail.com)

*Last Updated: November 13, 2025*

</div>
