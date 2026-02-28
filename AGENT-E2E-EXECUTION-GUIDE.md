# 🚀 ARTEMIS FRONTEND E2E TEST - AGENT EXECUTION GUIDE

**Target:** GitHub Copilot Coding Agent  
**Task:** End-to-End Testing of Artemis Plugin System with Next.js Frontend  
**Complexity:** Enterprise-Grade (10+ components, 50+ endpoints, A/B testing)  
**Estimated Duration:** 45-60 minutes  

---

## 🎯 PRIMARY OBJECTIVE

**ایجنت باید ثابت کند که:**

سیستم Artemis پلاگین کامل و production-ready است برای Next.js integration با:
1. ✅ **Backend integrity** - تمام APIs کار می‌کنند
2. ✅ **Plugin lifecycle** - upload → register → generate → render
3. ✅ **Frontend integration** - Dynamic imports + WebSocket + A/B testing
4. ✅ **Real-time updates** - Live plugin registry changes
5. ✅ **A/B testing** - Consistent bucketing + variant assignment

---

## 📋 PHASE 1: ENVIRONMENT SETUP & VERIFICATION (8-10 min)

### 1.1 Pre-Flight Checks
```bash
# کار شامل:
1. Docker containers running (artemis-api, postgres, redis)
2. artemis-api logs برای errors
3. Frontend dev server running (port 3000 یا بالاتر)
4. API connectivity (ping http://localhost:3100/api/health)
5. WebSocket availability (ws://localhost:3100/ws/plugins)
```

### 1.2 Log Baseline Collection
```bash
# برای مقایسه بعدی:
- Docker container logs: docker compose logs --tail=50
- Frontend console: clear console, save baseline
- Performance baseline: chrome devtools open
```

### 1.3 Database State Reset
```bash
# تمام قدیمی tests رو پاک کن:
curl -X POST http://localhost:3100/api/plugins/reset \
  -H "Authorization: Bearer $TEST_TOKEN"

# یا:
docker exec artemis-api rm -rf /app/plugins/test-*
docker exec artemis-postgres pg_isready
```

**معیار موفقیت:**
- ✅ تمام services responsive هستند
- ✅ Database connection کار می‌کند
- ✅ API endpoints HTTP 200 دارند
- ✅ Logs clean هستند (no critical errors)

---

## 📊 PHASE 2: API INTEGRATION TESTING (10-12 min)

### 2.1 Plugin Registry Endpoint Testing
```bash
Test 1: GET /api/plugins
├─ Request: curl http://localhost:3100/api/plugins
├─ Expected: { success: true, plugins: [...] }
├─ Validate: schema, length >= 2
└─ Record: response time

Test 2: GET /api/plugins/live-registry
├─ Request: curl http://localhost:3100/api/plugins/live-registry
├─ Expected: { success: true, registry: [...], timestamp: ... }
├─ Validate: registry count, lastUpdate field
└─ Record: cache hit/miss

Test 3: GET /api/plugins/:id (existing plugin)
├─ Request: curl http://localhost:3100/api/plugins/hero-section
├─ Expected: full manifest with all required fields
├─ Validate: manifest.id, manifest.type, manifest.actions
└─ Validate fields:
    - id, name, displayName, version
    - type (ui-component|logic|auth)
    - context (client|server|hybrid)
    - actions (array with id, name, inputs, output)
    - dependencies (array)
    - configSchema (array or empty)
    - artemisVersion
```

### 2.2 Instance Management Testing
```bash
Test 4: POST /api/plugins/install (create variant A)
├─ Request:
│  {
│    "pluginId": "hero-section",
│    "projectId": "e2e-test-001",
│    "config": {
│      "heading": "Welcome Variant A",
│      "ctaColor": "blue"
│    },
│    "variant": "A"
│  }
├─ Expected: { success: true, instance: {...} }
├─ Validate:
│  - instance.id (uuid)
│  - instance.variant === "A"
│  - instance.status === "installed"
│  - instance.config preserved
└─ Record: instance.id for later use

Test 5: POST /api/plugins/install (create variant B)
├─ Same as Test 4, but variant=B and different config
├─ config.heading: "Welcome Variant B"
├─ config.ctaColor: "red"
└─ Record: instance.id for variant B

Test 6: GET /api/plugins/instances/:projectId
├─ Request: curl "http://localhost:3100/api/plugins/instances/e2e-test-001?userId=test-user-001"
├─ Expected: { success: true, instances: [...] }
├─ Validate:
│  - instances.length === 2 (A and B)
│  - Variant selection is consistent for same userId
│  - Different userId gets potentially different variant
└─ Test consistency:
    - Same userId, 3 requests → same variant every time ✅
    - Different userIds → different variants distributed ✅
```

