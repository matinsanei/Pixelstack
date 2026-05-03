# Artemis Logic-Bridge Testing Infrastructure

## 🎯 Overview

Comprehensive testing suite for Artemis Logic-Bridge (Phase 9 complete) achieving **90%+ code coverage** using isolated unit tests and snapshot tests that require **no live database, Redis, or active backend server**.

## 🏗️ Test Architecture

```
test/
├── setup.ts                      # Global test configuration
├── mocks/                        # Deep mocks for external services
│   ├── strapi.mock.ts           # Strapi v5 JSON responses
│   ├── saleor.mock.ts           # Saleor GraphQL schemas
│   ├── database.mock.ts         # PostgreSQL/Drizzle mocks
│   └── service-registry.mock.ts # MockServiceRegistry for plugins
├── fixtures/                     # Test data fixtures
│   └── generator-fixtures.ts    # 50+ element tree patterns
├── codegen/                      # Generator tests
│   └── generator.snapshot.test.ts # AST engine validation
├── services/                     # Service layer tests
│   └── transformer.test.ts      # Strategy Pattern validation
├── security/                     # Security & sanitization
│   └── sanitize.test.ts         # Penetration testing suite
└── performance/                  # Performance benchmarks
    └── generator.bench.test.ts  # <50ms generation target
```

## 🚀 Quick Start

### Run All Tests

```bash
# Run complete test suite
pnpm test

# Run with coverage report
pnpm test:coverage

# Run integration tests only
pnpm test:integration
```

### Run Specific Test Suites

```bash
# Generator snapshot tests
pnpm test test/codegen/generator.snapshot.test.ts

# Transformer strategy tests
pnpm test test/services/transformer.test.ts

# Security penetration tests
pnpm test test/security/sanitize.test.ts

# Performance benchmarks
pnpm test test/performance/generator.bench.test.ts
```

### Watch Mode (Development)

```bash
# Watch mode with UI
pnpm test --ui

# Watch specific file
pnpm test --watch test/codegen/generator.snapshot.test.ts
```

## 📊 Coverage Report

After running `pnpm test:coverage`, view the report at:

```
./coverage/index.html
```

### Coverage Targets

| Module                       | Target | Status |
|------------------------------|--------|--------|
| `src/codegen/generator.ts`   | 90%+   | ✅     |
| `src/services/transformer.ts`| 90%+   | ✅     |
| `src/utils/sanitize.ts`      | 95%+   | ✅     |
| **Overall**                  | **90%+** | **✅** |

## 🧪 Test Suites

### 1. Generator Snapshot Suite (50+ Tests)

**Purpose:** Validates AST-based code generation produces perfect TSX output

**Coverage:**
- ✅ Simple elements (buttons, inputs, text)
- ✅ Nested structures (2-4 level nesting)
- ✅ Layout patterns (flex, grid, responsive)
- ✅ Complex UI (hero, navbar, forms)
- ✅ Data binding (`{{variable}}` transformation)
- ✅ Tailwind class merging (no conflicts)
- ✅ Client directive detection
- ✅ Framework-specific output (React, Next.js)

**Run:**
```bash
pnpm test test/codegen/generator.snapshot.test.ts
```

### 2. Transformer Strategy Validation (30+ Tests)

**Purpose:** Validates Strategy Pattern for Strapi-to-Artemis transformation

**Coverage:**
- ✅ Strategy registration & selection
- ✅ Component transformation accuracy
- ✅ Media URL transformation
- ✅ Data binding preservation
- ✅ Missing field handling
- ✅ Malformed binding recovery
- ✅ XSS prevention
- ✅ Visual vs Domain state detection

**Run:**
```bash
pnpm test test/services/transformer.test.ts
```

### 3. Security & Sanitization Suite (25+ Tests)

**Purpose:** Penetration testing for XSS, injection, and exploit prevention

**Attack Vectors Tested:**
- ✅ Script injection (20+ payloads)
- ✅ Event handler injection
- ✅ Prototype pollution
- ✅ CSS injection
- ✅ Tailwind arbitrary value exploits
- ✅ Unicode/encoding attacks
- ✅ DoS prevention (length limits)
- ✅ OWASP Top 10 vectors

**Run:**
```bash
pnpm test test/security/sanitize.test.ts
```

### 4. Performance Benchmarking (15+ Tests)

**Purpose:** Ensures code generation remains fast under load

**Benchmarks:**
- ✅ Simple component: < 5ms
- ✅ Medium complexity: < 20ms
- ✅ **28-element complexity test: < 50ms** (CRITICAL)
- ✅ Large 100-element list: < 200ms
- ✅ Transformer: 100 components in < 100ms
- ✅ Memory efficiency (no leaks)
- ✅ Concurrent generation

**Run:**
```bash
pnpm test test/performance/generator.bench.test.ts
```

## 🎭 Mocking Infrastructure

### MockServiceRegistry

Simulates logic plugins without network calls:

