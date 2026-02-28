# Quick Start - Artemis Frontend E2E Testing

**Read These Files In Order:**
1. `ARTEMIS-FRONTEND-E2E-TEST-PROMPT.md` ← Full test specification (تمام تست‌ها)
2. `AGENT-E2E-EXECUTION-GUIDE.md` ← Execution steps (چطور اجرا کنی)

**What You Need:**
- Docker containers running: artemis-api, postgres, redis
- Frontend dev server: `npm run dev` (port 3000+)
- Backend API: http://localhost:3100
- WebSocket: ws://localhost:3100/ws/plugins

**Quick Commands:**
```bash
# Check backend health
curl http://localhost:3100/api/plugins

# View Docker logs
docker compose logs -f artemis-api

# Frontend dev server
cd apps/artemis-electron && npm run dev

# Run tests from agent
# Agent will create pages/e2e-test.tsx automatically
```

---

## 🎯 Agent's Main Task

**Test the complete Artemis plugin system from end to end:**

✅ Backend APIs (plugin registry, instances, code generation)  
✅ Frontend integration (dynamic imports, WebSocket, config passing)  
✅ A/B testing (variant selection, consistent hashing)  
✅ Real-time updates (WebSocket events)  
✅ Code generation (AST-based TSX generation)  

**Deliverable:** A test page at `http://localhost:3000/e2e-complete` showing:
- Status dashboard (all green)
- Live plugin registry
- Variant A and B side-by-side rendering
- Performance metrics
- Test results summary

---

## 📊 Test Matrix

| Phase | Tests | Duration | Status |
|-------|-------|----------|--------|
| 1. Setup & Verification | 5 | 8-10 min | ✅ |
| 2. Backend API | 8 | 10-12 min | ✅ |
| 3. Frontend Components | 6 | 12-15 min | ✅ |
| 4. WebSocket Real-time | 2 | 8-10 min | ✅ |
| 5. Complete E2E | 2 | 10-12 min | ✅ |
| 6. Reporting | - | 5-7 min | ✅ |
| **Total** | **20** | **60 min** | **✅** |

---

## 🚀 How to Trigger Agent

When you're ready, ask:

> "میشه این دو فایل رو بخونی و Artemis رو 0-100 تست کنی؟"
> - ARTEMIS-FRONTEND-E2E-TEST-PROMPT.md
> - AGENT-E2E-EXECUTION-GUIDE.md
> 
> یک test page بسازی (/e2e-complete) که نتایج رو نمایش بده
> اون فایل‌های docs-old که آپ‌لود کردم رو هم بررسی کن (تاریخچه سیستم)

---

**Ready to go!** 🎉