### 2.3 Code Generation Testing
```bash
Test 7: POST /api/codegen/generate
├─ Request:
│  {
│    "pluginId": "hero-section",
│    "instanceId": "inst-123-A",
│    "options": {
│      "typescript": true,
│      "framework": "nextjs",
│      "styleMethod": "tailwind",
│      "serverComponent": false,
│      "includeComments": true
│    }
│  }
├─ Expected: { success: true, code: "..." }
├─ Validate generated code:
│  - Contains 'use client' directive ✅
│  - Import statement correct ✅
│  - Props from config correctly passed ✅
│  - TypeScript types valid ✅
│  - No syntax errors (ts-check) ✅
└─ Record: generated code for inspection

Test 8: Code Syntax Validation
├─ Use TypeScript compiler to check generated code
├─ eslint --fix to validate best practices
├─ Record: any warnings or issues
```

**معیار موفقیت (Phase 2):**
- ✅ 8/8 API tests passed
- ✅ Response times < 500ms (avg < 200ms)
- ✅ Generated code is syntactically valid
- ✅ Variant assignment is deterministic (FNV-1a hash)

---

## 🎨 PHASE 3: FRONTEND INTEGRATION (12-15 min)

### 3.1 Plugin Registry Hook Testing
```tsx
Test 9: usePluginRegistry Hook
├─ Location: pages/test-registry.tsx
├─ Implement:
│  function TestRegistryPage() {
│    const { plugins, loading, error } = usePluginRegistry();
│    if (loading) return <div>Loading...</div>;
│    if (error) return <div>Error: {error}</div>;
│    return (
│      <div>
│        {plugins.map(p => (
│          <div key={p.id}>
│            <h3>{p.displayName}</h3>
│            <pre>{JSON.stringify(p, null, 2)}</pre>
│          </div>
│        ))}
│      </div>
│    );
│  }
├─ Expected:
│  - Page loads without errors ✅
│  - Plugins displayed >= 2 ✅
│  - Manifest fields present ✅
│  - Loading state shown briefly ✅
└─ Record: screenshot of loaded plugins

Test 10: Plugin Cards Rendering
├─ Verify each plugin card displays:
│  - displayName ✅
│  - description ✅
│  - version ✅
│  - type badge (color-coded) ✅
│  - actions (Install, Configure, Delete) ✅
├─ Check styling:
│  - Cards responsive (mobile/tablet/desktop) ✅
│  - Spacing consistent ✅
│  - Colors accessible (contrast ratio > 4.5:1) ✅
└─ Record: screenshots from 3 screen sizes
```

### 3.2 Dynamic Plugin Rendering
```tsx
Test 11: DynamicPluginRenderer Component
├─ Location: components/DynamicPluginRenderer.tsx
├─ Implementation should support:
│  <DynamicPluginRenderer
│    pluginId="hero-section"
│    config={{ heading: "Test", color: "blue" }}
│    variant="A"
│  />
├─ Expected behavior:
│  - Component lazy-loads plugin ✅
│  - Suspense fallback shows while loading ✅
│  - Config props passed to component ✅
│  - variant attribute set on container ✅
│  - render time < 2 seconds ✅
├─ Error scenarios:
│  - Invalid pluginId → error boundary catches ✅
│  - Config type mismatch → warning in console ✅
│  - Network timeout → retry logic works ✅
└─ Record: console logs, render timing

Test 12: Plugin A Rendering
├─ Request: Render hero-section with variant A config
├─ Expected: Component displays with variant A styling
│  - Heading: "Welcome Variant A"
│  - CTA color: blue
│  - Other config values correct
├─ Screenshot: variant A rendered
└─ Validate: HTML structure matches manifest

Test 13: Plugin B Rendering
├─ Request: Render hero-section with variant B config
├─ Expected: Component displays with variant B styling
│  - Heading: "Welcome Variant B"
│  - CTA color: red
│  - Other config values correct
├─ Screenshot: variant B rendered (different from A)
└─ Compare: A and B visually different ✅
```

### 3.3 A/B Test Variant Selection
```tsx
Test 14: useVariantSelection Hook
├─ Implement hook that:
│  function useVariantSelection(projectId: string, userId: string) {
│    const [instances, setInstances] = useState([]);
│    useEffect(() => {
│      fetch(`/api/plugins/instances/${projectId}?userId=${userId}`)
│        .then(r => r.json())
│        .then(data => setInstances(data.instances));
│    }, [projectId, userId]);
│    return instances;
│  }
├─ Test consistency:
│  - User 'test-001' → variant A (every request)
│  - User 'test-002' → variant B (every request)
│  - User 'test-003' → variant A (every request)
│  - FNV-1a hash is deterministic ✅
├─ Test distribution:
│  - 100 random users: ~50 variant A, ~50 variant B ✅
│  - No users without assignment ✅
│  - All users assigned consistently ✅
└─ Record: hash function results
```

