# 🧪 Artemis Testing Documentation

<div align="center">

![Testing](https://img.shields.io/badge/Unit%20Tests-83%20Passing-success?style=for-the-badge)
![E2E Tests](https://img.shields.io/badge/E2E%20Tests-11%20Passing%20%7C%2015%20Skipped-brightgreen?style=for-the-badge)
![Coverage](https://img.shields.io/badge/Coverage-Configured-blue?style=for-the-badge)
![Framework](https://img.shields.io/badge/Framework-Vitest%20%2B%20Playwright-blueviolet?style=for-the-badge)

**مستندات کامل تست‌های Artemis**  
*Complete Testing Documentation for Artemis Project*

[English](#english) | [فارسی](#فارسی)

</div>

---

## 🌟 فارسی

### 📋 فهرست مطالب
- [معماری تست](#معماری-تست)
- [آمار تست‌ها](#آمار-تستها)
- [راهنمای اجرا](#راهنمای-اجرا)
- [ساختار تست‌ها](#ساختار-تستها)
- [تست‌های Unit](#تستهای-unit)
- [تست‌های E2E](#تستهای-e2e)
- [Coverage](#coverage)

---

## 🏗️ معماری تست

Artemis از دو فریمورک تست اصلی استفاده می‌کند:

### 1. **Vitest** - Unit & Integration Tests
- 🚀 **سریع**: Built با Vite
- 🔄 **Watch Mode**: تست خودکار با تغییرات
- 🎨 **UI Dashboard**: رابط گرافیکی تست
- 📊 **Coverage**: گزارش پوشش کد

### 2. **Playwright** - E2E Tests
- 🌐 **Multi-browser**: Chrome, Firefox, Safari
- 📱 **Mobile Testing**: شبیه‌سازی موبایل
- 🎬 **Video Recording**: ضبط تست‌ها
- 🐛 **Debug Mode**: دیباگ تعاملی

---

## 📊 آمار تست‌ها

### نتایج کلی (Updated: Nov 13, 2025)

#### Unit Tests (Vitest)
```
✅ Total Tests:    83 passing
✅ Test Files:     6 files
⏱️  Duration:      ~2s
📦 Packages:       3 (core, canvas, codegen)
```

#### E2E Tests (Playwright)
```
🟢 Passed:         11/26 tests (42%)
⏭️  Skipped:        15/26 tests (58% - UI not implemented)
⏱️  Duration:      ~27s
🌐 Browser:        Chromium
📊 HTML Report:    pnpm exec playwright show-report
```

### توزیع تست‌ها

#### Unit Tests به پکیج

| Package | Tests | Files | Status |
|---------|-------|-------|--------|
| **artemis-core** | 47 | 3 | ✅ |
| **artemis-canvas** | 5 | 2 | ✅ |
| **artemis-codegen** | 31 | 1 | ✅ |
| **Total** | **83** | **6** | **✅** |

#### E2E Tests به دسته

| Test Suite | Tests | Passed | Skipped | Status |
|------------|-------|--------|---------|--------|
| **App Basic** | 2 | 2 | 0 | ✅ All Pass |
| **Canvas Rendering** | 1 | 1 | 0 | ✅ Pass |
| **Canvas - Basic** | 3 | 3 | 0 | ✅ All Pass |
| **Canvas - Panels** | 2 | 2 | 0 | ✅ All Pass |
| **Canvas - Zoom** | 1 | 1 | 0 | ✅ Pass |
| **Canvas - Keyboard** | 4 | 2 | 2 | � Partial |
| **Canvas - Performance** | 2 | 2 | 0 | ✅ All Pass |
| **Element Management** | 1 | 0 | 1 | ⏭️ Skipped |
| **Component Library** | 2 | 0 | 2 | ⏭️ Skipped |
| **Integration Tests** | 8 | 0 | 8 | ⏭️ Skipped |
| **Total** | **26** | **11** | **15** | **� 42%** |

---

## 🚀 راهنمای اجرا

### نصب Dependencies

```bash
pnpm install
```

### اجرای تست‌ها

#### 🔹 اجرای همه تست‌ها (یک‌بار)
```bash
pnpm test:run
```

#### 🔹 Watch Mode (اجرای خودکار با تغییرات)
```bash
pnpm test
```

#### 🔹 UI Dashboard (رابط گرافیکی)
```bash
pnpm test:ui
```
🌐 دسترسی: `http://0.0.0.0:51204/__vitest__/`

#### 🔹 Coverage Report (گزارش پوشش کد)
```bash
pnpm test:coverage
```

### E2E Tests (Playwright)

#### 🔹 اجرای تست‌های E2E

**مرحله 1: اجرای Dev Server**
```bash
cd apps/artemis-electron
pnpm start
# یا برای Electron:
pnpm electron:dev
```

**مرحله 2: اجرای تست‌ها** (در ترمینال جدید)
```bash
pnpm test:e2e
```

**نتیجه:** 
- ✅ 11 تست موفق
- ⏭️ 15 تست skip شده (منتظر پیاده‌سازی UI)
- 📊 HTML Report: `pnpm exec playwright show-report`

#### 🔹 E2E UI Mode
```bash
pnpm test:e2e:ui
```

#### 🔹 Debug Mode
```bash
pnpm test:e2e:debug
```

#### 🔹 تست فقط یک فایل
```bash
pnpm playwright test tests/e2e/canvas.spec.ts
```

---

## � توضیحات E2E Tests

### وضعیت فعلی

E2E tests به صورت کامل نوشته شده‌اند و **11 تست موفقیت‌آمیز** اجرا می‌شوند:

1. ✅ **Server اجرا می‌شود** - Vite روی `localhost:5173`
2. ✅ **Browser متصل می‌شود** - Chromium با موفقیت صفحه رو باز می‌کنه
3. ✅ **UI اصلی کار می‌کنه** - MainVisualEditor، Toolbar، Panels همه render می‌شن
4. ⏭️ **15 تست skip شده** - قابلیت‌هایی که هنوز پیاده‌سازی نشدن (add element, drag-drop, etc.)

### تست‌های موجود

#### 📄 `tests/e2e/app.spec.ts` (2 tests - ✅ All Pass)
- ✅ Load application
- ✅ Display main layout

#### 📄 `tests/e2e/canvas.spec.ts` (13 tests - 8 Pass, 5 Skip)

**Canvas - Basic Rendering (3 tests):**
- ✅ Main visual editor loads successfully
- ✅ Canvas toolbar is visible
- ✅ Sidebar toggle system is present

**Canvas - Panel Controls (2 tests):**
- ✅ Left panel can be toggled
- ✅ Right panel can be toggled

**Canvas - Zoom Controls (1 test):**
- ✅ Zoom controls are accessible

**Canvas - Keyboard Shortcuts (4 tests):**
- ✅ Undo shortcut is documented (Ctrl+Z)
- ✅ Redo shortcut is documented (Ctrl+Y)
- ✅ Save shortcut is documented (Ctrl+S)
- ✅ Delete shortcut is documented (Del)

**Canvas - Component Structure (3 tests):**
- ✅ Mode transition controller is present
- ✅ Three-column layout is structured correctly
- ✅ Center canvas area is properly structured

**Canvas - Performance (2 tests):**
- ✅ Page loads within acceptable time (<10s)
- ✅ UI is responsive after load

**Element Management (1 test):**
- ⏭️ Can add element to canvas (skipped - UI not implemented)

**Selection & Transform (3 tests):**
- ⏭️ Can select element on canvas (skipped)
- ⏭️ Zoom controls work (skipped)
- ⏭️ Pan with right-click drag (skipped)

**Component Library (2 tests):**
- ⏭️ Component library panel is accessible (skipped)
- ⏭️ Can drag component from library to canvas (skipped)

#### 📄 `tests/e2e/integration.spec.ts` (11 tests - All Skipped)

**Store and Canvas Sync (3 tests):**
- ⏭️ Adding element updates store and canvas (skipped)
- ⏭️ Selecting element updates property panel (skipped)
- ⏭️ Deleting element removes from store and canvas (skipped)

**Visual Editor & Property Panel (2 tests):**
- ⏭️ Changing property updates canvas in real-time (skipped)
- ⏭️ Transform controls update element position (skipped)

**Component Library (2 tests):**
- ⏭️ Searching component library filters results (skipped)
- ⏭️ Component preview shows on hover (skipped)

**Undo/Redo System (2 tests):**
- ⏭️ Undo reverts last action (skipped)
- ⏭️ Redo re-applies undone action (skipped)

**Dark/Light Mode (1 test):**
- ⏭️ Theme toggle switches between modes (skipped)

### چرا برخی تست‌ها skip شدن؟

تست‌هایی که skip شدن منتظر پیاده‌سازی این قابلیت‌ها هستند:

```typescript
// مثال‌هایی از قابلیت‌های در حال توسعه:
- افزودن Element به Canvas
- Drag & Drop از Component Library
- Selection و Transform کنترل‌ها
- Property Panel برای ویرایش properties
- Undo/Redo برای اعمال با element
- Theme Toggle برای تغییر تم
```

این تست‌ها **آماده هستند** و وقتی UI پیاده‌سازی شود، به راحتی می‌توان skip رو برداشت.

### نکات مهم

- 🎯 **11 تست موفق**: UI اصلی، Layout، Toolbar، Performance همه کار می‌کنن
- 📝 **15 تست آماده**: منتظر پیاده‌سازی قابلیت‌های اضافی
- 🏗️ **Skip به جای Fail**: تست‌ها crash نمی‌کنن، فقط منتظرن
- 📊 **HTML Report**: نتایج دقیق با `pnpm exec playwright show-report`
- 🎬 **Screenshots**: در `test-results/` برای تست‌های fail شده

---

## �📁 ساختار تست‌ها

```
artemis-project/
├── packages/
│   ├── artemis-core/
│   │   └── src/
│   │       ├── utils/
│   │       │   └── id.test.ts           ✅ 30 tests
│   │       ├── store.test.ts            ✅ 11 tests
│   │       └── events.test.ts           ✅ 6 tests
│   │
│   ├── artemis-canvas/
│   │   └── src/
│   │       ├── KonvaCanvas.test.tsx     ✅ 2 tests
│   │       └── WebGLCanvas.test.ts      ✅ 3 tests
│   │
│   └── artemis-codegen/
│       └── src/
│           └── generator.test.ts        ✅ 31 tests
│
├── tests/
│   └── e2e/
│       ├── app.spec.ts                  🟡 3 E2E tests (0 passing)
│       ├── canvas.spec.ts               🟡 14 E2E tests (0 passing)
│       └── integration.spec.ts          � 9 E2E tests (1 passing)
│
├── setupTests.ts                        ⚙️ Global setup
├── vite.config.mjs                      ⚙️ Vitest config
└── playwright.config.ts                 ⚙️ Playwright config
```

---

## 🧪 تست‌های Unit

### 1️⃣ **artemis-core/utils/id.test.ts** (30 tests)

#### تست‌های `generateId()`
```typescript
✅ should generate unique IDs for different element types
✅ should include element type in ID format
✅ should generate IDs with correct prefix (div_, button_, etc.)
✅ should create unique IDs across multiple calls
✅ should handle all ElementType enum values
```

#### تست‌های `isValidElementId()`
```typescript
✅ should validate correct element IDs
✅ should reject IDs with invalid format
✅ should reject empty or null IDs
✅ should validate UUID v4 format
✅ should check element type prefix consistency
```

#### تست‌های `extractTypeFromId()`
```typescript
✅ should extract correct ElementType from ID
✅ should return null for invalid IDs
✅ should handle all element type prefixes
✅ should extract type from complex IDs
```

#### تست‌های `regenerateId()`
```typescript
✅ should generate new ID while preserving type
✅ should create unique ID different from original
✅ should maintain element type consistency
✅ should handle invalid input gracefully
```

**کاربرد**: ID Management برای المان‌های canvas

---

### 2️⃣ **artemis-core/store.test.ts** (11 tests)

#### Zustand Store Tests
```typescript
✅ should add element to store
✅ should update existing element
✅ should delete element from store
✅ should get element by ID
✅ should select single element
✅ should select multiple elements
✅ should clear selection
✅ should undo last action
✅ should redo undone action
✅ should maintain history stack correctly
✅ should handle history limits
```

**کاربرد**: State Management برای Visual Editor

**ویژگی‌ها**:
- CRUD عملیات المان‌ها
- Selection Management
- Undo/Redo Functionality
- History Stack

---

### 3️⃣ **artemis-core/events.test.ts** (6 tests)

#### EventBus Tests
```typescript
✅ should emit and listen to events
✅ should pass data with events
✅ should support multiple listeners
✅ should remove listener with off()
✅ should handle once() for single execution
✅ should not trigger once() listener twice
```

**کاربرد**: Event-Driven Communication بین کامپوننت‌ها

**قابلیت‌ها**:
- Publish-Subscribe Pattern
- Multiple Listeners
- One-time Event Handlers
- Event Cleanup

---

### 4️⃣ **artemis-codegen/utils/styleConverter.test.ts** (14 tests)

#### CSS to Tailwind Conversion
```typescript
✅ should convert width and height
✅ should convert padding (all sides)
✅ should convert padding (individual sides)
✅ should convert margin
✅ should convert background-color
✅ should convert text color
✅ should convert font-size
✅ should convert font-weight
✅ should convert border
✅ should convert border-radius
✅ should convert flexbox properties
✅ should convert grid properties
✅ should handle complex CSS combinations
✅ should ignore unsupported properties
```

**کاربرد**: تبدیل CSS به Tailwind برای Code Generation

**پوشش**:
- Layout Properties (width, height, padding, margin)
- Typography (color, font-size, font-weight)
- Borders & Radius
- Flexbox & Grid
- Complex Combinations

---

### 5️⃣ **artemis-codegen/generator.test.ts** (17 tests)

#### Tests for `generateJSX()` helper
```typescript
✅ should generate valid JSX from elements
✅ should generate JSX with multiple styles  
✅ should generate JSX for button element
✅ should generate JSX for text element
✅ should generate JSX for input element
```

#### Tests for `CodeGenerator` class
```typescript
✅ should create CodeGenerator instance
✅ should generate code with React import
✅ should generate component function
✅ should include imports in result
✅ should handle errors gracefully
✅ should support Tailwind style approach
✅ should generate code with custom component name
✅ should handle nested elements
✅ should export default by default
✅ should support named export
```

#### Tests for `generateCode()` helper
```typescript
✅ should generate code using helper function
✅ should accept options
```

**کاربرد**: Code Generation از Element Tree به JSX/TSX

**ویژگی‌ها**:
- تبدیل Elements به React Components
- پشتیبانی Inline Styles و Tailwind
- Custom Component Names
- Default و Named Exports
- Nested Elements Support
- Error Handling

---

### 6️⃣ **artemis-canvas/KonvaCanvas.test.tsx** (2 tests)

```typescript
✅ should export KonvaCanvas component
✅ should be a React component
```

**کاربرد**: React-Konva Canvas Component

**توضیحات**:
- تست‌های ساده برای جلوگیری از React version conflicts
- Mock کامل react-konva به دلیل canvas dependency
- فوکوس روی export و type checking

---

### 6️⃣ **artemis-canvas/WebGLCanvas.test.ts** (3 tests)

```typescript
✅ should export WebGLCanvas class
✅ should be a constructor function
✅ should have dispose method
```

**کاربرد**: Three.js WebGL Infinite Canvas

**توضیحات**:
- تست‌های API-focused
- Mock Three.js برای محیط jsdom
- بررسی وجود متدهای کلیدی

---

## 🎯 تست‌های E2E

### Setup
```typescript
// playwright.config.ts
{
  testDir: './tests/e2e',
  timeout: 30000,
  retries: 2,
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium' },
    { name: 'firefox' },
    { name: 'webkit' },
  ],
}
```

### تست‌های برنامه‌ریزی شده
```
🔜 Canvas Interactions
🔜 Component Library Panel
🔜 Property Panel Updates
🔜 Node Logic Editor
🔜 Preview Mode
🔜 File Management
```

---

## 📊 Coverage

### پیکربندی

```javascript
// vite.config.mjs
coverage: {
  provider: 'v8',
  reporter: ['text', 'json', 'html'],
  exclude: [
    'node_modules/',
    'setupTests.ts',
    '**/*.config.*',
    '**/dist/**',
    '**/*.d.ts',
  ],
}
```

### اجرا

```bash
pnpm test:coverage
```

### گزارش

Coverage report در `./coverage/` تولید می‌شود:
- 📄 `index.html` - گزارش HTML تعاملی
- 📊 `coverage.json` - داده JSON
- 📝 `text` - خروجی متنی در terminal

---

## ⚙️ پیکربندی تست

### Global Setup

**setupTests.ts**:
```typescript
import '@testing-library/jest-dom';
```

### Vitest Config

**vite.config.mjs**:
```javascript
test: {
  environment: 'jsdom',
  globals: true,
  setupFiles: './setupTests.ts',
  css: true,
  exclude: [
    '**/node_modules/**',
    '**/dist/**',
    '**/e2e/**',
  ],
}

server: {
  host: '0.0.0.0',  // دسترسی از شبکه
  port: 51204,
}
```

---

## 🛠️ Dependencies

### Testing Libraries

```json
{
  "vitest": "^4.0.8",
  "@vitest/ui": "^4.0.8",
  "jsdom": "^27.2.0",
  "@testing-library/react": "^16.3.0",
  "@testing-library/dom": "^10.4.1",
  "@testing-library/jest-dom": "^5.17.0",
  "@playwright/test": "^1.56.1",
  "playwright": "^1.56.1"
}
```

---

## 🎓 بهترین روش‌ها (Best Practices)

### 1. نام‌گذاری تست‌ها
```typescript
✅ describe('ComponentName', () => {
  it('should do something specific', () => {
    // test code
  });
});

❌ describe('test', () => {
  it('works', () => {});
});
```

### 2. تست‌های مستقل
```typescript
✅ beforeEach(() => {
  // Reset state
});

❌ // Tests depending on each other
```

### 3. Mock استراتژی
```typescript
✅ vi.mock('module', () => ({
  Component: () => null,
}));

// Import AFTER mock
import { Component } from 'module';
```

### 4. Assertions واضح
```typescript
✅ expect(result).toBe(expected);
expect(element).toBeInTheDocument();

❌ expect(result).toBeTruthy();
```

---

## 🐛 Troubleshooting

### مشکلات رایج

#### 1. React Hook Errors
```
Error: Invalid hook call
```
**حل**: بررسی version مطابقت React در همه پکیج‌ها

#### 2. Canvas Dependency
```
Error: Cannot find module 'canvas'
```
**حل**: Mock کامل react-konva و konva قبل از import

#### 3. Three.js Constructor Error
```
TypeError: X is not a constructor
```
**حل**: استفاده از `vi.fn(function() {})` به جای arrow function

#### 4. Vitest UI not loading
```
Unable to connect to localhost:51204
```
**حل**: اضافه کردن `server: { host: '0.0.0.0' }` به config

---

## 📈 نقشه راه تست (Testing Roadmap)

### ✅ Completed (Nov 13, 2025)
- [x] Setup Vitest + Playwright
- [x] Unit tests for artemis-core (store, events, id utils)
- [x] Unit tests for artemis-codegen (styleConverter)
- [x] Basic tests for artemis-canvas
- [x] Configure Vitest UI on 0.0.0.0
- [x] Testing documentation

### 🔜 Upcoming
- [ ] Integration tests for Visual Editor
- [ ] E2E tests for Canvas interactions
- [ ] E2E tests for Component Library
- [ ] E2E tests for Node Logic Editor
- [ ] Performance tests
- [ ] Visual regression tests
- [ ] API tests
- [ ] Increase coverage to 80%+

---

## 📝 Commit History

```bash
695233b - test(canvas): Add unit tests for KonvaCanvas and WebGLCanvas
eaf246d - test(core): Add comprehensive unit tests for store and events
48e4e96 - test(codegen): Add unit tests for styleConverter utility
f0be67a - test: Setup testing infrastructure with Vitest and Playwright
```

---

## 🤝 مشارکت در تست‌ها

### اضافه کردن تست جدید

1. **فایل تست بسازید**:
```bash
touch packages/[package]/src/[feature].test.ts
```

2. **ساختار تست**:
```typescript
import { describe, it, expect, beforeEach, vi } from 'vitest';

describe('FeatureName', () => {
  beforeEach(() => {
    // Setup
  });

  it('should do something', () => {
    // Arrange
    const input = 'test';
    
    // Act
    const result = myFunction(input);
    
    // Assert
    expect(result).toBe('expected');
  });
});
```

3. **اجرای تست**:
```bash
pnpm test
```

4. **Commit**:
```bash
git add .
git commit -m "test(package): Add tests for feature"
```

---

## 📚 منابع

- [Vitest Documentation](https://vitest.dev/)
- [Playwright Documentation](https://playwright.dev/)
- [Testing Library](https://testing-library.com/)
- [Jest DOM Matchers](https://github.com/testing-library/jest-dom)

---

<div align="center">

**Made with ❤️ for Artemis Project**

![Tests](https://img.shields.io/badge/Tests-83%20%E2%9C%85-success?style=flat-square)
![Vitest](https://img.shields.io/badge/Vitest-4.0.8-729B1B?style=flat-square&logo=vitest)
![Playwright](https://img.shields.io/badge/Playwright-1.56.1-2EAD33?style=flat-square&logo=playwright)

</div>

---

# English

## 📋 Table of Contents
- [Test Architecture](#test-architecture)
- [Test Statistics](#test-statistics)
- [Running Tests](#running-tests)
- [Test Structure](#test-structure)
- [Unit Tests](#unit-tests)
- [E2E Tests](#e2e-tests)
- [Coverage](#coverage-1)

---

## 🏗️ Test Architecture

Artemis uses two main testing frameworks:

### 1. **Vitest** - Unit & Integration Tests
- 🚀 **Fast**: Built with Vite
- 🔄 **Watch Mode**: Auto-run on changes
- 🎨 **UI Dashboard**: Graphical test interface
- 📊 **Coverage**: Code coverage reports

### 2. **Playwright** - E2E Tests
- 🌐 **Multi-browser**: Chrome, Firefox, Safari
- 📱 **Mobile Testing**: Device emulation
- 🎬 **Video Recording**: Test recordings
- 🐛 **Debug Mode**: Interactive debugging

---

## 📊 Test Statistics

### Overall Results (Updated: Nov 13, 2025)

```
✅ Total Tests:    83 passing
✅ Test Files:     7 files
⏱️  Duration:      ~2.3s
📦 Packages:       3 (core, canvas, codegen)
```

### Tests by Package

| Package | Tests | Files | Status |
|---------|-------|-------|--------|
| **artemis-core** | 47 | 3 | ✅ |
| **artemis-canvas** | 5 | 2 | ✅ |
| **artemis-codegen** | 31 | 2 | ✅ |
| **Total** | **83** | **7** | **✅** |

---

## 🚀 Running Tests

### Install Dependencies

```bash
pnpm install
```

### Running Tests

#### 🔹 Run All Tests (Once)
```bash
pnpm test:run
```

#### 🔹 Watch Mode (Auto-run on changes)
```bash
pnpm test
```

#### 🔹 UI Dashboard (Graphical Interface)
```bash
pnpm test:ui
```
🌐 Access: `http://0.0.0.0:51204/__vitest__/`

#### 🔹 Coverage Report
```bash
pnpm test:coverage
```

### E2E Tests (Playwright)

#### 🔹 Run E2E Tests
```bash
pnpm test:e2e
```

#### 🔹 E2E UI Mode
```bash
pnpm test:e2e:ui
```

#### 🔹 Debug Mode
```bash
pnpm test:e2e:debug
```

---

## 📁 Test Structure

```
artemis-project/
├── packages/
│   ├── artemis-core/
│   │   └── src/
│   │       ├── utils/
│   │       │   └── id.test.ts           ✅ 30 tests
│   │       ├── store.test.ts            ✅ 11 tests
│   │       └── events.test.ts           ✅ 6 tests
│   │
│   ├── artemis-canvas/
│   │   └── src/
│   │       ├── KonvaCanvas.test.tsx     ✅ 2 tests
│   │       └── WebGLCanvas.test.ts      ✅ 3 tests
│   │
│   └── artemis-codegen/
│       └── src/
│           └── utils/
│               └── styleConverter.test.ts ✅ 14 tests
│
├── tests/
│   └── e2e/                             🔜 E2E tests
│
├── setupTests.ts                        ⚙️ Global setup
├── vite.config.mjs                      ⚙️ Vitest config
└── playwright.config.ts                 ⚙️ Playwright config
```

---

## 🧪 Unit Tests

### 1️⃣ **artemis-core/utils/id.test.ts** (30 tests)

Tests for ID generation and validation utilities.

**Use Case**: ID Management for canvas elements

---

### 2️⃣ **artemis-core/store.test.ts** (11 tests)

Zustand store tests covering CRUD operations, selection, and history.

**Use Case**: State Management for Visual Editor

---

### 3️⃣ **artemis-core/events.test.ts** (6 tests)

EventBus tests for publish-subscribe pattern.

**Use Case**: Event-Driven Communication

---

### 4️⃣ **artemis-codegen/utils/styleConverter.test.ts** (14 tests)

CSS to Tailwind conversion tests.

**Use Case**: Code Generation

---

### 5️⃣ **artemis-canvas/KonvaCanvas.test.tsx** (2 tests)

Basic export and type tests for React-Konva canvas.

---

### 6️⃣ **artemis-canvas/WebGLCanvas.test.ts** (3 tests)

API tests for Three.js WebGL canvas.

---

## 🎯 E2E Tests

Upcoming E2E tests for:
- Canvas Interactions
- Component Library Panel
- Property Panel
- Node Logic Editor
- Preview Mode
- File Management

---

## 📊 Coverage

### Run Coverage

```bash
pnpm test:coverage
```

Coverage report generated in `./coverage/`:
- 📄 `index.html` - Interactive HTML report
- 📊 `coverage.json` - JSON data
- 📝 `text` - Terminal output

---

## 🛠️ Best Practices

1. **Independent Tests**: Each test should be self-contained
2. **Clear Assertions**: Use specific matchers
3. **Proper Mocking**: Mock external dependencies
4. **Descriptive Names**: Use meaningful test descriptions

---

## 📈 Testing Roadmap

### ✅ Completed
- [x] Setup testing infrastructure
- [x] Core package unit tests
- [x] Canvas package basic tests
- [x] Codegen utility tests
- [x] Configure Vitest UI

### 🔜 Upcoming
- [ ] Integration tests
- [ ] E2E test suite
- [ ] Performance tests
- [ ] Visual regression tests
- [ ] Increase coverage to 80%+

---

<div align="center">

**Made with ❤️ for Artemis Project**

![Tests](https://img.shields.io/badge/Tests-66%20%E2%9C%85-success?style=flat-square)

</div>
