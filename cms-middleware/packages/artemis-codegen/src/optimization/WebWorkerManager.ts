/**
 * Web Worker Manager - Offload heavy tasks to background threads
 * Month 3 Week 1-2: Runtime Optimization
 */

export interface WorkerTask<T = any> {
  id: string;
  type: string;
  data: T;
  priority?: 'low' | 'normal' | 'high';
  timeout?: number;
}

export interface WorkerResult<R = any> {
  id: string;
  success: boolean;
  data?: R;
  error?: string;
  duration: number;
}

export interface WorkerPoolConfig {
  maxWorkers?: number;
  idleTimeout?: number;
  taskTimeout?: number;
  enableTransfer?: boolean;
}

export interface GeneratedWorker {
  workerCode: string;
  managerCode: string;
  types?: string;
}



export class WebWorkerManager {
  private config: Required<WorkerPoolConfig>;
  private workers: Worker[] = [];
  private availableWorkers: Worker[] = [];
  private taskQueue: Array<{
    task: WorkerTask;
    resolve: (result: WorkerResult) => void;
    reject: (error: Error) => void;
  }> = [];
  private pendingTasks = new Map<string, {
    resolve: (result: WorkerResult) => void;
    reject: (error: Error) => void;
    timeout?: number;
  }>();

  constructor(config: WorkerPoolConfig = {}) {
    this.config = {
      maxWorkers: config.maxWorkers ?? navigator.hardwareConcurrency ?? 4,
      idleTimeout: config.idleTimeout ?? 30000, // 30s
      taskTimeout: config.taskTimeout ?? 60000, // 60s
      enableTransfer: config.enableTransfer ?? true,
    };
  }

  /**
   * Initialize worker pool
   */
  async initialize(workerScript: string): Promise<void> {
    const workerCount = Math.min(this.config.maxWorkers, 8);
    
    for (let i = 0; i < workerCount; i++) {
      const worker = new Worker(workerScript);
      
      worker.onmessage = (e: MessageEvent<WorkerResult>) => {
        this.handleWorkerMessage(worker, e.data);
      };

      worker.onerror = (error) => {
        this.handleWorkerError(worker, error);
      };

      this.workers.push(worker);
      this.availableWorkers.push(worker);
    }
  }

  /**
   * Execute task in worker
   */
  async executeTask<T, R>(task: WorkerTask<T>): Promise<WorkerResult<R>> {
    return new Promise((resolve, reject) => {
      const worker = this.getAvailableWorker();

      if (worker) {
        this.runTask(worker, task, resolve, reject);
      } else {
        // Queue task if no workers available
        this.taskQueue.push({ task, resolve, reject });
      }
    });
  }

  /**
   * Execute multiple tasks in parallel
   */
  async executeBatch<T, R>(tasks: WorkerTask<T>[]): Promise<WorkerResult<R>[]> {
    return Promise.all(tasks.map(task => this.executeTask<T, R>(task)));
  }

  /**
   * Run task in worker
   */
  private runTask<T, R>(
    worker: Worker,
    task: WorkerTask<T>,
    resolve: (result: WorkerResult<R>) => void,
    reject: (error: Error) => void
  ): void {
    const timeout = task.timeout ?? this.config.taskTimeout;
    
    // Setup timeout
    const timeoutId = setTimeout(() => {
      this.pendingTasks.delete(task.id);
      reject(new Error(`Task ${task.id} timed out after ${timeout}ms`));
      this.releaseWorker(worker);
    }, timeout);

    // Store task
    this.pendingTasks.set(task.id, { resolve, reject, timeout: timeoutId as unknown as number });

    // Remove from available pool
    const index = this.availableWorkers.indexOf(worker);
    if (index > -1) {
      this.availableWorkers.splice(index, 1);
    }

    // Send task to worker
    if (this.config.enableTransfer && this.isTransferable(task.data)) {
      worker.postMessage(task, this.getTransferables(task.data));
    } else {
      worker.postMessage(task);
    }
  }

  /**
   * Handle worker message
   */
  private handleWorkerMessage(worker: Worker, result: WorkerResult): void {
    const pending = this.pendingTasks.get(result.id);
    
    if (pending) {
      if (pending.timeout) {
        clearTimeout(pending.timeout);
      }
      
      pending.resolve(result);
      this.pendingTasks.delete(result.id);
    }

    this.releaseWorker(worker);
    this.processQueue();
  }