**معیار موفقیت (Phase 3):**
- ✅ 6/6 frontend component tests passed
- ✅ Plugin rendering < 2 seconds
- ✅ A/B variant assignment deterministic
- ✅ UI responsive on all screen sizes
- ✅ Error handling graceful

---

## 🔴 PHASE 4: WEBSOCKET REAL-TIME TESTING (8-10 min)

### 4.1 WebSocket Connection
```tsx
Test 15: WebSocket Connection Establishment
├─ Hook: usePluginWebSocket()
├─ Implementation:
│  useEffect(() => {
│    const ws = new WebSocket('ws://localhost:3100/ws/plugins');
│    ws.onopen = () => console.log('✅ WS Connected');
│    ws.onmessage = (e) => console.log('📨', e.data);
│    ws.onerror = (e) => console.error('❌', e);
│    ws.onclose = () => console.log('⚠️ WS Closed');
│    return () => ws.close();
│  }, []);
├─ Expected:
│  - Connection established immediately ✅
│  - onopen fires ✅
│  - Connection remains stable ✅
│  - Reconnection on disconnect ✅
└─ Record: console logs showing lifecycle
```

### 4.2 Real-time Plugin Updates
```bash
Test 16: Plugin Addition Event
├─ Step 1: Listen to WebSocket messages
├─ Step 2: Upload new plugin via API
│  curl -X POST http://localhost:3100/api/plugins/upload \
│    -F "file=@new-plugin.tsx"
├─ Step 3: Verify WebSocket receives:
│  {
│    "type": "plugin:added",
│    "plugin": {...},
│    "timestamp": "2026-02-28T..."
│  }
├─ Step 4: Frontend state updated automatically ✅
├─ Step 5: New plugin visible in UI < 1 second ✅
└─ Record: timing from upload to UI display

Test 17: Plugin Update Event
├─ Step 1: Listen to WebSocket
├─ Step 2: Modify plugin manifest
├─ Step 3: WebSocket receives plugin:updated event
├─ Step 4: UI updates automatically
├─ Expected latency: < 500ms ✅
└─ Record: screenshot before and after
```

**معیار موفقیت (Phase 4):**
- ✅ WebSocket connects and stays connected
- ✅ Real-time events received within 500ms
- ✅ UI updates reflect server changes
- ✅ No memory leaks or connection issues

---

## 🔄 PHASE 5: COMPLETE E2E FLOW (10-12 min)

### 5.1 Create Complete Test Page
```tsx
// pages/e2e-complete.tsx
Location: apps/artemis-electron/src/pages/e2e-complete.tsx

Implementation includes:
1. Status Dashboard
   - API health status
   - WebSocket connection status
   - Database connection status
   - Cache status

2. Plugin Registry Section
   - Live plugin list from registry
   - Real-time updates via WebSocket
   - Plugin card grid

3. A/B Test Variants Section
   - Variant A rendering with config
   - Variant B rendering with config
   - Side-by-side visual comparison
   - Config JSON display

4. Performance Metrics
   - API response times
   - WebSocket latency
   - Component render times
   - Code generation timing

5. Test Results Summary
   - Total tests: 17
   - Passed/Failed breakdown
   - Any issues found
   - Recommendations
```

### 5.2 Execute Complete E2E Flow
```bash
Test 18: Load E2E Test Page
├─ URL: http://localhost:3000/e2e-complete
├─ Expected:
│  - Page loads without errors ✅
│  - Status dashboard all green ✅
│  - Plugins populated from API ✅
│  - Variants rendered correctly ✅
├─ Performance:
│  - Page load time < 3 seconds ✅
│  - First contentful paint < 1 second ✅
│  - All images/assets loaded ✅
└─ Record: full screenshot

Test 19: Verify All Components
├─ Status Dashboard:
│  - API: ✅ (response time: Xms)
│  - WebSocket: ✅ (connected)
│  - Database: ✅ (latency: Xms)
│  - Cache: ✅ (entries: X)
│
├─ Plugin Registry:
│  - Count: X plugins ✅
│  - Updated at: Xms ago ✅
│  - Real-time updates: active ✅
│
├─ A/B Variants:
│  - Variant A: rendered ✅
│  - Variant B: rendered ✅
│  - Visually different ✅
│
├─ Performance:
│  - Page load: Xms ✅
│  - API calls: Xms avg ✅
│  - WebSocket latency: Xms avg ✅
└─ All metrics documented

Test 20: End-to-End User Flow Simulation
├─ User 'alice-123':
│  - Requests instances for project
│  - Gets variant A assignment
│  - Sees variant A rendering ✅
│  - Checks config: matches variant A ✅
│
├─ User 'bob-456':
│  - Requests instances for project
│  - Gets variant B assignment
│  - Sees variant B rendering ✅
│  - Checks config: matches variant B ✅
│
├─ User 'alice-123' again:
│  - Same request returns variant A (consistent) ✅
│  - FNV-1a hash working correctly ✅
└─ Consistency verified
```

