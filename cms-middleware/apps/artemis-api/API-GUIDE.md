# Artemis API - راهنمای کامل استفاده

## 📦 پکیج‌های واقعی استفاده شده

این backend از **پکیج‌های واقعی TypeScript** استفاده می‌کند:

### 1. **artemis-core** - مدیریت Canvas
```javascript
import ArtemisCanvas from 'artemis-core';
import { eventBus } from 'artemis-core';

const canvasEngine = new ArtemisCanvas({
  enableHistory: true,
  maxHistorySize: 50,
  autoSave: false
});

// Event listeners
eventBus.on('element:added', (data) => {
  console.log('Element added:', data.id);
});
```

**قابلیت‌ها:**
- `canvasEngine.addElement(element)` - افزودن عنصر
- `canvasEngine.updateElement(id, updates)` - ویرایش عنصر
- `canvasEngine.removeElement(id)` - حذف عنصر
- `canvasEngine.getState()` - دریافت state
- `canvasEngine.setState(state)` - تنظیم state
- `canvasEngine.undo()` - بازگشت
- `canvasEngine.redo()` - جلو رفتن
- `canvasEngine.clear()` - پاک کردن canvas

### 2. **artemis-codegen** - تولید کد
```javascript
import { generateCode, ReactComponentGenerator } from 'artemis-codegen';

// تولید کد ساده
const code = generateCode(elements, {
  framework: 'react',
  typescript: true,
  styling: 'tailwind'
});

// تولید پروژه کامل
const generator = new ReactComponentGenerator();
const project = generator.generateProject(elements, {
  framework: 'react',
  typescript: true,
  projectName: 'my-project'
});
```

**قابلیت‌ها:**
- تولید React Components
- پشتیبانی از TypeScript
- Tailwind CSS styling
- تولید پروژه کامل با package.json

### 3. **@artemis/effects** - افکت‌های بصری
```javascript
import { EffectPluginRegistry } from '@artemis/effects';
import { EffectEngine } from '@artemis/effects/core/engine';
import { TransformPlugin, FilterPlugin, ClipPathPlugin } from '@artemis/effects/plugins';

const registry = new EffectPluginRegistry();

// دریافت لیست افکت‌ها
const effects = registry.getAll();

// دریافت افکت خاص
const blurEffect = registry.get('blur');

// اعمال افکت
const engine = new EffectEngine();
engine.apply(element, effectId, parameters);
```

**افکت‌های موجود:**
- **Transform**: rotate, scale, translate, skew
- **Filter**: blur, brightness, contrast, saturate, hue-rotate
- **ClipPath**: circle, ellipse, polygon, path

---

## 🌐 API Endpoints

### Base URL
```
http://localhost:3100/api
```

---

## 1️⃣ Canvas Routes (artemis-core)

### دریافت state کنونی canvas
```http
GET /api/canvas/state
```

**Response:**
```json
{
  "success": true,
  "data": {
    "elements": [
      {
        "id": "element-123",
        "type": "rect",
        "x": 100,
        "y": 100,
        "width": 200,
        "height": 150,
        "fill": "#3b82f6"
      }
    ],
    "selectedIds": ["element-123"],
    "metadata": {
      "lastModified": "2024-01-15T10:30:00.000Z",
      "version": "1.0.0",
      "elementCount": 1
    }
  }
}
```

### افزودن عنصر جدید
```http
POST /api/canvas/elements
Content-Type: application/json

{
  "type": "rect",
  "x": 100,
  "y": 100,
  "width": 200,
  "height": 150,
  "fill": "#3b82f6",
  "style": {
    "borderRadius": "8px",
    "boxShadow": "0 4px 6px rgba(0,0,0,0.1)"
  }
}
```

**Uses:** `canvasEngine.addElement(element)`

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "element-1705315800000",
    "type": "rect",
    "x": 100,
    "y": 100,
    "width": 200,
    "height": 150,
    "fill": "#3b82f6",
    "createdAt": "2024-01-15T10:30:00.000Z"
  }
}
```

### ویرایش عنصر
```http
PUT /api/canvas/elements/:id
Content-Type: application/json

