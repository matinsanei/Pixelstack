# Artemis API Backend

RESTful API server for Artemis SDUI Engine - provides backend services for canvas management, code generation, and project persistence.

## 🚀 Quick Start

```bash
# Install dependencies
pnpm install

# Start development server
pnpm dev

# Start production server
pnpm start
```

Server runs on `http://localhost:3100`

## 📡 API Endpoints

### Canvas Management
- `GET /api/canvas/state` - Get current canvas state
- `POST /api/canvas/state` - Update canvas state
- `POST /api/canvas/elements` - Add element
- `PUT /api/canvas/elements/:id` - Update element
- `DELETE /api/canvas/elements/:id` - Delete element
- `POST /api/canvas/undo` - Undo last action
- `POST /api/canvas/clear` - Clear canvas

### Code Generation
- `POST /api/codegen/generate` - Generate React/Vue/Angular code
- `POST /api/codegen/generate-project` - Generate full project structure

### Effects
- `GET /api/effects/list` - Get all effects
- `GET /api/effects/:id` - Get effect by ID
- `POST /api/effects/apply` - Apply effect to element
- `POST /api/effects/custom` - Create custom effect

### Projects
- `GET /api/projects` - List all projects
- `GET /api/projects/:id` - Get project details
- `POST /api/projects` - Create project
- `PUT /api/projects/:id` - Update project
- `DELETE /api/projects/:id` - Delete project
- `GET /api/projects/:id/export` - Export project

### Health
- `GET /health` - Health check

## 🏗️ Architecture

```
artemis-api/
├── src/
│   ├── server.js           # Express app & server
│   └── routes/
│       ├── canvas.js       # Canvas state management
│       ├── codegen.js      # Code generation
│       ├── effects.js      # Effects library
│       └── project.js      # Project persistence
├── package.json
└── .env.example
```

## 🔧 Environment Variables

Copy `.env.example` to `.env` and configure:

```env
PORT=3100
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
```

## 📦 Dependencies

- **express** - Web framework
- **cors** - CORS middleware
- **helmet** - Security headers
- **compression** - Response compression
- **dotenv** - Environment variables

## 🔗 Integration with Frontend

Frontend uses `/src/services/api.js`:

```javascript
import { artemisAPI } from './services/api';

// Get canvas state
const state = await artemisAPI.getCanvasState();

// Generate code
const result = await artemisAPI.generateCode(elements, options);
```

## 📝 Notes

- Currently uses in-memory storage
- For production: add PostgreSQL/MongoDB
- Future: WebSocket support for real-time collaboration
- Future: Authentication & authorization
