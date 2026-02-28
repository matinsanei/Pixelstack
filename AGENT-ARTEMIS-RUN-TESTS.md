# Artemis Plugin System — Agent Test Execution Prompt

> **This prompt tells the agent to RUN tests and FIX failures — not build UI pages.**

---

## Your Mission

You are a senior QA/backend engineer. Your job is to:

1. **Run all existing tests** in the Artemis codebase
2. **Fix every failing test** (broken imports, wrong mocks, outdated types)
3. **Write missing tests** for untested critical paths
4. **Run integration tests** that call the real API endpoints end-to-end
5. **Verify A/B testing** works deterministically with FNV-1a
6. **Report final results** with pass/fail counts and any remaining issues

Do NOT create UI pages. Do NOT create test dashboards. Execute tests in the terminal and fix the code.

---

## Repository Structure (read first)

```
cms-middleware/
├── apps/
│   └── artemis-api/              ← Main backend (Fastify + Hono)
│       ├── src/
│       │   ├── codegen/          ← Babel AST code generator
│       │   ├── services/         ← 22 services (plugin-loader, plugin-registry, sidecar, etc.)
│       │   ├── controllers/      ← HTTP controllers
│       │   └── routes/           ← Route definitions
│       ├── test/
│       │   ├── integration/      ← Integration tests
│       │   ├── services/         ← Service unit tests
│       │   ├── codegen/          ← Code gen snapshot tests
│       │   ├── security/         ← Security tests
│       │   ├── stress/           ← Stress/load tests
│       │   ├── mocks/            ← Shared mocks
│       │   └── fixtures/         ← Test fixtures
│       ├── src/lib/codegen/      ← 40 unit test files embedded here
│       └── vitest.config.ts
│
└── packages/
    └── artemis-sdk/              ← @artemis/sdk package
        ├── test/sdk.test.ts      ← SDK tests (definePlugin, validateManifest)
        └── vitest.config.ts
```

---

## Phase 1 — Run Existing Tests (do this first)

### 1.1 SDK Tests

```bash
cd cms-middleware/packages/artemis-sdk
pnpm install
pnpm test
```

**Expected:** 15/15 tests passing (from PHASE-26-COMPLETE.md)
**If failing:** Fix imports, update Zod schema version issues, fix type errors

### 1.2 Artemis API — All Unit Tests

```bash
cd cms-middleware/apps/artemis-api
pnpm install
pnpm test -- --run 2>&1 | tee /tmp/artemis-test-run.log
echo "Exit code: $?"
```

**Then check results:**
```bash
grep -E "✓|✗|PASS|FAIL|Tests:" /tmp/artemis-test-run.log | tail -30
```

### 1.3 Run Specific Test Suites

```bash
# Code generator tests
pnpm test:generator

# Transformer (A/B logic) tests  
pnpm test:transformer

# Security tests
pnpm test:security

# Integration tests
pnpm test:integration
```

### 1.4 Fix All Failures

For every failing test:
- Read the error message
- Fix the source code OR the test (whichever is wrong)
- Re-run until it passes
- Move on

**Do not skip failures. Fix them.**

---

## Phase 2 — Missing Unit Tests (write and run these)

### 2.1 Plugin Loader Service Test

**File to create:** `cms-middleware/apps/artemis-api/test/services/plugin-loader.test.ts`

Test these behaviors:
```
- loadFromNPM() with a valid package name → returns PluginManifest
- loadFromNPM() with invalid package → throws Error
- loadFromGitHub() with valid repo → returns PluginManifest  
- loadFromLocal() with valid .tsx file → parses and returns manifest
- PluginLoaderService is a singleton (getInstance() × 2 = same instance)
```

Use mocks from `test/mocks/` — do NOT do real npm installs in unit tests.

### 2.2 Plugin Registry Service Test

**File to create:** `cms-middleware/apps/artemis-api/test/services/plugin-registry.test.ts`

Test these behaviors:
```
- registerPlugin() stores plugin in registry
- getPlugin(id) returns correct plugin
- listPlugins() returns all registered plugins
- registerPlugin() with duplicate id + same version → throws or replaces (document behavior)
- unregisterPlugin(id) removes from registry
- getPlugin(nonexistent) → returns null/undefined
```

### 2.3 A/B Test Logic — FNV-1a Hash

**File to create:** `cms-middleware/apps/artemis-api/test/services/ab-test.test.ts`

Test these behaviors:
```
- fnv1a("test-user-001") → same result every call (determinism)
- fnv1a("user-A") vs fnv1a("user-B") → different values
- selectVariant("user-X", "project-1") → always "A" or "B", never undefined
- Same userId + same projectId + 100 calls → 100% same variant
- 1000 random users → ~50% A, ~50% B distribution (±5% tolerance)
- Variant assignment matches what sidecar.service returns for same input
```

**This is critical — the A/B test must be deterministic.**