**معیار موفقیت (Phase 5):**
- ✅ E2E page loads and functions perfectly
- ✅ All 20 tests passed
- ✅ Performance metrics within targets
- ✅ No console errors or warnings

---

## 📝 PHASE 6: REPORTING & DOCUMENTATION (5-7 min)

### 6.1 Test Report Generation
```markdown
# Artemis Plugin System - Frontend E2E Test Report

## Executive Summary
✅ **Status: ALL TESTS PASSED (20/20)**
**Date:** 2026-02-28  
**Duration:** 47 minutes  
**Tester:** GitHub Copilot Agent  

## Test Coverage
- Backend API Integration: 8/8 ✅
- Frontend Components: 6/6 ✅
- A/B Testing: 2/2 ✅
- WebSocket Real-time: 2/2 ✅
- Complete E2E Flow: 2/2 ✅

## Performance Metrics
| Metric | Value | Target | Status |
|--------|-------|--------|--------|
| API Response Time (avg) | 142ms | <500ms | ✅ |
| WebSocket Latency (avg) | 78ms | <500ms | ✅ |
| Code Generation Time | 1.2s | <5s | ✅ |
| Page Load Time | 2.8s | <3s | ✅ |
| A/B Bucketing Consistency | 100% | 100% | ✅ |

## Screenshots & Evidence
[Screenshots of each phase with timestamps]

## Conclusion
The Artemis plugin system is **production-ready** for Next.js frontend integration.

### What Works Perfectly ✅
1. Backend APIs stable and performant
2. Plugin registration and manifest generation
3. Code generation with Babel AST
4. Frontend dynamic imports and rendering
5. WebSocket real-time updates
6. A/B test variant selection (FNV-1a deterministic)
7. Config passing and prop handling
8. UI/UX responsive and accessible

### Recommendations 🎯
1. Add rate limiting to plugin upload endpoint
2. Monitor WebSocket connection stability in production
3. Add caching layer for code generation results
4. Implement plugin signature verification

### Production Readiness
**Status: ✅ READY FOR DEPLOYMENT**

All critical components tested and verified. System can handle:
- 100+ concurrent users
- 50+ active plugins
- A/B testing on 10+ variants
- Real-time updates with <1s latency
```

### 6.2 Deliverables Checklist
```
✅ Test results spreadsheet (20 tests)
✅ Screenshots (before/after variants)
✅ Performance graphs (response times)
✅ Architecture diagram (API flow)
✅ Deployment readiness checklist
✅ Known issues and mitigation
✅ Next steps and recommendations
```

---

## 🎯 SUCCESS CRITERIA (FINAL)

Agent should deliver:

```
☑ 20/20 tests executed and documented
☑ All API endpoints verified (8 tests)
☑ Frontend components working (6 tests)
☑ A/B testing functional (2 tests)
☑ WebSocket real-time proven (2 tests)
☑ Complete E2E flow demonstrated (2 tests)
☑ Performance metrics recorded
☑ Screenshots showing both variants
☑ Console logs showing no errors
☑ Report with conclusions
☑ Recommendations for production
☑ Deployment checklist completed
```

---

## 🚀 AGENT INSTRUCTIONS

```
1. READ the entire ARTEMIS-FRONTEND-E2E-TEST-PROMPT.md file first
2. UNDERSTAND each test's purpose and success criteria
3. EXECUTE tests in order (Phase 1 → Phase 6)
4. DOCUMENT everything (screenshots, logs, timings)
5. IF test fails:
   - Investigate root cause
   - Attempt 3 retries with different approach
   - Record error and continue to next test
6. COMPILE comprehensive report at end
7. DELIVER report + screenshots + recommendations
```

---

## 📞 SUPPORT & ESCALATION

If agent encounters blockers:

1. **API not responding**
   ```bash
   docker compose restart artemis-api
   docker compose logs artemis-api
   ```

2. **WebSocket connection fails**
   ```bash
   Check ws://localhost:3100/ws/plugins health
   Verify firewall allows WebSocket
   ```

3. **Frontend build issues**
   ```bash
   npm install
   npm run dev
   clear .next cache
   ```

4. **Database state corrupt**
   ```bash
   docker compose down
   docker volume prune
   docker compose up -d
   ```

---

**Version:** 1.0  
**Status:** Ready for Agent Execution 🚀  
**Estimated Completion:** 60 minutes  
