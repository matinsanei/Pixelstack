/**
 * Effect Engine Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { useEffectEngine } from './engine';
import type { EffectPlugin } from './types';

describe('Effect Engine', () => {
  beforeEach(() => {
    // Reset state before each test
    useEffectEngine.getState().reset();
  });

  describe('Plugin Management', () => {
    it('should register and retrieve plugins', () => {
      const mockPlugin: EffectPlugin = {
        id: 'test-plugin',
        name: 'Test Plugin',
        description: 'Test plugin description',
        category: 'transform',
        icon: 'test-icon',
        properties: [],
        apply: () => {},
      };

      const { registerPlugin, getPlugin } = useEffectEngine.getState();
      registerPlugin(mockPlugin);

      const retrieved = getPlugin('test-plugin');
      expect(retrieved).toBeDefined();
      expect(retrieved?.name).toBe('Test Plugin');
    });

    it('should unregister plugins', () => {
      const mockPlugin: EffectPlugin = {
        id: 'test-plugin',
        name: 'Test Plugin',
        description: 'Test',
        category: 'transform',
        icon: 'test',
        properties: [],
        apply: () => {},
      };

      const { registerPlugin, unregisterPlugin, getPlugin } = useEffectEngine.getState();
      registerPlugin(mockPlugin);
      unregisterPlugin('test-plugin');

      const retrieved = getPlugin('test-plugin');
      expect(retrieved).toBeUndefined();
    });

    it('should get plugins by category', () => {
      const plugin1: EffectPlugin = {
        id: 'transform-1',
        name: 'Transform 1',
        description: 'Test',
        category: 'transform',
        icon: 'test',
        properties: [],
        apply: () => {},
      };

      const plugin2: EffectPlugin = {
        id: 'filter-1',
        name: 'Filter 1',
        description: 'Test',
        category: 'filter',
        icon: 'test',
        properties: [],
        apply: () => {},
      };

      const { registerPlugin, getPluginsByCategory } = useEffectEngine.getState();
      registerPlugin(plugin1);
      registerPlugin(plugin2);

      const transformPlugins = getPluginsByCategory('transform');
      expect(transformPlugins).toHaveLength(1);
      expect(transformPlugins[0].id).toBe('transform-1');
    });
  });

  describe('Stack Management', () => {
    it('should create and retrieve stacks', () => {
      const { createStack, getStack } = useEffectEngine.getState();
      const stackId = createStack('Test Stack');

      const stack = getStack(stackId);
      expect(stack).toBeDefined();
      expect(stack?.name).toBe('Test Stack');
      expect(stack?.effects).toHaveLength(0);
    });

    it('should delete stacks', () => {
      const { createStack, deleteStack, getStack } = useEffectEngine.getState();
      const stackId = createStack('Test Stack');
      deleteStack(stackId);

      const stack = getStack(stackId);
      expect(stack).toBeUndefined();
    });

    it('should set active stack', () => {
      const { createStack, setActiveStack } = useEffectEngine.getState();
      const stackId = createStack('Test Stack');
      setActiveStack(stackId);

      const state = useEffectEngine.getState();
      expect(state.activeStack).toBe(stackId);
    });
  });

  describe('Effect Management', () => {
    it('should add effects to stack', () => {
      const mockPlugin: EffectPlugin = {
        id: 'test-plugin',
        name: 'Test Plugin',
        description: 'Test',
        category: 'transform',
        icon: 'test',
        properties: [
          { id: 'prop1', name: 'Property 1', type: 'number', value: 0, min: 0, max: 100 },
        ],
        apply: () => {},
      };

      const { registerPlugin, createStack, addEffect, getStack } = useEffectEngine.getState();
      registerPlugin(mockPlugin);
      const stackId = createStack('Test Stack');
      const effectId = addEffect(stackId, 'test-plugin');

      const stack = getStack(stackId);
      expect(stack?.effects).toHaveLength(1);
      expect(stack?.effects[0].id).toBe(effectId);
      expect(stack?.effects[0].pluginId).toBe('test-plugin');
    });

    it('should remove effects from stack', () => {
      const mockPlugin: EffectPlugin = {
        id: 'test-plugin',
        name: 'Test Plugin',
        description: 'Test',
        category: 'transform',
        icon: 'test',
        properties: [],
        apply: () => {},
      };

      const { registerPlugin, createStack, addEffect, removeEffect, getStack } =
        useEffectEngine.getState();
      registerPlugin(mockPlugin);
      const stackId = createStack('Test Stack');
      const effectId = addEffect(stackId, 'test-plugin');
      removeEffect(stackId, effectId);

      const stack = getStack(stackId);
      expect(stack?.effects).toHaveLength(0);
    });

    it('should toggle effect enabled state', () => {
      const mockPlugin: EffectPlugin = {
        id: 'test-plugin',
        name: 'Test Plugin',
        description: 'Test',
        category: 'transform',
        icon: 'test',
        properties: [],
        apply: () => {},
      };

      const { registerPlugin, createStack, addEffect, toggleEffect, getStack } =
        useEffectEngine.getState();
      registerPlugin(mockPlugin);
      const stackId = createStack('Test Stack');
      const effectId = addEffect(stackId, 'test-plugin');

      let stack = getStack(stackId);
      expect(stack?.effects[0].enabled).toBe(true);

      toggleEffect(stackId, effectId);
      stack = getStack(stackId);
      expect(stack?.effects[0].enabled).toBe(false);
    });
  });

  describe('Code Generation', () => {
    it.skip('should generate code for empty stack', () => {
      // TODO: Implement generateCode function in engine.ts
      const { createStack, generateCode } = useEffectEngine.getState();
      const stackId = createStack('Test Stack');
      const code = generateCode(stackId, 'react');

      expect(code).toBeDefined();
      expect(code.css).toBeDefined();
      expect(code.javascript).toBeDefined();
    });
  });

  describe('Performance Monitoring', () => {
    it('should update performance metrics', () => {
      const { updatePerformance } = useEffectEngine.getState();
      updatePerformance({ fps: 30, drawCalls: 100 });

      const state = useEffectEngine.getState();
      expect(state.performance.fps).toBe(30);
      expect(state.performance.drawCalls).toBe(100);
    });
  });
});