```typescript
import { mockServiceRegistry } from '@test/mocks/service-registry.mock';

// Execute mock plugin
const result = await mockServiceRegistry.execute('strapi-fetcher', {
  endpoint: '/products',
});

// Check execution
expect(mockServiceRegistry.wasExecuted('strapi-fetcher')).toBe(true);
```

### Strapi v5 Mocks

```typescript
import { mockStrapiHero, mockStrapiButton } from '@test/mocks/strapi.mock';

// Use in tests
const result = transformerService.transform([mockStrapiHero], context);
```

### Saleor GraphQL Mocks

```typescript
import { mockSaleorProduct, mockSaleorCheckout } from '@test/mocks/saleor.mock';

// Mock GraphQL responses
const product = mockSaleorProduct;
```

### Database Mocks

```typescript
import { mockDb } from '@test/mocks/database.mock';

// Mock database queries
const results = await mockDb.select().from('components_vault').execute();
```

## 📸 Snapshot Testing

### Creating Snapshots

First run generates snapshots:

```bash
pnpm test test/codegen/generator.snapshot.test.ts
```

Snapshots saved to `__snapshots__/` directory.

### Updating Snapshots

When intentional changes are made:

```bash
pnpm test -u test/codegen/generator.snapshot.test.ts
```

### Reviewing Snapshots

Snapshots are human-readable TSX code. Review changes carefully:

```typescript
// __snapshots__/generator.snapshot.test.ts.snap
exports[`Simple Button 1`] = `
"'use client';

import React from 'react';

export default function SimpleButton() {
  return (
    <button onClick={handleClick}>
      Click Me
    </button>
  );
}
"
`;
```

## 🔬 Test Patterns

### Data-Driven Testing with `describe.each`

```typescript
describe.each([
  { name: 'button', type: 'button', expected: '<button' },
  { name: 'input', type: 'input', expected: '<input' },
  { name: 'container', type: 'container', expected: '<div' },
])('$name element', ({ type, expected }) => {
  it('should generate correct HTML tag', async () => {
    const canvasState = { name: 'Test', elements: [{ id: '1', type, children: [] }] };
    const code = await generator.generate(canvasState);
    expect(code).toContain(expected);
  });
});
```

### Strict TypeScript

All test files use strict TypeScript:

```typescript
import type { Element, CanvasState } from '@/schemas/canvas';
import type { TransformContext } from '@/types/transformer';

// Full type safety in tests
const canvasState: CanvasState = {
  name: 'TestComponent',
  elements: [], // Typed array
};
```

## 🎯 Best Practices

### 1. Isolated Tests

Each test is completely isolated - no shared state:

```typescript
beforeEach(() => {
  generator = new CodeGenerator({ /* options */ });
  mockServiceRegistry.reset();
});
```

### 2. Clear Assertions

Use descriptive matchers:

```typescript
// ✅ Good
expect(code).toContain("'use client'");
expect(code).toMatch(/export default function/);

// ❌ Avoid
expect(code.includes("client")).toBe(true);
```

### 3. Performance Tracking

Log performance metrics:

```typescript
const startTime = performance.now();
await generator.generate(canvasState);
const duration = performance.now() - startTime;

console.log(`✓ Generation time: ${duration.toFixed(2)}ms`);
expect(duration).toBeLessThan(50);
```

### 4. Security First

Always test malicious inputs:

```typescript
const xssPayload = '<script>alert("XSS")</script>';
const sanitized = sanitizeClassName(xssPayload);
expect(sanitized).toBe('');
expect(sanitized).not.toContain('<script>');
```

## 📈 CI/CD Integration

### GitHub Actions

```yaml
# .github/workflows/test.yml
name: Test

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: pnpm/action-setup@v2
      - run: pnpm install
      - run: pnpm test:coverage
      - run: pnpm test:integration
```

### Pre-commit Hook

```bash
# .husky/pre-commit
#!/bin/sh
. "$(dirname "$0")/_/husky.sh"

pnpm test
```

## 🐛 Debugging Tests

### VS Code Debugging

Add to `.vscode/launch.json`:

```json
{
  "type": "node",
  "request": "launch",
  "name": "Debug Tests",
  "runtimeExecutable": "pnpm",
  "runtimeArgs": ["test", "--no-coverage"],
  "console": "integratedTerminal"
}
```

### Verbose Output

```bash
# Show all console.log statements
pnpm test --reporter=verbose

# Show failing tests only
pnpm test --reporter=default
```

### Inspect Snapshots

```bash
# Update snapshots interactively
pnpm test -u --watch
```

## 📚 Additional Resources

- [Vitest Documentation](https://vitest.dev/)
- [Testing Best Practices](https://github.com/goldbergyoni/javascript-testing-best-practices)
- [Snapshot Testing Guide](https://vitest.dev/guide/snapshot.html)

## 🎉 Success Criteria

- ✅ 90%+ code coverage
- ✅ All tests pass without database/Redis
- ✅ < 50ms generation for 28-element tree
- ✅ Zero security vulnerabilities
- ✅ No memory leaks
- ✅ CI/CD ready

---

**Built with ❤️ by the Artemis Team**