### 2.4 Saleor Hydrator Service Test

**File to create:** `cms-middleware/apps/artemis-api/test/services/saleor-hydrator.test.ts`

Test these behaviors:
```
- fetchProduct(id) → calls Saleor GraphQL with correct query
- fetchProduct with valid id → returns ProductData shape
- fetchProduct with invalid id → returns null
- Cache hit: same id called twice → second call uses cache (no GraphQL call)
- Cache miss after TTL (5 min) → fetches fresh data
- hydrateElement() replaces {{product.name}} with real product name
- hydrateElement() replaces {{product.pricing.price}} with price value
- Missing variable {{product.nonexistent}} → keeps original string or empty string
```

Use `test/mocks/saleor.mock.ts` for GraphQL responses.

### 2.5 Code Generator — Core Paths

**File to create:** `cms-middleware/apps/artemis-api/test/codegen/generator-core.test.ts`

Test these behaviors:
```
- generate() with a simple div element → valid TSX output
- generate() with onClick handler → includes "use client" directive
- generate() with server component=true + onClick → throws or warns
- generate() with tailwind styleMethod → className attributes (not style={{}})
- generate() with css-modules styleMethod → styles.xxx references
- generate() with designTokens → CSS variables in output
- generate() with nested elements → correct JSX nesting
- generate() output passes TypeScript syntax check (no parse errors)
- generate() with empty element tree → valid empty component
```

### 2.6 Orchestration Engine — State Classification

**File to create:** `cms-middleware/apps/artemis-api/test/services/orchestration-engine.test.ts`

Test these behaviors:
```
- VISUAL state (menu toggle) → stays client-only, never synced to server
- DOMAIN state (cart items) → marked for server sync
- HYBRID state (search query) → has both client and server behavior
- classifyState("onClick") → VISUAL
- classifyState("cartItems") → DOMAIN  
- orchestrate() with React Suspense config → generates Suspense wrapper
- orchestrate() with streaming config → generates Server Component with streaming
```

---

## Phase 3 — Integration Tests (real API calls, server must be running)

> **Prerequisite:** Run `docker compose up -d artemis-api postgres redis` first.

### 3.1 Plugin CRUD Integration

**File to create:** `cms-middleware/apps/artemis-api/test/integration/plugin-crud.test.ts`

```typescript
// These tests call the REAL API — not mocks
const API = 'http://localhost:3100';

describe('Plugin CRUD - Integration', () => {
  let pluginId: string;

  it('POST /api/plugins/upload — uploads a .tsx component and creates manifest', async () => {
    // Upload test component file
    // Assert: 201, manifest has id/type/actions
  });

  it('GET /api/plugins/:id — returns full manifest', async () => {
    // Assert: manifest matches what was uploaded
  });

  it('GET /api/plugins/live-registry — returns registry with new plugin', async () => {
    // Assert: registry contains newly uploaded plugin
  });

  it('POST /api/plugins/install — creates variant A instance', async () => {
    // Assert: instance.variant === 'A', instance.id is UUID
  });

  it('POST /api/plugins/install — creates variant B instance', async () => {
    // Assert: instance.variant === 'B', different config
  });

  it('GET /api/plugins/instances/:projectId — returns both instances', async () => {
    // Assert: 2 instances, one A one B
  });

  it('GET /api/plugins/instances/:projectId?userId=X — returns consistent variant', async () => {
    // Call 5 times with same userId
    // Assert: all 5 return the same variant
  });

  it('DELETE /api/plugins/:id — removes plugin', async () => {
    // Assert: 204, plugin no longer in registry
  });
});
```

### 3.2 Code Generation Integration

**File to create:** `cms-middleware/apps/artemis-api/test/integration/codegen.test.ts`

```typescript
describe('Code Generation - Integration', () => {
  it('POST /api/codegen/generate — produces valid TypeScript', async () => {
    // Send a canvas JSON element tree
    // Assert: response contains valid .tsx code
    // Assert: code parses without syntax errors (use acorn or @babel/parser)
  });

  it('Generated code has "use client" when element has onClick', async () => {
    // Send element with onClick handler
    // Assert: generated code starts with "'use client';"
  });

  it('Generated code does NOT have "use client" for static elements', async () => {
    // Send static div/text elements  
    // Assert: no "use client" in output
  });

  it('Generated code includes correct import paths (@/...)', async () => {
    // Assert: imports use @/ alias
  });

  it('Design tokens are applied as CSS variables', async () => {
    // Send designTokens in request
    // Assert: CSS variables in generated output
  });
});
```

### 3.3 WebSocket Integration

**File to create:** `cms-middleware/apps/artemis-api/test/integration/websocket.test.ts`