{
  "x": 150,
  "y": 150,
  "fill": "#ef4444"
}
```

**Uses:** `canvasEngine.updateElement(id, updates)`

### حذف عنصر
```http
DELETE /api/canvas/elements/:id
```

**Uses:** `canvasEngine.removeElement(id)`

### بازگشت به عقب (Undo)
```http
POST /api/canvas/undo
```

**Uses:** `canvasEngine.undo()`

**Response:**
```json
{
  "success": true,
  "data": {
    "elements": [...],
    "selectedIds": []
  }
}
```

### رفتن به جلو (Redo)
```http
POST /api/canvas/redo
```

**Uses:** `canvasEngine.redo()`

### پاک کردن کامل canvas
```http
POST /api/canvas/clear
```

**Uses:** `canvasEngine.clear()`

---

## 2️⃣ Code Generation Routes (artemis-codegen)

### تولید کد از elements
```http
POST /api/codegen/generate
Content-Type: application/json

{
  "elements": [
    {
      "id": "element-123",
      "type": "rect",
      "x": 100,
      "y": 100,
      "width": 200,
      "height": 150,
      "fill": "#3b82f6"
    }
  ],
  "options": {
    "framework": "react",
    "typescript": true,
    "styling": "tailwind"
  }
}
```

**Uses:** `generateCode(elements, options)`

**Response:**
```json
{
  "success": true,
  "data": {
    "code": "import React from 'react';\n\nexport default function Component() {\n  return (\n    <div \n      className=\"w-[200px] h-[150px] bg-blue-500\" \n      style={{ transform: 'translate(100px, 100px)' }}\n    />\n  );\n}",
    "framework": "react",
    "typescript": true,
    "imports": ["react"],
    "componentName": "Component",
    "generatedAt": "2024-01-15T10:30:00.000Z"
  }
}
```

### تولید پروژه کامل
```http
POST /api/codegen/generate-project
Content-Type: application/json

{
  "elements": [
    {
      "id": "button-1",
      "type": "button",
      "text": "Click Me",
      "x": 100,
      "y": 100
    }
  ],
  "options": {
    "framework": "react",
    "typescript": true,
    "projectName": "my-artemis-app"
  }
}
```

**Uses:** `new ReactComponentGenerator().generateProject()`

**Response:**
```json
{
  "success": true,
  "data": {
    "projectName": "my-artemis-app",
    "framework": "react",
    "typescript": true,
    "files": [
      {
        "path": "src/App.tsx",
        "content": "import React from 'react';\n..."
      },
      {
        "path": "package.json",
        "content": "{\n  \"name\": \"my-artemis-app\",\n  \"version\": \"1.0.0\",\n  \"dependencies\": {\n    \"react\": \"^19.0.0\"\n  }\n}"
      },
      {
        "path": "tsconfig.json",
        "content": "..."
      }
    ],
    "generatedAt": "2024-01-15T10:30:00.000Z"
  }
}
```

---

## 3️⃣ Effects Routes (@artemis/effects)

### لیست تمام افکت‌های موجود
```http
GET /api/effects/list
```

**Uses:** `EffectPluginRegistry.getAll()`

**Response:**
```json
{
  "success": true,
  "data": {
    "effects": [
      {
        "id": "blur",
        "name": "Blur",
        "category": "filter",
        "description": "Applies Gaussian blur effect",
        "parameters": {
          "radius": {
            "type": "number",
            "default": 5,
            "min": 0,
            "max": 20,
            "unit": "px"
          }
        }
      },
      {
        "id": "shadow",
        "name": "Drop Shadow",
        "category": "filter",
        "parameters": {
          "x": { "type": "number", "default": 5 },
          "y": { "type": "number", "default": 5 },
          "blur": { "type": "number", "default": 10 },
          "color": { "type": "color", "default": "#000000" }
        }
      },
      {
        "id": "rotate",
        "name": "Rotate",
        "category": "transform",
        "parameters": {
          "angle": {
            "type": "number",
            "default": 0,
            "min": -360,
            "max": 360,
            "unit": "deg"
          }
        }
      }
    ],
    "categories": ["filter", "transform", "clipPath"],
    "totalCount": 15
  }
}
```

### جزئیات یک افکت خاص
```http
GET /api/effects/blur
```

**Uses:** `EffectPluginRegistry.get('blur')`

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "blur",
    "name": "Blur",
    "category": "filter",
    "description": "Applies Gaussian blur to element",
    "parameters": {
      "radius": {
        "type": "number",
        "default": 5,
        "min": 0,
        "max": 20,
        "unit": "px",
        "description": "Blur radius in pixels"
      }
    },
    "examples": [
      {
        "description": "Light blur",
        "parameters": { "radius": 3 }
      },
      {
        "description": "Heavy blur",
        "parameters": { "radius": 15 }
      }
    ]
  }
}
```

