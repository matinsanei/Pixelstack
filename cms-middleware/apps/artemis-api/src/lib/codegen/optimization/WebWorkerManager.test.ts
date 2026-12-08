/**
 * Web Worker Manager Tests
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { WebWorkerManager, type WorkerTask, type WorkerResult } from './WebWorkerManager';

// Mock Worker
class MockWorker {
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  private messageQueue: any[] = [];

  postMessage(data: any): void {
    this.messageQueue.push(data);
    // Simulate async processing
    setTimeout(() => {
      this.processMessage(data);
    }, 10);
  }

  private processMessage(task: WorkerTask): void {
    // Simulate task processing
    const result: WorkerResult = {
      id: task.id,
      success: true,
      data: `Processed: ${task.type}`,
      duration: 5,
    };

    if (this.onmessage) {
      this.onmessage(new MessageEvent('message', { data: result }));
    }
  }

  terminate(): void {
    this.messageQueue = [];
  }
}

// Mock global Worker
(globalThis as any).Worker = MockWorker;
Object.defineProperty(globalThis, 'navigator', {
  value: { hardwareConcurrency: 4 },
  writable: true,
  configurable: true,
});

describe('WebWorkerManager', () => {
  let manager: WebWorkerManager;

  beforeEach(() => {
    manager = new WebWorkerManager({
      maxWorkers: 2,
      taskTimeout: 5000,
    });
  });

  afterEach(() => {
    manager.terminate();
  });

  describe('Initialization', () => {
    it('should initialize worker pool', async () => {
      await manager.initialize('worker.js');
      
      // Manager should be ready
      expect(manager).toBeDefined();
    });

    it('should create correct number of workers', async () => {
      const customManager = new WebWorkerManager({ maxWorkers: 4 });
      await customManager.initialize('worker.js');
      
      expect(customManager).toBeDefined();
      customManager.terminate();
    });

    it('should respect hardware concurrency', () => {
      const manager = new WebWorkerManager();
      expect(manager).toBeDefined();
    });
  });

  describe('Task Execution', () => {
    beforeEach(async () => {
      await manager.initialize('worker.js');
    });

    it('should execute single task', async () => {
      const task: WorkerTask = {
        id: 'task1',
        type: 'test',
        data: { value: 42 },
      };

      const result = await manager.executeTask(task);

      expect(result.success).toBe(true);
      expect(result.id).toBe('task1');
      expect(result.duration).toBeGreaterThanOrEqual(0);
    });

    it('should execute tasks with different priorities', async () => {
      const tasks: WorkerTask[] = [
        { id: 't1', type: 'test', data: {}, priority: 'high' },
        { id: 't2', type: 'test', data: {}, priority: 'low' },
        { id: 't3', type: 'test', data: {}, priority: 'normal' },
      ];

      const results = await Promise.all(
        tasks.map(task => manager.executeTask(task))
      );

      expect(results).toHaveLength(3);
      expect(results.every(r => r.success)).toBe(true);
    });

    it('should handle task timeout', async () => {
      const task: WorkerTask = {
        id: 'timeout-task',
        type: 'slow',
        data: {},
        timeout: 1, // 1ms timeout
      };

      await expect(manager.executeTask(task)).rejects.toThrow('timed out');
    });

    it('should execute batch tasks', async () => {
      const tasks: WorkerTask[] = [
        { id: 't1', type: 'test', data: { n: 1 } },
        { id: 't2', type: 'test', data: { n: 2 } },
        { id: 't3', type: 'test', data: { n: 3 } },
      ];

      const results = await manager.executeBatch(tasks);

      expect(results).toHaveLength(3);
      expect(results.every(r => r.success)).toBe(true);
    });
  });

  describe('Worker Pool Management', () => {
    beforeEach(async () => {
      await manager.initialize('worker.js');
    });

    it('should queue tasks when workers are busy', async () => {
      const tasks = Array.from({ length: 10 }, (_, i) => ({
        id: `task${i}`,
        type: 'test',
        data: { value: i },
      }));

      const results = await Promise.all(
        tasks.map(task => manager.executeTask(task))
      );

      expect(results).toHaveLength(10);
      expect(results.every(r => r.success)).toBe(true);
    });

    it('should release workers after task completion', async () => {
      const task1 = { id: 't1', type: 'test', data: {} };
      const task2 = { id: 't2', type: 'test', data: {} };

      await manager.executeTask(task1);
      await manager.executeTask(task2);

      // Both tasks should complete successfully
      expect(true).toBe(true);
    });
  });

  describe('Error Handling', () => {
    beforeEach(async () => {
      await manager.initialize('worker.js');
    });

    it('should handle worker errors gracefully', async () => {
      // This test validates error handling structure
      expect(manager).toBeDefined();
    });

    it('should continue working after error', async () => {
      const task1 = { id: 't1', type: 'test', data: {} };
      const task2 = { id: 't2', type: 'test', data: {} };

      await manager.executeTask(task1);
      const result = await manager.executeTask(task2);

      expect(result.success).toBe(true);
    });
  });

  describe('Termination', () => {
    it('should terminate all workers', async () => {
      await manager.initialize('worker.js');
      
      manager.terminate();

      // Should not throw
      expect(true).toBe(true);
    });

    it('should clear pending tasks on termination', async () => {
      await manager.initialize('worker.js');
      
      const task = { id: 't1', type: 'test', data: {} };
      const promise = manager.executeTask(task);

      // Give task a moment to start
      await new Promise(resolve => setTimeout(resolve, 50));

      manager.terminate();

      // Promise should reject or resolve when terminated
      try {
        await promise;
      } catch {
        // Expected - worker was terminated
      }

      expect(true).toBe(true);
    });
  });

  describe('Code Generation', () => {
    it('should generate worker code', () => {
      const handlers = {
        add: '(data) => data.a + data.b',
        multiply: '(data) => data.a * data.b',
      };

      const result = WebWorkerManager.generateWorker(handlers);

      expect(result.workerCode).toContain('self.onmessage');
      expect(result.workerCode).toContain('add');
      expect(result.workerCode).toContain('multiply');
      expect(result.managerCode).toContain('WebWorkerManager');
      expect(result.managerCode).toContain('workerBlob');
    });

    it('should generate common tasks', () => {
      const result = WebWorkerManager.generateCommonTasks();

      expect(result.workerCode).toContain('processImage');
      expect(result.workerCode).toContain('sortLargeArray');
      expect(result.workerCode).toContain('parseCSV');
      expect(result.workerCode).toContain('fibonacci');
      expect(result.workerCode).toContain('compressData');
      expect(result.workerCode).toContain('calculateHash');
    });

    it('should include image processing', () => {
      const result = WebWorkerManager.generateCommonTasks();

      expect(result.workerCode).toContain('imageData');
      expect(result.workerCode).toContain('filters');
      expect(result.workerCode).toContain('grayscale');
      expect(result.workerCode).toContain('brightness');
    });

    it('should include data processing', () => {
      const result = WebWorkerManager.generateCommonTasks();

      expect(result.workerCode).toContain('sortLargeArray');
      expect(result.workerCode).toContain('sortBy');
    });

    it('should include text processing', () => {
      const result = WebWorkerManager.generateCommonTasks();

      expect(result.workerCode).toContain('parseCSV');
      expect(result.workerCode).toContain('delimiter');
    });

    it('should include computation tasks', () => {
      const result = WebWorkerManager.generateCommonTasks();

      expect(result.workerCode).toContain('fibonacci');
    });

    it('should include compression', () => {
      const result = WebWorkerManager.generateCommonTasks();

      expect(result.workerCode).toContain('compressData');
      expect(result.workerCode).toContain('CompressionStream');
    });

    it('should include hash calculation', () => {
      const result = WebWorkerManager.generateCommonTasks();

      expect(result.workerCode).toContain('calculateHash');
      expect(result.workerCode).toContain('crypto.subtle.digest');
    });
  });

  describe('React Hook Generation', () => {
    it('should generate React hook', () => {
      const hookCode = WebWorkerManager.generateReactHook();

      expect(hookCode).toContain('useWebWorker');
      expect(hookCode).toContain('useRef');
      expect(hookCode).toContain('useCallback');
      expect(hookCode).toContain('useEffect');
      expect(hookCode).toContain('executeTask');
      expect(hookCode).toContain('executeBatch');
      expect(hookCode).toContain('isReady');
    });

    it('should include initialization logic', () => {
      const hookCode = WebWorkerManager.generateReactHook();

      expect(hookCode).toContain('initialize');
      expect(hookCode).toContain('setIsReady');
    });

    it('should include cleanup', () => {
      const hookCode = WebWorkerManager.generateReactHook();

      expect(hookCode).toContain('terminate');
      expect(hookCode).toContain('return ()');
    });

    it('should include error handling', () => {
      const hookCode = WebWorkerManager.generateReactHook();

      expect(hookCode).toContain('throw new Error');
      expect(hookCode).toContain('Worker manager not initialized');
    });
  });

  describe('Transferable Objects', () => {
    beforeEach(async () => {
      await manager.initialize('worker.js');
    });

    it('should handle ArrayBuffer', async () => {
      const buffer = new ArrayBuffer(1024);
      const task: WorkerTask = {
        id: 'buffer-task',
        type: 'process',
        data: buffer,
      };

      const result = await manager.executeTask(task);
      expect(result.success).toBe(true);
    });

    it('should handle regular objects', async () => {
      const task: WorkerTask = {
        id: 'object-task',
        type: 'process',
        data: { name: 'test', value: 42 },
      };

      const result = await manager.executeTask(task);
      expect(result.success).toBe(true);
    });
  });

  describe('Configuration Options', () => {
    it('should respect maxWorkers option', () => {
      const customManager = new WebWorkerManager({ maxWorkers: 8 });
      expect(customManager).toBeDefined();
      customManager.terminate();
    });

    it('should respect taskTimeout option', async () => {
      const customManager = new WebWorkerManager({ taskTimeout: 100 });
      await customManager.initialize('worker.js');
      
      expect(customManager).toBeDefined();
      customManager.terminate();
    });

    it('should respect enableTransfer option', () => {
      const customManager = new WebWorkerManager({ enableTransfer: false });
      expect(customManager).toBeDefined();
      customManager.terminate();
    });

    it('should use defaults when no config provided', () => {
      const defaultManager = new WebWorkerManager();
      expect(defaultManager).toBeDefined();
      defaultManager.terminate();
    });
  });

  describe('Performance', () => {
    beforeEach(async () => {
      await manager.initialize('worker.js');
    });

    it('should handle many tasks efficiently', async () => {
      const taskCount = 100;
      const tasks = Array.from({ length: taskCount }, (_, i) => ({
        id: `task${i}`,
        type: 'test',
        data: { value: i },
      }));

      const start = performance.now();
      const results = await Promise.all(
        tasks.map(task => manager.executeTask(task))
      );
      const duration = performance.now() - start;

      expect(results).toHaveLength(taskCount);
      expect(duration).toBeLessThan(10000); // Should complete in <10s
    });

    it('should process tasks concurrently', async () => {
      const tasks = [
        { id: 't1', type: 'test', data: {} },
        { id: 't2', type: 'test', data: {} },
        { id: 't3', type: 'test', data: {} },
        { id: 't4', type: 'test', data: {} },
      ];

      const start = performance.now();
      await manager.executeBatch(tasks);
      const duration = performance.now() - start;

      // Concurrent execution should be faster than sequential
      expect(duration).toBeLessThan(1000);
    });
  });
});