  /**
   * Handle worker error
   */
  private handleWorkerError(worker: Worker, error: ErrorEvent): void {
    console.error('Worker error:', error);
    
    // Reject all pending tasks for this worker
    for (const [, pending] of this.pendingTasks) {
      pending.reject(new Error(error.message));
      if (pending.timeout) {
        clearTimeout(pending.timeout);
      }
    }
    
    this.pendingTasks.clear();
    this.releaseWorker(worker);
  }

  /**
   * Get available worker
   */
  private getAvailableWorker(): Worker | null {
    return this.availableWorkers.length > 0 ? this.availableWorkers[0] : null;
  }

  /**
   * Release worker back to pool
   */
  private releaseWorker(worker: Worker): void {
    if (!this.availableWorkers.includes(worker)) {
      this.availableWorkers.push(worker);
    }
  }

  /**
   * Process queued tasks
   */
  private processQueue(): void {
    while (this.taskQueue.length > 0 && this.availableWorkers.length > 0) {
      const queued = this.taskQueue.shift();
      if (queued) {
        const worker = this.getAvailableWorker();
        if (worker) {
          this.runTask(worker, queued.task, queued.resolve, queued.reject);
        }
      }
    }
  }

  /**
   * Check if data is transferable
   */
  private isTransferable(data: any): boolean {
    if (data instanceof ArrayBuffer || data instanceof MessagePort) {
      return true;
    }
    
    // Check for ImageBitmap if available
    if (typeof ImageBitmap !== 'undefined' && data instanceof ImageBitmap) {
      return true;
    }
    
    // Check for OffscreenCanvas if available
    if (typeof OffscreenCanvas !== 'undefined' && data instanceof OffscreenCanvas) {
      return true;
    }
    
    return false;
  }

  /**
   * Get transferable objects
   */
  private getTransferables(data: any): Transferable[] {
    const transferables: Transferable[] = [];

    if (this.isTransferable(data)) {
      transferables.push(data as Transferable);
    } else if (typeof data === 'object' && data !== null) {
      for (const value of Object.values(data)) {
        if (this.isTransferable(value)) {
          transferables.push(value as Transferable);
        }
      }
    }

    return transferables;
  }

  /**
   * Terminate all workers
   */
  terminate(): void {
    for (const worker of this.workers) {
      worker.terminate();
    }
    
    this.workers = [];
    this.availableWorkers = [];
    this.taskQueue = [];
    this.pendingTasks.clear();
  }

  /**
   * Generate worker code for common tasks
   */
  static generateWorker(handlers: Record<string, string>): GeneratedWorker {
    const workerCode = `
// Web Worker - Background Task Processing
const handlers = {
${Object.entries(handlers).map(([type, code]) => `  '${type}': ${code}`).join(',\n')}
};

self.onmessage = async (e) => {
  const { id, type, data } = e.data;
  const startTime = performance.now();

  try {
    const handler = handlers[type];
    
    if (!handler) {
      throw new Error(\`Unknown task type: \${type}\`);
    }

    const result = await handler(data);
    const duration = performance.now() - startTime;

    self.postMessage({
      id,
      success: true,
      data: result,
      duration
    });
  } catch (error) {
    const duration = performance.now() - startTime;
    
    self.postMessage({
      id,
      success: false,
      error: error.message,
      duration
    });
  }
};
`;

    const managerCode = `
import { WebWorkerManager } from './WebWorkerManager';

// Create worker from blob
const workerBlob = new Blob(
  [${JSON.stringify(workerCode)}],
  { type: 'application/javascript' }
);
const workerUrl = URL.createObjectURL(workerBlob);

// Initialize manager
const workerManager = new WebWorkerManager({
  maxWorkers: navigator.hardwareConcurrency ?? 4,
  taskTimeout: 60000
});

await workerManager.initialize(workerUrl);

// Cleanup
URL.revokeObjectURL(workerUrl);

export { workerManager };
`;

    return {
      workerCode,
      managerCode,
    };
  }