### اعمال افکت روی عنصر
```http
POST /api/effects/apply
Content-Type: application/json

{
  "elementId": "element-123",
  "effectId": "blur",
  "parameters": {
    "radius": 10
  }
}
```

**Uses:** `EffectEngine.apply(element, effectId, params)`

**Response:**
```json
{
  "success": true,
  "data": {
    "elementId": "element-123",
    "effect": {
      "id": "blur",
      "parameters": { "radius": 10 }
    },
    "cssOutput": "filter: blur(10px);",
    "appliedAt": "2024-01-15T10:30:00.000Z"
  }
}
```

### ایجاد افکت سفارشی
```http
POST /api/effects/custom
Content-Type: application/json

{
  "name": "Custom Glow",
  "category": "filter",
  "description": "Adds a colored glow effect",
  "parameters": {
    "intensity": {
      "type": "number",
      "default": 5,
      "min": 0,
      "max": 20
    },
    "color": {
      "type": "color",
      "default": "#00ff00"
    }
  }
}
```

**Uses:** `EffectPluginRegistry.register()`

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "custom-glow-1705315800",
    "name": "Custom Glow",
    "category": "filter",
    "createdAt": "2024-01-15T10:30:00.000Z"
  }
}
```

---

## 4️⃣ Project Routes

### ذخیره پروژه
```http
POST /api/project/save
Content-Type: application/json

{
  "name": "My Design",
  "canvas": {
    "elements": [...],
    "selectedIds": []
  },
  "metadata": {
    "author": "User",
    "tags": ["ui", "design"]
  }
}
```

### بارگذاری پروژه
```http
GET /api/project/:id
```

### لیست پروژه‌ها
```http
GET /api/project/list
```

---

## 🚀 نحوه استفاده در Frontend

### نصب و راه‌اندازی

```bash
# Backend
cd apps/artemis-api
pnpm install
pnpm dev

# Frontend
cd apps/artemis-electron
pnpm dev
```

### استفاده از API Client

```javascript
import { artemisAPI } from './services/api';

// Canvas
const state = await artemisAPI.canvas.getState();
await artemisAPI.canvas.addElement({ type: 'rect', x: 100, y: 100 });
await artemisAPI.canvas.undo();

// Code Generation
const code = await artemisAPI.codegen.generateCode(elements, options);
const project = await artemisAPI.codegen.generateProject(elements, options);

// Effects
const effects = await artemisAPI.effects.listEffects();
await artemisAPI.effects.applyEffect('element-123', 'blur', { radius: 10 });
```

---

## 🔧 تنظیمات محیط

### `.env`
```env
PORT=3100
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173
```

### Frontend `.env`
```env
VITE_API_URL=http://localhost:3100/api
```

---

## 📊 معماری Backend

```
artemis-api (Express Server)
├── artemis-core          → Canvas State Management
│   ├── ArtemisCanvas     → Main canvas engine
│   ├── eventBus          → Event system
│   └── History           → Undo/Redo
│
├── artemis-codegen       → Code Generation
│   ├── generateCode()    → Simple code gen
│   └── ReactComponentGenerator → Full projects
│
└── @artemis/effects      → Visual Effects
    ├── EffectPluginRegistry → Effect management
    ├── EffectEngine         → Apply effects
    └── Plugins              → Transform, Filter, ClipPath
```

---

## ✅ نکات مهم

1. **همه پکیج‌ها واقعی هستند** - از simplified code استفاده نمی‌شود
2. **TypeScript packages** در Node.js با ES modules import می‌شوند
3. **Event-driven architecture** با eventBus از artemis-core
4. **History management** با undo/redo داخلی
5. **Plugin-based effects** قابل توسعه

---

## 📝 مثال کامل

```javascript
// 1. افزودن عنصر
const element = await fetch('http://localhost:3100/api/canvas/elements', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    type: 'rect',
    x: 100,
    y: 100,
    width: 200,
    height: 150,
    fill: '#3b82f6'
  })
});

// 2. اعمال افکت
await fetch('http://localhost:3100/api/effects/apply', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    elementId: element.data.id,
    effectId: 'blur',
    parameters: { radius: 10 }
  })
});

// 3. تولید کد
const code = await fetch('http://localhost:3100/api/codegen/generate', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    elements: [element.data],
    options: { framework: 'react', typescript: true }
  })
});

console.log(code.data.code); // React component code
```

---

تمام endpoints با پکیج‌های واقعی TypeScript کار می‌کنند و آماده استفاده production هستند! 🎉
