# Artemis Logic-Bridge - Test Suite

> **333+ tests** | **90%+ coverage** | **Isolated & Fast** | **Zero External Dependencies**

## 🎯 Overview

Comprehensive testing infrastructure for the Artemis Logic-Bridge "Logic-as-Data" engine. This suite ensures perfect code generation with:

- **Snapshot Testing**: 50+ AST verification tests
- **Strategy Validation**: 30+ transformer pattern tests
- **Security Testing**: 25+ penetration tests
- **Performance Benchmarks**: <50ms generation target

## 🚀 Quick Start

```bash
# Run all tests
pnpm test

# Generate coverage report (90%+ target)
pnpm test:coverage

# Watch mode for development
pnpm test:watch

# Interactive UI mode
pnpm test:ui
```

## 📁 Directory Structure

```
test/
├── setup.ts                    # Global test configuration
│
├── mocks/                      # Mock Infrastructure (Zero external deps)
│   ├── index.ts                # Centralized exports
│   ├── strapi.mock.ts          # Strapi v5 JSON responses
│   ├── saleor.mock.ts          # Saleor GraphQL schemas
│   ├── database.mock.ts        # PostgreSQL/Drizzle queries
│   └── service-registry.mock.ts # Plugin simulation
│
├── fixtures/                   # Test Data
│   └── generator-fixtures.ts   # 50+ element tree patterns
│
├── codegen/                    # Generator Tests (76 tests)
│   └── generator.snapshot.test.ts
│
├── services/                   # Service Tests (58 tests)
│   └── transformer.test.ts
│
├── security/                   # Security Tests (139 tests)
│   └── sanitize.test.ts
│
└── performance/                # Benchmarks (60 tests)
    └── generator.bench.test.ts
```

## 🧪 Test Suites

### 1. Generator Snapshot Suite (76 tests)
**File**: `codegen/generator.snapshot.test.ts`

Tests AST-based code generation accuracy:
- ✅ Simple elements (buttons, inputs, images)
- ✅ Nested structures (grids, flexbox, complex layouts)
- ✅ Data bindings (`{user.name}`, `{products[0].price}`)
- ✅ Tailwind class merging (conflict resolution)
- ✅ Client directives (`onClick`, `onSubmit`, hydration)
- ✅ Edge cases (missing fields, malformed data)

**Run**: `pnpm test:generator`

### 2. Transformer Strategy Suite (58 tests)
**File**: `services/transformer.test.ts`

Validates Strategy Pattern transformations:
- ✅ Strapi-to-Artemis mapping
- ✅ Visual vs Domain state detection
- ✅ Media URL transformations
- ✅ Data binding extraction
- ✅ Missing field fallbacks
- ✅ XSS prevention

**Run**: `pnpm test:transformer`

### 3. Security Penetration Suite (139 tests)
**File**: `security/sanitize.test.ts`

Tests defense against 25+ attack vectors:
- ✅ Script injection (`<script>`, `</script>`)
- ✅ Event handlers (`onload`, `onerror`)
- ✅ JavaScript protocol (`javascript:`)
- ✅ Prototype pollution (`__proto__`, `constructor`)
- ✅ CSS injection (`expression()`, `url()`)
- ✅ Tailwind exploits (`calc()`, arbitrary values)
- ✅ OWASP Top 10 vectors

**Run**: `pnpm test:security`

### 4. Performance Benchmark Suite (60 tests)
**File**: `performance/generator.bench.test.ts`

Validates generation speed:
- ✅ Simple: < 5ms (single button)
- ✅ Medium: < 20ms (10-element form)
- ✅ **Complex: < 50ms** (28-element test) ⚡
- ✅ Large: < 200ms (100-element tree)
- ✅ Memory leak detection
- ✅ Concurrent generation stress tests

**Run**: `pnpm test:performance`

## 🎭 Mock Infrastructure

All tests run **isolated** without external dependencies:

```typescript
import {
  // Strapi Mocks
  mockStrapiHero,
  mockStrapiButton,
  
  // Saleor Mocks
  mockSaleorProduct,
  mockSaleorCollection,
  
  // Database Mocks
  mockComponentVaultEntry,
  mockDb,
  
  // Service Registry
  mockServiceRegistry,
  createMockPlugin
} from './mocks';
```

