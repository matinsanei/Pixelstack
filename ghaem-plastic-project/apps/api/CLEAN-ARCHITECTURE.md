# Clean Architecture - Backend API

## 📁 Structure

```
src/
├── api/                    # Route handlers (controllers) - LEGACY
├── controllers/            # Business logic controllers (NEW)
├── services/              # Core business logic
├── repositories/          # Data access layer
├── middlewares/           # Custom middlewares
│   └── validate.middleware.js  # Zod validation middleware
├── validators/            # Zod schemas for validation
│   ├── auth.validators.js
│   └── product.validators.js
├── dto/                   # Data Transfer Objects
├── models/                # Database schemas (Mongoose)
├── routes/                # Express routes with validation (NEW)
│   └── auth.routes.js     # Refactored routes
├── config/                # Configuration files
├── utils/                 # Helper functions
└── types/                 # TypeScript types (future)
```

## 🎯 Architecture Principles

### 1. **Separation of Concerns**
- **Routes**: Define endpoints and apply middlewares
- **Controllers**: Handle HTTP requests/responses
- **Services**: Business logic and orchestration
- **Repositories**: Database operations
- **Validators**: Input validation schemas

### 2. **Dependency Flow**
```
Routes → Middlewares → Controllers → Services → Repositories → Database
                ↓
           Validators
```

### 3. **Validation with Zod**

#### Define Schema
```javascript
// src/validators/user.validators.js
import { z } from 'zod';

export const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2).max(100)
});
```

#### Use in Routes
```javascript
// src/routes/user.routes.js
import { validateBody } from '../middlewares/validate.middleware.js';
import { createUserSchema } from '../validators/user.validators.js';

router.post('/users', 
  validateBody(createUserSchema),
  userController.create
);
```

#### Controller receives validated data
```javascript
// src/controllers/user.controller.js
export const create = async (req, res, next) => {
  try {
    // req.body is already validated and typed!
    const user = await userService.createUser(req.body);
    res.status(201).json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
};
```

## 🔧 Features

### ✅ Implemented
- Clean folder structure
- Zod validation middleware
- Auth validators (register, login, OTP, etc.)
- Product validators (CRUD, filters)
- Refactored auth routes with validation

### 🚧 In Progress
- Refactor all controllers
- Create service layer
- Repository pattern for database
- DTOs for responses

### 📋 Planned
- TypeScript migration
- Unit tests
- Integration tests
- API documentation (Swagger)

## 📚 Usage Examples

### 1. Creating a New Route with Validation

```javascript
// 1. Define validator
// src/validators/blog.validators.js
export const createPostSchema = z.object({
  title: z.string().min(5).max(200),
  content: z.string().min(50),
  tags: z.array(z.string()).optional()
});

// 2. Create route
// src/routes/blog.routes.js
import { validateBody } from '../middlewares/validate.middleware.js';
import { createPostSchema } from '../validators/blog.validators.js';

router.post('/posts', 
  validateBody(createPostSchema),
  blogController.createPost
);

// 3. Controller
// src/controllers/blog.controller.js
export const createPost = async (req, res, next) => {
  try {
    const post = await blogService.create(req.body);
    res.json({ success: true, data: post });
  } catch (error) {
    next(error);
  }
};
```

### 2. Validation Response Format

When validation fails, client receives:
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "email",
      "message": "Invalid email format",
      "code": "invalid_string"
    },
    {
      "field": "password",
      "message": "Password must be at least 8 characters",
      "code": "too_small"
    }
  ]
}
```

## 🔐 Security

- Input validation prevents injection attacks
- Automatic data sanitization
- Type coercion and transformation
- Extra field removal (unless explicitly allowed)

## 🚀 Next Steps

1. Migrate remaining routes to use validators
2. Create service layer for each domain
3. Implement repository pattern
4. Add comprehensive tests
5. Generate API documentation

## 📖 Resources

- [Zod Documentation](https://zod.dev/)
- [Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html)
- [Express Best Practices](https://expressjs.com/en/advanced/best-practice-security.html)
