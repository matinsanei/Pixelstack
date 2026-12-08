/**
 * @file utils/WorkerPool.ts
 * @description Pool of Web Workers for parallel chunk rendering
 */

import type { WorkerMessage } from '../types/webgl';

/**
 * Worker task
 */
interface WorkerTask {
  id: string;
  message: WorkerMessage;
  resolve: (result: any) => void;
  reject: (error: Error) => void;
}

/**
 * Worker instance
 */
interface WorkerInstance {
  worker: Worker;
  busy: boolean;
  currentTask: WorkerTask | null;
}

/**
 * Worker pool for parallel processing
 */
export class WorkerPool {
  private workers: WorkerInstance[] = [];
  private queue: WorkerTask[] = [];
  private workerUrl: string;
  
  constructor(workerUrl: string, poolSize: number = 4) {
    this.workerUrl = workerUrl;
    this.initialize(poolSize);
  }
  
  /**
   * Initialize worker pool
   */
  private initialize(poolSize: number): void {
    for (let i = 0; i < poolSize; i++) {
      const worker = new Worker(this.workerUrl, { type: 'module' });
      
      const instance: WorkerInstance = {
        worker,
        busy: false,
        currentTask: null,
      };
      
      worker.addEventListener('message', (event: MessageEvent<WorkerMessage>) => {
        this.handleWorkerMessage(instance, event.data);
      });
      
      worker.addEventListener('error', (error) => {
        this.handleWorkerError(instance, error);
      });
      
      this.workers.push(instance);
    }
  }
  
  /**
   * Handle worker message
   */
  private handleWorkerMessage(instance: WorkerInstance, message: WorkerMessage): void {
    if ((message as any).type === 'READY') {
      return;
    }
    
    if (!instance.currentTask) {
      console.warn('Received message from worker without task:', message);
      return;
    }
    
    const task = instance.currentTask;
    
    if (message.type === 'ERROR') {
      task.reject(new Error((message.payload as any).message));
    } else {
      task.resolve(message.payload);
    }
    
    // Mark worker as available and process next task
    instance.busy = false;
    instance.currentTask = null;
    this.processQueue();
  }
  
  /**
   * Handle worker error
   */
  private handleWorkerError(instance: WorkerInstance, error: ErrorEvent): void {
    if (instance.currentTask) {
      instance.currentTask.reject(new Error(error.message));
      instance.currentTask = null;
    }
    
    instance.busy = false;
    this.processQueue();
  }
  
  /**
   * Execute task on worker
   */
  execute(message: WorkerMessage): Promise<any> {
    return new Promise((resolve, reject) => {
      const task: WorkerTask = {
        id: message.id,
        message,
        resolve,
        reject,
      };
      
      this.queue.push(task);
      this.processQueue();
    });
  }
  
  /**
   * Process task queue
   */
  private processQueue(): void {
    if (this.queue.length === 0) {
      return;
    }
    
    // Find available worker
    const availableWorker = this.workers.find(w => !w.busy);
    if (!availableWorker) {
      return;
    }
    
    // Assign task to worker
    const task = this.queue.shift();
    if (!task) {
      return;
    }
    
    availableWorker.busy = true;
    availableWorker.currentTask = task;
    availableWorker.worker.postMessage(task.message);
  }
  
  /**
   * Terminate all workers
   */
  terminate(): void {
    for (const instance of this.workers) {
      instance.worker.terminate();
    }
    this.workers = [];
    this.queue = [];
  }
  
  /**
   * Get pool statistics
   */
  getStats(): { total: number; busy: number; queued: number } {
    return {
      total: this.workers.length,
      busy: this.workers.filter(w => w.busy).length,
      queued: this.queue.length,
    };
  }
}