```typescript
import { WebSocket } from 'ws'; // use 'ws' package, not browser API

describe('WebSocket - Integration', () => {
  it('connects to ws://localhost:3100/ws/plugins', async () => {
    // Assert: onopen fires within 2 seconds
  });

  it('receives plugin:added event when new plugin is uploaded', async () => {
    // 1. Connect WebSocket
    // 2. Upload plugin via API
    // 3. Assert: WebSocket receives { type: 'plugin:added', plugin: {...} }
    // 4. Assert: Received within 1 second of upload
  });

  it('receives plugin:updated event when manifest changes', async () => {
    // Upload plugin, then re-upload same plugin with different version
    // Assert: plugin:updated event received
  });

  it('client count increases when second connection opens', async () => {
    // Open 2 WebSocket connections
    // Check /api/health → ws.clients count === 2
  });
});
```

---

## Phase 4 — Frontend Component Tests (Vitest + @testing-library/react)

> Target: `cms-middleware/apps/artemis-electron/`

### 4.1 Check if frontend has test setup

```bash
cd cms-middleware/apps/artemis-electron
cat package.json | grep -E "test|vitest|jest|@testing-library"
ls src/**/__tests__/ 2>/dev/null || echo "No __tests__ dirs found"
```

### 4.2 If no test setup exists — add it

```bash
pnpm add -D vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom
```

Add to `vite.config.mjs`:
```js
test: {
  environment: 'jsdom',
  setupFiles: ['./src/test-setup.ts'],
  globals: true,
}
```

Create `src/test-setup.ts`:
```ts
import '@testing-library/jest-dom';
```

### 4.3 Write Frontend Tests

**File:** `src/pages/plugin-installer/__tests__/PluginInstaller.test.tsx`
(may already exist — if so, run it first, then fix failures)

**Tests to verify exist or write:**
```
- Renders upload form with file input
- Shows "Install from NPM" tab
- Shows "Install from GitHub" tab  
- Submitting empty form shows validation error
- Successful upload shows manifest preview
- Failed upload shows error message with retry option
- Loading spinner appears during upload
```

**File:** `src/pages/plugin-dashboard/__tests__/PluginDashboard.test.tsx`

```
- Renders plugin cards from mocked API response
- Shows "No plugins installed" when registry is empty
- Clicking "Install" on a card calls /api/plugins/install
- Shows loading state while fetching
- Shows error state when API returns 500
- Plugin count badge shows correct number
```

**File:** `src/hooks/__tests__/usePluginWebSocket.test.ts`

```
- Creates WebSocket connection on mount
- Calls reconnect after disconnect
- Updates plugin list on plugin:added event
- Updates plugin list on plugin:updated event  
- Cleans up WebSocket on unmount (no memory leak)
```

---

## Phase 5 — Fix, Re-run, Report

After running all tests:

### 5.1 Fix all failures

For each failing test:
1. Read the error
2. Check if source code is the bug or the test expectation is wrong
3. Fix it
4. Re-run that specific test file to confirm fix
5. Move on

### 5.2 Run full suite one final time

```bash
# Backend
cd cms-middleware/apps/artemis-api
pnpm test -- --run --reporter=verbose 2>&1 | tee /tmp/final-results.log

# SDK
cd cms-middleware/packages/artemis-sdk
pnpm test 2>&1 | tee -a /tmp/final-results.log

# Frontend (if setup)
cd cms-middleware/apps/artemis-electron
pnpm test -- --run 2>&1 | tee -a /tmp/final-results.log
```

### 5.3 Generate test report (terminal output only)

```bash
echo "=== FINAL TEST REPORT ===" 
grep -E "Tests:|passed|failed|Error" /tmp/final-results.log | tail -20
```

---

## Final Deliverable

A comment/report in the PR with:

```
## Artemis Test Suite Results — Final

### Backend (artemis-api)
- Unit tests:        XX/XX passing
- Integration tests: XX/XX passing  
- Security tests:    XX/XX passing
- Coverage:          XX%

### SDK (@artemis/sdk)
- Unit tests: XX/XX passing

### Frontend (artemis-electron)
- Component tests: XX/XX passing
- Hook tests:      XX/XX passing

### A/B Testing Verification
- FNV-1a determinism: ✅ (1000 users, 100% consistent)
- Distribution (50/50): ✅ (499A / 501B in 1000 sample)

### Code Generation Verification
- Valid TypeScript output: ✅
- "use client" injection: ✅
- Design tokens: ✅
- Imports correct: ✅

### Failures Remaining
- None ✅  (OR list them with root cause)

### Bugs Found & Fixed
1. [description of bug] — fixed in [file]
2. ...
```

---

## Important Rules

- ❌ Do NOT create HTML/JSX test dashboard pages
- ❌ Do NOT create `e2e-complete` or similar UI routes
- ✅ DO run `vitest` / `pnpm test` in the terminal
- ✅ DO fix failing tests by modifying source code
- ✅ DO write missing tests as `.test.ts` / `.test.tsx` files
- ✅ DO verify each fix by re-running the specific test file
- ✅ DO report final pass/fail counts in the PR
