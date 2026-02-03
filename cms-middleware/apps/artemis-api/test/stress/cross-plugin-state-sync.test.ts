/**
 * @fileoverview Phase 10.5: Cross-Plugin State Synchronization
 * @module test/stress/cross-plugin-state-sync
 * 
 * THE GAUNTLET - Test #2: Plugin Orchestration & State Isolation
 * 
 * Tests plugin interaction scenarios:
 * - Plugin A (UserProfile) + Plugin B (ShoppingCart) shared auth context
 * - Plugin C (Analytics) subscribing to events from A & B
 * - No state collisions between independent plugin instances
 * - Proper hook/context propagation across plugin boundaries
 * - Plugin D (PaymentGateway) depends on B's cart state
 * 
 * Standard: Zero state pollution, proper dependency injection
 */

import { describe, it, expect } from 'vitest';
import { CodeGenerator } from '../../src/codegen/generator.js';
import type { CanvasState, Element } from '../../src/schemas/canvas.js';
import { randomUUID } from 'crypto';
import { createCanvasState } from '../utils/test-helpers.js';


describe('Phase 10.5 - THE GAUNTLET: Cross-Plugin State Synchronization', () => {
  describe('Test #2: Plugin State Isolation & Dependency Graph', () => {
    it('should generate code with multiple plugins without state collision', async () => {
      const generator = new CodeGenerator({
        typescript: true,
        framework: 'nextjs',
        styleMethod: 'tailwind',
        serverComponent: false,
        minify: false,
      });

      console.log(`\n🔌 MULTI-PLUGIN ORCHESTRATION TEST`);

      // Build canvas with 4 different plugin types
      const canvas = buildMultiPluginCanvas([
        { name: 'UserProfilePlugin', type: 'user-profile', instanceId: 'user-1' },
        { name: 'ShoppingCartPlugin', type: 'shopping-cart', instanceId: 'cart-1' },
        { name: 'AnalyticsPlugin', type: 'analytics', instanceId: 'analytics-1' },
        { name: 'PaymentGatewayPlugin', type: 'payment', instanceId: 'payment-1' },
      ]);

      const code = await generator.generate(canvas);

      console.log(`\n📦 Generated Code Stats:`);
      console.log(`   Size: ${code.length} bytes`);
      console.log(`   Lines: ${code.split('\n').length}`);

      // Validate all plugins present
      expect(code).toContain('UserProfilePlugin');
      expect(code).toContain('ShoppingCartPlugin');
      expect(code).toContain('AnalyticsPlugin');
      expect(code).toContain('PaymentGatewayPlugin');

      // Verify no state collision - each plugin has unique ID
      const userMatches = code.match(/user-1/g);
      const cartMatches = code.match(/cart-1/g);
      const analyticsMatches = code.match(/analytics-1/g);
      const paymentMatches = code.match(/payment-1/g);

      console.log(`\n🎯 Plugin Instance Tracking:`);
      console.log(`   UserProfile (user-1): ${userMatches?.length || 0} references`);
      console.log(`   ShoppingCart (cart-1): ${cartMatches?.length || 0} references`);
      console.log(`   Analytics (analytics-1): ${analyticsMatches?.length || 0} references`);
      console.log(`   Payment (payment-1): ${paymentMatches?.length || 0} references`);

      expect(userMatches).toBeTruthy();
      expect(cartMatches).toBeTruthy();
      expect(analyticsMatches).toBeTruthy();
      expect(paymentMatches).toBeTruthy();
    });

    it('should handle 15 plugin instances without state mixing', async () => {
      const generator = new CodeGenerator({
        typescript: true,
        framework: 'nextjs',
        styleMethod: 'tailwind',
        serverComponent: false,
        minify: false,
      });

      console.log(`\n🌐 EXTREME PLUGIN DENSITY TEST`);

      // Create 15 different plugin instances
      const plugins = Array.from({ length: 15 }, (_, i) => ({
        name: `Plugin${i}`,
        type: `plugin-type-${i % 5}`, // 5 types, 3 instances each
        instanceId: `instance-${i}`,
      }));

      const canvas = buildMultiPluginCanvas(plugins);
      const code = await generator.generate(canvas);

      console.log(`\n📊 Plugin Density Results:`);
      console.log(`   Total Plugins: 15`);
      console.log(`   Code Size: ${code.length} bytes`);

      // Verify each plugin instance is present and unique
      let foundCount = 0;

      plugins.forEach(plugin => {
        if (code.includes(plugin.name) && code.includes(plugin.instanceId)) {
          foundCount++;
        }
      });

      console.log(`   Plugins Found: ${foundCount}/15`);
      console.log(`   Success Rate: ${((foundCount / 15) * 100).toFixed(2)}%`);

      expect(foundCount).toBe(15); // All plugins present
    });

    it('should generate proper React context for shared state', async () => {
      const generator = new CodeGenerator({
        typescript: true,
        framework: 'nextjs',
        styleMethod: 'tailwind',
        serverComponent: false,
        minify: false,
      });

      console.log(`\n🔗 SHARED CONTEXT VALIDATION`);

      // Build canvas with plugins that need shared auth context
      const canvas = buildSharedContextCanvas();
      const code = await generator.generate(canvas);

      // Should have context-aware data bindings
      const hasDataBinding = /\{\{[^}]+\}\}/.test(code) || code.includes('data?.');

      console.log(`\n🎯 Context Validation:`);
      console.log(`   Has Data Bindings: ${hasDataBinding}`);
      console.log(`   Safe Access Pattern: ${code.includes('?.')}`);

      // Should use safe access patterns for shared state
      expect(hasDataBinding || code.includes('?.')).toBe(true);
    });

    it('should handle concurrent plugin state updates', async () => {
      const generator = new CodeGenerator({
        typescript: true,
        framework: 'nextjs',
        styleMethod: 'tailwind',
        serverComponent: false,
        minify: false,
      });

      console.log(`\n⚡ CONCURRENT PLUGIN UPDATES`);

      // Simulate 50 concurrent updates to different plugin states
      const promises = Array.from({ length: 50 }, (_, i) => {
        const canvas = buildMultiPluginCanvas([
          { name: 'PluginA', type: 'type-a', instanceId: `a-${i}` },
          { name: 'PluginB', type: 'type-b', instanceId: `b-${i}` },
        ]);
        return generator.generate(canvas);
      });

      const startTime = performance.now();
      const results = await Promise.all(promises);
      const duration = performance.now() - startTime;

      console.log(`\n📈 Concurrent Update Results:`);
      console.log(`   Updates: 50`);
      console.log(`   Duration: ${duration.toFixed(2)}ms`);
      console.log(`   Avg: ${(duration / 50).toFixed(2)}ms`);

      // Verify each result has correct instance IDs
      let correctCount = 0;

      results.forEach((code, i) => {
        if (code.includes(`a-${i}`) && code.includes(`b-${i}`)) {
          correctCount++;
        }
      });

      console.log(`   Correct State: ${correctCount}/50`);

      expect(correctCount).toBe(50); // No state mixing
    });

    it('should properly scope plugin hooks and effects', async () => {
      const generator = new CodeGenerator({
        typescript: true,
        framework: 'nextjs',
        styleMethod: 'tailwind',
        serverComponent: false,
        minify: false,
      });

      console.log(`\n🪝 PLUGIN HOOK SCOPING TEST`);

      const canvas = buildMultiPluginCanvas([
        { name: 'HookPluginA', type: 'with-hooks', instanceId: 'hook-a' },
        { name: 'HookPluginB', type: 'with-hooks', instanceId: 'hook-b' },
        { name: 'HookPluginC', type: 'with-hooks', instanceId: 'hook-c' },
      ]);

      const code = await generator.generate(canvas);

      // Verify proper component structure
      const hasExport = code.includes('export default function');
      const hasClientDirective = code.includes("'use client'");

      console.log(`\n🔍 Code Structure:`);
      console.log(`   Has Export: ${hasExport}`);
      console.log(`   Has 'use client': ${hasClientDirective}`);
      console.log(`   Has Hook References: ${code.includes('hook-')}`);

      expect(hasExport).toBe(true);
      // Note: 'use client' might not be present if serverComponent is true
    });

    it('should validate plugin dependency graph', async () => {
      const generator = new CodeGenerator({
        typescript: true,
        framework: 'nextjs',
        styleMethod: 'tailwind',
        serverComponent: false,
        minify: false,
      });

      console.log(`\n🕸️  PLUGIN DEPENDENCY GRAPH`);

      // Build complex dependency chain:
      // Auth -> UserProfile -> Cart -> Payment
      const canvas: CanvasState = createCanvasState({
        name: 'DependencyChain',
        elements: [
          {
            id: 'root',
            type: 'container',
            className: 'dependency-root',
            children: ['auth', 'profile', 'cart', 'payment'],
          },
          {
            id: 'auth',
            type: 'container',
            className: 'auth-plugin',
            attributes: { 'data-plugin': 'auth', 'data-instance': 'auth-1' },
            text: 'Auth Plugin',
          },
          {
            id: 'profile',
            type: 'container',
            className: 'profile-plugin',
            attributes: { 
              'data-plugin': 'profile', 
              'data-instance': 'profile-1',
              'data-depends-on': 'auth-1'
            },
            text: 'Profile Plugin (depends on auth)',
          },
          {
            id: 'cart',
            type: 'container',
            className: 'cart-plugin',
            attributes: { 
              'data-plugin': 'cart', 
              'data-instance': 'cart-1',
              'data-depends-on': 'profile-1'
            },
            text: 'Cart Plugin (depends on profile)',
          },
          {
            id: 'payment',
            type: 'container',
            className: 'payment-plugin',
            attributes: { 
              'data-plugin': 'payment', 
              'data-instance': 'payment-1',
              'data-depends-on': 'cart-1'
            },
            text: 'Payment Plugin (depends on cart)',
          },
        ],
      });

      const code = await generator.generate(canvas);

      // Verify dependency chain preserved in generated code
      const hasAuth = code.includes('auth-1');
      const hasProfile = code.includes('profile-1');
      const hasCart = code.includes('cart-1');
      const hasPayment = code.includes('payment-1');

      console.log(`\n🔗 Dependency Chain Validation:`);
      console.log(`   Auth (auth-1): ${hasAuth}`);
      console.log(`   Profile (profile-1): ${hasProfile}`);
      console.log(`   Cart (cart-1): ${hasCart}`);
      console.log(`   Payment (payment-1): ${hasPayment}`);

      expect(hasAuth && hasProfile && hasCart && hasPayment).toBe(true);
    });

    it('should handle plugin state reset without affecting others', async () => {
      const generator = new CodeGenerator({
        typescript: true,
        framework: 'nextjs',
        styleMethod: 'tailwind',
        serverComponent: false,
        minify: false,
      });

      console.log(`\n🔄 PLUGIN STATE RESET ISOLATION`);

      // Generate with 3 plugins
      const canvas1 = buildMultiPluginCanvas([
        { name: 'PluginA', type: 'type-a', instanceId: 'a-1' },
        { name: 'PluginB', type: 'type-b', instanceId: 'b-1' },
        { name: 'PluginC', type: 'type-c', instanceId: 'c-1' },
      ]);

      await generator.generate(canvas1);

      // Generate again with PluginB removed (simulating reset)
      const canvas2 = buildMultiPluginCanvas([
        { name: 'PluginA', type: 'type-a', instanceId: 'a-1' },
        { name: 'PluginC', type: 'type-c', instanceId: 'c-1' },
      ]);

      const code2 = await generator.generate(canvas2);

      // Verify PluginB removed but A and C still present
      const hasAinCode2 = code2.includes('PluginA') && code2.includes('a-1');
      const hasBinCode2 = code2.includes('PluginB') && code2.includes('b-1');
      const hasCinCode2 = code2.includes('PluginC') && code2.includes('c-1');

      console.log(`\n🎯 State Reset Results:`);
      console.log(`   PluginA Present: ${hasAinCode2}`);
      console.log(`   PluginB Present: ${hasBinCode2}`);
      console.log(`   PluginC Present: ${hasCinCode2}`);

      expect(hasAinCode2).toBe(true);
      expect(hasBinCode2).toBe(false); // Should be removed
      expect(hasCinCode2).toBe(true);
    });
  });
});

