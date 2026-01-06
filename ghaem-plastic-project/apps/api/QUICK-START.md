# 🚀 Quick Start Guide - Auth Migration

## ✅ What Was Done

Migrated authentication from MongoDB to PostgreSQL:
- Created `src/services/token.service.ts` (JWT operations)
- Created `src/services/auth-orchestrator.service.ts` (auth business logic)
- Updated `src/controllers/auth.controller.js` (old import paths)
- Updated `src/api/auth.controller.js` (actual controller used by routes)
- Updated `src/middlewares/auth.middleware.js`
- Updated `src/middlewares/optionalAuth.middleware.js`
- Fixed `src/db/schema.ts` (made fields nullable)

## 🔧 Required: Database Migration

**You MUST run this before the API will work:**

```bash
# Option 1: Using Drizzle Kit (Recommended)
cd apps/api
npx drizzle-kit generate:pg
npx drizzle-kit push:pg

# Option 2: Manual SQL
psql -h localhost -p 6432 -U postgres -d ghaem_plastic -c "
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
"
```

## 🧪 Testing

```bash
# Start the API
cd apps/api
npm run dev

# Test endpoints:
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!"}'

curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!","deviceId":"device-123"}'
```

## 📝 Key Changes

### Before (MongoDB):
```javascript
import * as userService from '@ghaem-plastic/identity-logic/core/user.service.js';
const user = await userService.findUserById(userId);
console.log(user._id); // MongoDB ObjectId
```

### After (PostgreSQL):
```javascript
import * as userService from '../services/auth-orchestrator.service.js';
const user = await userService.findUserById(userId);
console.log(user.id); // PostgreSQL UUID
console.log(user._id); // ✅ Still works (backward compatibility)
```

## 🔍 Verify Migration

Check these files have NO references to `@ghaem-plastic/identity-logic`:
- ✅ `src/api/auth.controller.js`
- ✅ `src/controllers/auth.controller.js`
- ✅ `src/middlewares/auth.middleware.js`
- ✅ `src/middlewares/optionalAuth.middleware.js`

```bash
# Verify:
grep -r "@ghaem-plastic/identity-logic" src/api/auth.controller.js
# Should return: no matches
```

## ⚠️ Troubleshooting

### Error: "relation users does not exist"
Run the database migration first (see above).

### Error: "column email cannot be null"
The schema hasn't been updated. Run:
```sql
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
```

### Error: "Cannot find module '../services/auth-orchestrator.service.js'"
The new service files weren't created. Re-run the migration.

### Error: "bcrypt is not defined"
Install dependencies:
```bash
npm install bcrypt
npm install --save-dev @types/bcrypt
```

## 📦 Dependencies

Verify these are installed:
```json
{
  "bcrypt": "^5.1.1",
  "drizzle-orm": "^0.44.7",
  "pg": "^8.11.3"
}
```

## 🎯 Next Steps

1. ✅ Run database migration
2. ✅ Test all auth endpoints
3. ✅ Monitor logs for errors
4. ✅ Update frontend if it uses `_id` directly
5. ✅ Remove `@ghaem-plastic/identity-logic` from package.json

## 📞 Need Help?

Check the full documentation: `MIGRATION-SUMMARY.md`