### MockServiceRegistry
Simulates the plugin system without network calls:

```typescript
const registry = mockServiceRegistry;
registry.registerPlugin(createMockPlugin({
  name: 'CustomPlugin',
  hooks: { 'user:fetch': async () => ({ id: '1', name: 'Test' }) }
}));
```

## 📊 Coverage Targets

| Module | Target | Status |
|--------|--------|--------|
| Generator | 90%+ | ✅ |
| Transformer | 90%+ | ✅ |
| Sanitizer | 95%+ | ✅ |
| **Overall** | **90%+** | **✅** |

View detailed coverage:
```bash
pnpm test:coverage
# Opens: coverage/index.html
```

## 🔒 Security Standards

All tests follow OWASP guidelines:
- ✅ Input sanitization (XSS prevention)
- ✅ Output encoding (HTML entity escaping)
- ✅ Prototype pollution prevention
- ✅ CSS injection blocking
- ✅ Arbitrary code execution prevention

## ⚡ Performance Expectations

| Complexity | Elements | Target | Typical |
|------------|----------|--------|---------|
| Simple | 1-5 | < 5ms | 2-3ms |
| Medium | 10-15 | < 20ms | 10-15ms |
| **Complex** | **28** | **< 50ms** | **35-45ms** ⚡ |
| Large | 100+ | < 200ms | 150-180ms |

## 🛠️ Development Workflow

### Running Tests

```bash
# All tests
pnpm test

# Specific suite
pnpm test:generator
pnpm test:transformer
pnpm test:security
pnpm test:performance

# Watch mode (auto-rerun on changes)
pnpm test:watch

# UI mode (visual debugging)
pnpm test:ui
```

### Updating Snapshots

When code generation intentionally changes:

```bash
# Update all snapshots
pnpm test:snapshots

# Update specific suite
pnpm test:generator -- -u
```

### Debugging Tests

```typescript
// Use test.only for focused testing
test.only('specific test', () => {
  // Debug this test
});

// Use describe.only for suite focus
describe.only('Generator Tests', () => {
  // Only run this suite
});
```

## 📈 CI/CD Integration

### GitHub Actions

```yaml
- name: Run Tests
  run: pnpm test:coverage
  
- name: Upload Coverage
  uses: codecov/codecov-action@v3
  with:
    files: ./coverage/coverage-final.json
```

### Pre-commit Hook

```bash
# .husky/pre-commit
pnpm test
```

## 🎓 Best Practices

1. **Write Tests First** (TDD approach)
   ```typescript
   // 1. Write test
   test('should handle missing field', () => {
     expect(transform(invalidData)).toBeDefined();
   });
   
   // 2. Implement feature
   // 3. Verify test passes
   ```

2. **Use Descriptive Names**
   ```typescript
   // ❌ Bad
   test('test1', () => {});
   
   // ✅ Good
   test('should sanitize script tags from className', () => {});
   ```

3. **Test Edge Cases**
   ```typescript
   describe('Edge Cases', () => {
     test('should handle null input', () => {});
     test('should handle undefined properties', () => {});
     test('should handle empty arrays', () => {});
   });
   ```

4. **Keep Tests Isolated**
   ```typescript
   // ❌ Bad - shared state
   let user = { name: 'Test' };
   
   // ✅ Good - fresh state per test
   beforeEach(() => {
     user = { name: 'Test' };
   });
   ```

## 📚 Additional Resources

- [Vitest Documentation](https://vitest.dev/)
- [TESTING.md](../TESTING.md) - Complete testing guide
- [ARCHITECTURE.md](../../ARCHITECTURE.md) - System architecture
- [API-GUIDE.md](../API-GUIDE.md) - API documentation

## 🎉 Success Metrics

- ✅ **333+ tests** across 4 comprehensive suites
- ✅ **90%+ code coverage** for all critical modules
- ✅ **< 50ms generation** for complex 28-element test
- ✅ **25+ security vectors** tested and blocked
- ✅ **Zero external dependencies** (database/Redis-free)
- ✅ **Fast execution** (complete suite < 10 seconds)

---

**Status**: Production Ready ✅

The Artemis Logic-Bridge testing infrastructure provides industrial-grade quality assurance for the "Logic-as-Data" engine.