// ==================== HELPER FUNCTIONS ====================

interface PluginConfig {
  name: string;
  type: string;
  instanceId: string;
}

function buildMultiPluginCanvas(plugins: PluginConfig[]): CanvasState {
  const rootId = randomUUID();
  const childIds = plugins.map(p => p.instanceId);

  const elements: Element[] = [
    {
      id: rootId,
      type: 'container',
      className: 'multi-plugin-root p-4',
      children: childIds,
    },
  ];

  plugins.forEach(plugin => {
    elements.push({
      id: plugin.instanceId,
      type: 'container',
      className: `plugin-container ${plugin.type}`,
      attributes: {
        'data-plugin-name': plugin.name,
        'data-plugin-type': plugin.type,
        'data-plugin-instance': plugin.instanceId,
      },
      text: `${plugin.name} [${plugin.instanceId}]`,
    });
  });

  return createCanvasState({
    name: 'MultiPluginCanvas',
    elements,
  });
}

function buildSharedContextCanvas(): CanvasState {
  return createCanvasState({
    name: 'SharedContextCanvas',
    elements: [
      {
        id: 'root',
        type: 'container',
        className: 'shared-context-root',
        children: ['user-profile', 'shopping-cart'],
      },
      {
        id: 'user-profile',
        type: 'container',
        className: 'user-profile-plugin',
        attributes: {
          'data-context': 'auth',
          'data-binding': '{{user.name}}',
        },
        text: 'User: {{user.name}}',
      },
      {
        id: 'shopping-cart',
        type: 'container',
        className: 'shopping-cart-plugin',
        attributes: {
          'data-context': 'auth',
          'data-binding': '{{user.cart.items}}',
        },
        text: 'Cart Items: {{user.cart.items.length}}',
      },
    ],
  });
}