  /**
   * Generate common worker tasks
   */
  static generateCommonTasks(): GeneratedWorker {
    const handlers = {
      // Image processing
      processImage: `async (data) => {
        const { imageData, filters } = data;
        const { width, height } = imageData;
        const pixels = new Uint8ClampedArray(imageData.data);

        // Apply filters
        if (filters.grayscale) {
          for (let i = 0; i < pixels.length; i += 4) {
            const avg = (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
            pixels[i] = pixels[i + 1] = pixels[i + 2] = avg;
          }
        }

        if (filters.brightness) {
          const factor = filters.brightness;
          for (let i = 0; i < pixels.length; i += 4) {
            pixels[i] = Math.min(255, pixels[i] * factor);
            pixels[i + 1] = Math.min(255, pixels[i + 1] * factor);
            pixels[i + 2] = Math.min(255, pixels[i + 2] * factor);
          }
        }

        return { data: pixels, width, height };
      }`,

      // Data processing
      sortLargeArray: `(data) => {
        const { array, sortBy } = data;
        return array.sort((a, b) => {
          const aVal = sortBy ? a[sortBy] : a;
          const bVal = sortBy ? b[sortBy] : b;
          return aVal > bVal ? 1 : aVal < bVal ? -1 : 0;
        });
      }`,

      // Text processing
      parseCSV: `(data) => {
        const { csv, delimiter = ',' } = data;
        const lines = csv.split('\\n');
        const headers = lines[0].split(delimiter);
        
        return lines.slice(1).map(line => {
          const values = line.split(delimiter);
          return headers.reduce((obj, header, i) => {
            obj[header.trim()] = values[i]?.trim() || '';
            return obj;
          }, {});
        });
      }`,

      // Computation
      fibonacci: `(data) => {
        const { n } = data;
        if (n <= 1) return n;
        
        let a = 0, b = 1;
        for (let i = 2; i <= n; i++) {
          const temp = a + b;
          a = b;
          b = temp;
        }
        return b;
      }`,

      // Data compression
      compressData: `async (data) => {
        const { text } = data;
        const encoder = new TextEncoder();
        const buffer = encoder.encode(text);
        
        const stream = new CompressionStream('gzip');
        const writer = stream.writable.getWriter();
        writer.write(buffer);
        writer.close();
        
        const compressed = await new Response(stream.readable).arrayBuffer();
        return {
          original: buffer.length,
          compressed: compressed.byteLength,
          ratio: (compressed.byteLength / buffer.length * 100).toFixed(2) + '%',
          data: compressed
        };
      }`,

      // Hash calculation
      calculateHash: `async (data) => {
        const { text, algorithm = 'SHA-256' } = data;
        const encoder = new TextEncoder();
        const buffer = encoder.encode(text);
        const hashBuffer = await crypto.subtle.digest(algorithm, buffer);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      }`,
    };

    return this.generateWorker(handlers);
  }

  /**
   * Generate React hook for workers
   */
  static generateReactHook(): string {
    return `
import { useRef, useCallback, useEffect } from 'react';
import { WebWorkerManager, WorkerTask, WorkerResult } from './WebWorkerManager';

export function useWebWorker(workerScript: string) {
  const managerRef = useRef<WebWorkerManager | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const manager = new WebWorkerManager();
    
    manager.initialize(workerScript).then(() => {
      managerRef.current = manager;
      setIsReady(true);
    });

    return () => {
      manager.terminate();
    };
  }, [workerScript]);

  const executeTask = useCallback(async <T, R>(
    type: string,
    data: T,
    options?: { priority?: 'low' | 'normal' | 'high'; timeout?: number }
  ): Promise<WorkerResult<R>> => {
    if (!managerRef.current) {
      throw new Error('Worker manager not initialized');
    }

    const task: WorkerTask<T, R> = {
      id: Math.random().toString(36).substr(2, 9),
      type,
      data,
      ...options,
    };

    return managerRef.current.executeTask(task);
  }, []);

  const executeBatch = useCallback(async <T, R>(
    tasks: Array<{ type: string; data: T }>
  ): Promise<WorkerResult<R>[]> => {
    if (!managerRef.current) {
      throw new Error('Worker manager not initialized');
    }

    const workerTasks: WorkerTask<T, R>[] = tasks.map(task => ({
      id: Math.random().toString(36).substr(2, 9),
      type: task.type,
      data: task.data,
    }));

    return managerRef.current.executeBatch(workerTasks);
  }, []);

  return {
    isReady,
    executeTask,
    executeBatch,
  };
}
`;
  }
}
